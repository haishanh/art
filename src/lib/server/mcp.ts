import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ARTIFACT_KINDS } from '#lib/artifact-kind.ts';
import {
  ALLOWED_IMAGE_TYPES,
  type Artifact,
  cleanupOrphanImages,
  createArtifact,
  deleteArtifact,
  deleteImage,
  extractMarkdownHeadings,
  getArtifact,
  listArtifacts,
  listImages,
  patchArtifact,
  updateArtifact,
  uploadImage,
  uploadImageFromUrl,
  upsertArtifact
} from './artifacts.ts';
import {
  getMermaidSyntaxCatalog,
  lookupMermaidSyntax,
  validateMermaidBlocks
} from './mermaid-syntax.ts';
import {
  createArtifactShare,
  listShares,
  refreshArtifactShare,
  revokeShare
} from './shares.ts';

export interface McpServerContext {
  db: D1Database;
  images: R2Bucket;
  origin: string;
}

function jsonResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }]
  };
}

function errorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }]
  };
}

const MCP_INSTRUCTIONS = [
  'Markdown Artifacts server (Cloudflare D1 + R2).',
  '- The artifact `title` is already rendered as the page <h1>; start `content` headings at `##` instead of repeating the title as `#`.',
  '- Supported Markdown: GFM (tables, task lists, strikethrough, footnotes), GitHub callouts (`> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`), KaTeX math (`$...$` and `$$...$$`), Shiki syntax highlighting, and Mermaid 12.1.0 diagrams (```mermaid, rendered by Pele).',
  '- Available Mermaid diagram types: Flow/Process (`flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `swimlane-beta`, `agentflow-beta`); Architecture/Systems (`architecture-beta`, `C4Context`/`C4Container`/`C4Component`, `block`, `classDiagram`, `erDiagram`, `eventmodeling`, `packet`, `treeView-beta`, `railroad-ebnf-beta`, `usecase-beta`); Data/Charts (`xychart`, `sankey`, `pie`, `quadrantChart`, `radar-beta`, `treemap-beta`, `venn-beta`); Planning/Strategy (`gantt`, `timeline`, `kanban`, `mindmap`, `journey`, `gitGraph`, `requirementDiagram`, `wardley-beta`, `cynefin-beta`, `ishikawa-beta`).',
  '- Mermaid/Pele rules: Call `get_mermaid_syntax` before writing newer `-beta` or less-common diagram types for verified syntax. Labels support `<br>`, bold, and italic (no arbitrary HTML). Do not hardcode light/dark Mermaid themes — Pele inherits the site theme automatically. Check `mermaid_warnings` in write responses and fix any parse errors with `patch_artifact`.',
  '- Standalone HTML artifacts: pass `kind: "html"` with self-contained HTML/CSS/JS (no external CDN requests — rendered in an offline-CSP sandboxed iframe). Use the injected theme CSS variables (`--bg`, `--text`, `--text-muted`, `--border`, `--border-subtle`, `--surface`, `--surface-subtle`, `--link`, `--code-bg`) so the presentation adapts automatically to the user\'s active light/dark theme.',
  '- Prefer `patch_artifact` over `update_artifact` for incremental edits so you do not resend the entire document.',
  '- Pass `upsert: true` to `create_artifact` when writing to a known slug that may already exist.'
].join('\n');

function artifactUrl(origin: string, id: string) {
  const path = `/e/${encodeURIComponent(id)}`;
  return { path, url: `${origin}${path}` };
}

function artifactWriteSummary(origin: string, artifact: Artifact) {
  const mermaidWarnings =
    artifact.kind === 'markdown' ? validateMermaidBlocks(artifact.content) : [];
  return {
    id: artifact.id,
    title: artifact.title,
    kind: artifact.kind,
    tags: artifact.tags,
    pinned: artifact.pinned,
    created_at: artifact.created_at,
    updated_at: artifact.updated_at,
    content_length: artifact.content.length,
    ...artifactUrl(origin, artifact.id),
    ...(mermaidWarnings.length > 0 ? { mermaid_warnings: mermaidWarnings } : {})
  };
}

export function createMcpServer({ db, images, origin }: McpServerContext): McpServer {
  const server = new McpServer(
    {
      name: 'art-mcp',
      version: '0.1.0'
    },
    {
      instructions: MCP_INSTRUCTIONS
    }
  );

  server.registerTool(
    'list_artifacts',
    {
      title: 'List Markdown Artifacts',
      description:
        'List markdown artifacts stored in D1, with optional full-text search query and exact tag filter.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        query: z
          .string()
          .optional()
          .describe('Search query across title, content, and tags (FTS5 with substring fallback)'),
        tag: z.string().optional().describe('Filter artifacts by exact tag'),
        pinned: z
          .boolean()
          .optional()
          .describe('Filter by pinned status (true = pinned only, false = unpinned only)'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(200)
          .optional()
          .describe('Max number of results (default 50)'),
        offset: z.number().int().min(0).optional().describe('Pagination offset (default 0)')
      }
    },
    async (args) => {
      const artifacts = await listArtifacts(db, args);
      return jsonResult({
        artifacts: artifacts.map((a) => ({ ...a, ...artifactUrl(origin, a.id) })),
        count: artifacts.length
      });
    }
  );

  server.registerTool(
    'get_artifact',
    {
      title: 'Get Markdown Artifact',
      description:
        'Retrieve a markdown artifact, headings outline, line count, and linked images by id. Supports metadata-only reads (`include_content: false`) or 1-based line slicing (`start_line` / `end_line`).',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID'),
        include_content: z
          .boolean()
          .optional()
          .describe(
            'Include markdown content in response (default true; set false for metadata + headings only)'
          ),
        start_line: z
          .number()
          .int()
          .min(1)
          .optional()
          .describe('Optional 1-based inclusive start line for slicing content'),
        end_line: z
          .number()
          .int()
          .min(1)
          .optional()
          .describe('Optional 1-based inclusive end line for slicing content')
      }
    },
    async ({ id, include_content, start_line, end_line }) => {
      const artifact = await getArtifact(db, id);
      if (!artifact) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      const linkedImages = await listImages(db, origin, { artifact_id: id });
      const lines = artifact.content.length === 0 ? [] : artifact.content.split(/\r?\n/);
      const headings = extractMarkdownHeadings(artifact.content);
      const { content: fullContent, ...metadata } = artifact;
      const base = {
        ...metadata,
        ...artifactUrl(origin, artifact.id),
        content_length: fullContent.length,
        line_count: lines.length,
        headings,
        images: linkedImages
      };

      if (include_content === false) {
        return jsonResult(base);
      }

      if (start_line !== undefined || end_line !== undefined) {
        const clampedStart = Math.max(1, start_line ?? 1);
        const clampedEnd = Math.min(lines.length, end_line ?? lines.length);
        if (end_line !== undefined && start_line !== undefined && end_line < start_line) {
          return errorResult('end_line must be greater than or equal to start_line.');
        }
        const sliced =
          lines.length === 0 || clampedStart > lines.length
            ? ''
            : lines.slice(clampedStart - 1, clampedEnd).join('\n');
        return jsonResult({
          ...base,
          content: sliced,
          content_range: { start_line: clampedStart, end_line: clampedEnd }
        });
      }

      return jsonResult({ ...base, content: fullContent });
    }
  );

  server.registerTool(
    'create_artifact',
    {
      title: 'Create Markdown Artifact',
      description:
        'Create and store a new markdown artifact in D1 (or update in place when `upsert: true`). Returns compact metadata and viewer URL without echoing content.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: {
        id: z
          .string()
          .optional()
          .describe(
            'Optional custom slug/ID (lowercased; characters outside a-z, 0-9, "-", "_" become "-"; must include at least one alphanumeric character; auto-generated UUID if omitted)'
          ),
        title: z.string().min(1).describe('Artifact title (rendered as page <h1>)'),
        kind: z
          .enum(ARTIFACT_KINDS)
          .optional()
          .describe('Artifact format: "markdown" (default) or "html" (standalone HTML/CSS/JS)'),
        content: z
          .string()
          .describe(
            'Markdown content (start headings at ##) or self-contained HTML when kind is "html"'
          ),
        tags: z.array(z.string()).optional().describe('Optional list of tags'),
        pinned: z
          .boolean()
          .optional()
          .describe('Pin/star this artifact so it stays at the top of lists (default false)'),
        upsert: z
          .boolean()
          .optional()
          .describe(
            'If true and an artifact with the sanitized `id` already exists, update it instead of failing (default false)'
          )
      }
    },
    async ({ upsert, ...args }) => {
      try {
        if (upsert) {
          const { artifact, created } = await upsertArtifact(db, args);
          return jsonResult({
            ...artifactWriteSummary(origin, artifact),
            action: created ? 'created' : 'updated'
          });
        }
        const artifact = await createArtifact(db, args);
        return jsonResult({
          ...artifactWriteSummary(origin, artifact),
          action: 'created'
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to create artifact.');
      }
    }
  );

  server.registerTool(
    'update_artifact',
    {
      title: 'Update Markdown Artifact',
      description:
        'Replace title, content, and/or tags of an existing markdown artifact by ID. Prefer `patch_artifact` for small content edits.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID'),
        title: z.string().min(1).optional().describe('New title'),
        kind: z.enum(ARTIFACT_KINDS).optional().describe('Artifact format: "markdown" or "html"'),
        content: z.string().optional().describe('New content (markdown or standalone HTML)'),
        tags: z.array(z.string()).optional().describe('Replacement list of tags'),
        pinned: z.boolean().optional().describe('Pin or unpin the artifact')
      }
    },
    async ({ id, title, kind, content, tags, pinned }) => {
      const updated = await updateArtifact(db, id, { title, kind, content, tags, pinned });
      if (!updated) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      return jsonResult(artifactWriteSummary(origin, updated));
    }
  );

  server.registerTool(
    'patch_artifact',
    {
      title: 'Patch Markdown Artifact',
      description:
        'Apply one or more atomic search-and-replace edits and/or metadata updates (title, tags, pinned) to a markdown artifact without resending the entire document.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID'),
        edits: z
          .array(
            z.object({
              old_text: z.string().min(1).describe('Exact substring to find'),
              new_text: z.string().describe('Replacement text (empty string to delete)'),
              replace_all: z
                .boolean()
                .optional()
                .describe(
                  'Replace all occurrences instead of requiring a unique match (default false)'
                )
            })
          )
          .optional()
          .describe(
            'Ordered list of search-and-replace edits applied atomically (optional if updating title, tags, or pinned)'
          ),
        title: z.string().min(1).optional().describe('Optional updated title'),
        tags: z.array(z.string()).optional().describe('Optional replacement list of tags'),
        pinned: z.boolean().optional().describe('Optional pin/unpin toggle'),
        expected_updated_at: z
          .string()
          .optional()
          .describe(
            'Optional optimistic concurrency guard matching the current updated_at timestamp'
          )
      }
    },
    async ({ id, edits, title, tags, pinned, expected_updated_at }) => {
      try {
        const result = await patchArtifact(db, id, edits ?? [], {
          expected_updated_at,
          title,
          tags,
          pinned
        });
        let mermaidWarnings: ReturnType<typeof validateMermaidBlocks> = [];
        if (edits && edits.length > 0) {
          const updated = await getArtifact(db, result.id);
          if (updated && updated.kind === 'markdown') {
            mermaidWarnings = validateMermaidBlocks(updated.content);
          }
        }
        return jsonResult({
          ...result,
          ...artifactUrl(origin, result.id),
          ...(mermaidWarnings.length > 0 ? { mermaid_warnings: mermaidWarnings } : {})
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to patch artifact.');
      }
    }
  );

  server.registerTool(
    'delete_artifact',
    {
      title: 'Delete Markdown Artifact',
      description:
        'Delete a markdown artifact from D1 (optionally also deleting linked R2 images).',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID'),
        delete_images: z
          .boolean()
          .optional()
          .describe('If true, also delete images linked to this artifact from R2')
      }
    },
    async ({ id, delete_images }) => {
      const result = await deleteArtifact(db, images, id, { deleteImages: delete_images });
      if (!result.deleted) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      return jsonResult({ id, ...result });
    }
  );

  server.registerTool(
    'upload_image',
    {
      title: 'Upload Image',
      description:
        'Upload an image to the private R2 bucket (from `data_base64` or by fetching a remote `source_url`) and return a URL served through this server for embedding in markdown.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      inputSchema: {
        data_base64: z
          .string()
          .min(1)
          .optional()
          .describe(
            'Base64-encoded image bytes (data URI prefix optional; mutually exclusive with source_url)'
          ),
        source_url: z
          .string()
          .url()
          .optional()
          .describe(
            'Public HTTP(S) image URL to fetch and store directly in R2 (mutually exclusive with data_base64)'
          ),
        content_type: z
          .enum(ALLOWED_IMAGE_TYPES)
          .optional()
          .describe(
            'Image MIME type (required with data_base64; optional with source_url where it is inferred from response headers or URL)'
          ),
        filename: z.string().optional().describe('Original filename or alt label'),
        artifact_id: z
          .string()
          .optional()
          .describe('Optional artifact ID to associate this image with')
      }
    },
    async ({ data_base64, source_url, content_type, filename, artifact_id }) => {
      try {
        if (Boolean(data_base64) === Boolean(source_url)) {
          return errorResult('Provide exactly one of `data_base64` or `source_url`.');
        }

        const image = source_url
          ? await uploadImageFromUrl(db, images, origin, {
              source_url,
              content_type,
              filename,
              artifact_id
            })
          : await (async () => {
              if (!content_type) {
                throw new Error('`content_type` is required when uploading via `data_base64`.');
              }
              return uploadImage(db, images, origin, {
                data_base64: data_base64!,
                content_type,
                filename,
                artifact_id
              });
            })();

        return jsonResult({
          ...image,
          markdown: `![${image.filename}](${image.path})`
        });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to upload image.');
      }
    }
  );

  server.registerTool(
    'list_images',
    {
      title: 'List Images',
      description: 'List uploaded images stored in R2, optionally filtered by artifact_id.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        artifact_id: z
          .string()
          .optional()
          .describe('Filter images linked to a specific artifact ID'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(200)
          .optional()
          .describe('Max number of results (default 50)')
      }
    },
    async (args) => {
      const list = await listImages(db, origin, args);
      return jsonResult({ images: list, count: list.length });
    }
  );

  server.registerTool(
    'delete_image',
    {
      title: 'Delete Image',
      description: 'Delete an image from the private R2 bucket and remove its metadata from D1.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        key: z.string().min(1).describe('Image key in R2')
      }
    },
    async ({ key }) => {
      const deleted = await deleteImage(db, images, key);
      if (!deleted) {
        return errorResult(`Image "${key}" not found.`);
      }
      return jsonResult({ key, deleted: true });
    }
  );

  server.registerTool(
    'cleanup_orphan_images',
    {
      title: 'Cleanup Orphan Images',
      description:
        'Find and optionally delete R2 images that are not linked to or referenced in any markdown artifact.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        dry_run: z
          .boolean()
          .optional()
          .describe('Preview orphan images without deleting (default true)')
      }
    },
    async ({ dry_run }) => {
      const result = await cleanupOrphanImages(db, images, origin, { dryRun: dry_run ?? true });
      return jsonResult(result);
    }
  );

  server.registerTool(
    'create_share',
    {
      title: 'Create Public Share Snapshot',
      description:
        'Create a public snapshot share link (/s/<token>) for an artifact. Future edits to the artifact stay private until you explicitly call `refresh_share`.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: {
        artifact_id: z.string().min(1).describe('Artifact ID to snapshot and share'),
        token: z
          .string()
          .optional()
          .describe(
            'Optional custom link name (3-64 chars: a-z, 0-9, "-", "_"). Leave omitted for a random unguessable link.'
          ),
        expires_in_days: z
          .number()
          .positive()
          .optional()
          .describe('Optional number of days until the share link expires')
      }
    },
    async ({ artifact_id, token, expires_in_days }) => {
      try {
        const share = await createArtifactShare(db, artifact_id, origin, {
          expiresInDays: expires_in_days,
          token
        });
        return jsonResult(share);
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to create share.');
      }
    }
  );

  server.registerTool(
    'refresh_share',
    {
      title: 'Update Public Share Snapshot',
      description:
        'Re-capture an active public share snapshot with the latest content of its artifact while keeping the same URL and view stats.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        artifact_id: z.string().min(1).describe('Artifact ID that owns the share'),
        token: z.string().min(1).describe('Active share token to update')
      }
    },
    async ({ artifact_id, token }) => {
      try {
        const share = await refreshArtifactShare(db, artifact_id, token, origin);
        return jsonResult(share);
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to refresh share.');
      }
    }
  );

  server.registerTool(
    'list_shares',
    {
      title: 'List Public Shares',
      description: 'List active public snapshot shares, optionally filtered by artifact_id.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        artifact_id: z.string().optional().describe('Optional artifact ID to filter shares')
      }
    },
    async ({ artifact_id }) => {
      const shares = await listShares(db, origin, { artifactId: artifact_id });
      return jsonResult({ shares, count: shares.length });
    }
  );

  server.registerTool(
    'revoke_share',
    {
      title: 'Revoke Public Share',
      description: 'Revoke an active public snapshot share link immediately.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        token: z.string().min(1).describe('Share token to revoke')
      }
    },
    async ({ token }) => {
      const revoked = await revokeShare(db, token);
      if (!revoked) {
        return errorResult(`Share "${token}" not found or already revoked.`);
      }
      return jsonResult({ token, revoked: true });
    }
  );

  server.registerTool(
    'get_mermaid_syntax',
    {
      title: 'Get Mermaid/Pele Syntax Reference',
      description:
        'Look up verified Pele-compatible Mermaid 12.1.0 syntax examples for newer or less-common diagram types (e.g. architecture-beta, agentflow-beta, swimlane-beta, radar-beta, treemap-beta, venn-beta, wardley-beta, cynefin-beta, ishikawa-beta, eventmodeling, railroad-ebnf-beta, treeView-beta, usecase-beta, sankey, xychart, kanban, packet, block, c4, quadrantChart, timeline). Omit `type` to list all available templates.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: {
        type: z
          .string()
          .optional()
          .describe(
            'Diagram type or keyword (e.g. "architecture-beta", "radar", "wardley", "sankey"). Omit to list all available templates.'
          )
      }
    },
    async ({ type }) => {
      if (!type || !type.trim()) {
        return jsonResult({
          pele_notes: [
            'Labels support <br>, **bold**, and *italic* (no arbitrary HTML).',
            'Do not hardcode light/dark Mermaid themes; Pele inherits the active site theme.'
          ],
          diagrams: getMermaidSyntaxCatalog()
        });
      }

      const entry = lookupMermaidSyntax(type);
      if (!entry) {
        return errorResult(
          `Unknown diagram type "${type}". Available types: ${getMermaidSyntaxCatalog()
            .map((d) => d.id)
            .join(', ')}.`
        );
      }

      return jsonResult(entry);
    }
  );

  server.registerResource(
    'artifact',
    new ResourceTemplate('artifact://{id}', {
      list: async () => {
        const artifacts = await listArtifacts(db);
        return {
          resources: artifacts.map((a) => ({
            uri: `artifact://${encodeURIComponent(a.id)}`,
            name: a.title,
            mimeType: 'text/markdown'
          }))
        };
      }
    }),
    {
      title: 'Markdown Artifact',
      description: 'Read a markdown artifact by ID.',
      mimeType: 'text/markdown'
    },
    async (uri, { id }) => {
      const artifactId = Array.isArray(id) ? id[0] : id;
      const artifact = await getArtifact(db, decodeURIComponent(artifactId));
      if (!artifact) {
        throw new Error(`Artifact "${artifactId}" not found.`);
      }
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'text/markdown',
            text: artifact.content
          }
        ]
      };
    }
  );

  return server;
}
