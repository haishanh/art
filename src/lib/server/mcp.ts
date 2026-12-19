import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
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
  listArtifactRevisions,
  listArtifacts,
  listImages,
  listTags,
  patchArtifact,
  restoreArtifactRevision,
  updateArtifact,
  uploadImage,
  uploadImageFromUrl,
  upsertArtifact
} from './artifacts.ts';
import { createImageUploadToken } from './image-uploads.ts';
import {
  getMermaidSyntaxCatalog,
  lookupMermaidSyntax,
  validateMermaidBlocks
} from './mermaid-syntax.ts';
import { createArtifactShare, listShares, refreshArtifactShare, revokeShare } from './shares.ts';

export interface McpServerContext {
  db: D1Database;
  images: R2Bucket;
  origin: string;
}

function jsonResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }]
  };
}

function errorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }]
  };
}

const MCP_INSTRUCTIONS = [
  'art — artifact store for Markdown and standalone HTML artifacts (Cloudflare D1 + R2).',
  '- `title` is rendered as the page <h1>; start Markdown `content` headings at `##`.',
  '- Markdown supports GFM, GitHub callouts (`> [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]`), KaTeX math (`$...$` / `$$...$$`), Shiki syntax highlighting, and Mermaid 12.1.0 diagrams (rendered by Pele).',
  '- Mermaid/Pele: call `get_mermaid_syntax` before writing newer `-beta` or uncommon diagram types. Labels support `<br>`, bold, and italic (no arbitrary HTML). Do not hardcode light/dark themes. Check `mermaid_warnings` in write responses and fix errors with `patch_artifact`.',
  '- HTML artifacts (`kind: "html"`): self-contained HTML/CSS/JS only (no external CDN requests; offline-CSP sandboxed iframe). Use injected theme CSS vars (`--bg`, `--text`, `--text-muted`, `--border`, `--border-subtle`, `--surface`, `--surface-subtle`, `--link`, `--code-bg`).',
  '- Prefer `patch_artifact` (including `append_text`/`prepend_text`) over `update_artifact` for incremental edits. Use `upsert: true` on `create_artifact` for known slugs. Call `list_tags` to match existing tags.'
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
      title: 'List Artifacts',
      description:
        'List artifacts stored in D1, with optional full-text search query, exact tag, kind, and pinned filters.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe('Search query across title, content, and tags (FTS5 with substring fallback)'),
        tag: z.string().optional().describe('Filter artifacts by exact tag'),
        kind: z.enum(ARTIFACT_KINDS).optional().describe('Filter by format ("markdown" or "html")'),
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
      })
    },
    async (args) => {
      const requestedLimit = Math.min(Math.max(args.limit ?? 50, 1), 200);
      const fetched = await listArtifacts(db, { ...args, limit: requestedLimit + 1 });
      const has_more = fetched.length > requestedLimit;
      const artifacts = has_more ? fetched.slice(0, requestedLimit) : fetched;
      return jsonResult({
        artifacts: artifacts.map((a) => ({ ...a, ...artifactUrl(origin, a.id) })),
        count: artifacts.length,
        has_more
      });
    }
  );

  server.registerTool(
    'list_tags',
    {
      title: 'List Tags',
      description: 'List all tags currently used across artifacts with usage counts.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({})
    },
    async () => {
      const tags = await listTags(db);
      return jsonResult({ tags, count: tags.length });
    }
  );

  server.registerTool(
    'get_artifact',
    {
      title: 'Get Artifact',
      description:
        'Retrieve an artifact, headings outline, line count, linked images, and active shares by id. Supports metadata-only reads (`include_content: false`) or 1-based line slicing (`start_line` / `end_line`).',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        id: z.string().min(1).describe('Artifact ID'),
        include_content: z
          .boolean()
          .optional()
          .describe(
            'Include content in response (default true; set false for metadata + headings only)'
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
      })
    },
    async ({ id, include_content, start_line, end_line }) => {
      const artifact = await getArtifact(db, id);
      if (!artifact) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      const [linkedImages, shares] = await Promise.all([
        listImages(db, origin, { artifact_id: id }),
        listShares(db, origin, { artifactId: id })
      ]);
      const lines = artifact.content.length === 0 ? [] : artifact.content.split(/\r?\n/);
      const headings =
        artifact.kind === 'markdown' ? extractMarkdownHeadings(artifact.content) : [];
      const { content: fullContent, ...metadata } = artifact;
      const active_shares = shares.map((s) => ({ token: s.token, url: s.url }));
      const base = {
        ...metadata,
        ...artifactUrl(origin, artifact.id),
        content_length: fullContent.length,
        line_count: lines.length,
        headings,
        images: linkedImages,
        ...(active_shares.length > 0 ? { active_shares } : {})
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
      title: 'Create Artifact',
      description:
        'Create and store a new Markdown or HTML artifact in D1 (or update in place when `upsert: true`). Returns compact metadata and viewer URL without echoing content.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: z.object({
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
      })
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
      title: 'Update Artifact',
      description:
        'Replace title, content, kind, tags, and/or pinned state of an existing artifact by ID. Prefer `patch_artifact` for small content edits.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        id: z.string().min(1).describe('Artifact ID'),
        title: z.string().min(1).optional().describe('New title'),
        kind: z.enum(ARTIFACT_KINDS).optional().describe('Artifact format: "markdown" or "html"'),
        content: z.string().optional().describe('New content (markdown or standalone HTML)'),
        tags: z.array(z.string()).optional().describe('Replacement list of tags'),
        pinned: z.boolean().optional().describe('Pin or unpin the artifact')
      })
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
      title: 'Patch Artifact',
      description:
        'Apply atomic search-and-replace edits, `prepend_text`, `append_text`, and/or metadata updates (title, tags, pinned) without resending the entire document.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: z.object({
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
          .describe('Ordered list of search-and-replace edits applied atomically'),
        prepend_text: z
          .string()
          .optional()
          .describe('Optional text to prepend to the start of content'),
        append_text: z
          .string()
          .optional()
          .describe('Optional text to append to the end of content'),
        title: z.string().min(1).optional().describe('Optional updated title'),
        tags: z.array(z.string()).optional().describe('Optional replacement list of tags'),
        pinned: z.boolean().optional().describe('Optional pin/unpin toggle'),
        expected_updated_at: z
          .string()
          .optional()
          .describe(
            'Optional optimistic concurrency guard matching the current updated_at timestamp'
          )
      })
    },
    async ({ id, edits, prepend_text, append_text, title, tags, pinned, expected_updated_at }) => {
      try {
        const result = await patchArtifact(db, id, edits ?? [], {
          expected_updated_at,
          title,
          tags,
          pinned,
          prepend_text,
          append_text
        });
        let mermaidWarnings: ReturnType<typeof validateMermaidBlocks> = [];
        if ((edits && edits.length > 0) || prepend_text || append_text) {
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
    'list_revisions',
    {
      title: 'List Artifact Revisions',
      description: 'List saved revision history entries for an artifact (newest first).',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        artifact_id: z.string().min(1).describe('Artifact ID'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(100)
          .optional()
          .describe('Max number of revisions (default 30)')
      })
    },
    async ({ artifact_id, limit }) => {
      const artifact = await getArtifact(db, artifact_id);
      if (!artifact) {
        return errorResult(`Artifact "${artifact_id}" not found.`);
      }
      const revisions = await listArtifactRevisions(db, artifact_id, limit ?? 30);
      return jsonResult({ artifact_id, revisions, count: revisions.length });
    }
  );

  server.registerTool(
    'restore_revision',
    {
      title: 'Restore Artifact Revision',
      description:
        'Restore an artifact to a previous revision by revision ID (automatically snapshots the current state first).',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: z.object({
        artifact_id: z.string().min(1).describe('Artifact ID'),
        revision_id: z.number().int().positive().describe('Revision ID from `list_revisions`')
      })
    },
    async ({ artifact_id, revision_id }) => {
      const restored = await restoreArtifactRevision(db, artifact_id, revision_id);
      if (!restored) {
        return errorResult(`Revision #${revision_id} for artifact "${artifact_id}" not found.`);
      }
      return jsonResult({
        ...artifactWriteSummary(origin, restored),
        restored_revision_id: revision_id
      });
    }
  );

  server.registerTool(
    'delete_artifact',
    {
      title: 'Delete Artifact',
      description: 'Delete an artifact from D1 (optionally also deleting linked R2 images).',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        id: z.string().min(1).describe('Artifact ID'),
        delete_images: z
          .boolean()
          .optional()
          .describe('If true, also delete images linked to this artifact from R2')
      })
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
    'create_image_upload',
    {
      title: 'Create Image Upload URL',
      description:
        'Mint a single-use, short-lived (5 min) HTTP PUT upload URL for uploading a local image file directly (e.g. via curl --data-binary). Prefer this over `upload_image(data_base64)` for local files larger than a few KB so you do not have to pass base64 through tool arguments. The PUT response returns the image key, path, url, and ready-to-use markdown snippet.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: false
      },
      inputSchema: z.object({
        content_type: z
          .enum(ALLOWED_IMAGE_TYPES)
          .describe('Image MIME type of the file you will upload'),
        filename: z.string().optional().describe('Original filename or alt label'),
        artifact_id: z
          .string()
          .optional()
          .describe('Optional artifact ID to associate this image with')
      })
    },
    async ({ content_type, filename, artifact_id }) => {
      try {
        const grant = await createImageUploadToken(db, origin, {
          content_type,
          filename,
          artifact_id
        });
        return jsonResult({
          upload_url: grant.upload_url,
          method: grant.method,
          content_type: grant.content_type,
          filename: grant.filename,
          artifact_id: grant.artifact_id,
          expires_at: grant.expires_at,
          max_bytes: grant.max_bytes,
          curl_command: grant.curl_command
        });
      } catch (err) {
        return errorResult(
          err instanceof Error ? err.message : 'Failed to create image upload URL.'
        );
      }
    }
  );

  server.registerTool(
    'upload_image',
    {
      title: 'Upload Image',
      description:
        'Upload an image to the private R2 bucket (from `data_base64` or by fetching a remote `source_url`) and return a URL served through this server for embedding in markdown. For local files larger than a few KB, prefer `create_image_upload` instead of `data_base64`.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true
      },
      inputSchema: z.object({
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
      })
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
      inputSchema: z.object({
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
      })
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
      inputSchema: z.object({
        key: z.string().min(1).describe('Image key in R2')
      })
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
        'Find and optionally delete R2 images that are not linked to or referenced in any artifact.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        dry_run: z
          .boolean()
          .optional()
          .describe('Preview orphan images without deleting (default true)')
      })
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
      inputSchema: z.object({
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
          .describe('Optional number of days until the share link expires'),
        note: z
          .string()
          .max(280)
          .optional()
          .describe(
            'Optional private owner-only note describing why/where this link is shared (never shown publicly)'
          )
      })
    },
    async ({ artifact_id, token, expires_in_days, note }) => {
      try {
        const share = await createArtifactShare(db, artifact_id, origin, {
          expiresInDays: expires_in_days,
          token,
          note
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
      inputSchema: z.object({
        artifact_id: z.string().min(1).describe('Artifact ID that owns the share'),
        token: z.string().min(1).describe('Active share token to update')
      })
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
      inputSchema: z.object({
        artifact_id: z.string().optional().describe('Optional artifact ID to filter shares')
      })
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
      inputSchema: z.object({
        token: z.string().min(1).describe('Share token to revoke')
      })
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
        'Look up verified Pele-compatible Mermaid 12.1.0 syntax examples for newer `-beta` or uncommon diagram types. Omit `type` to list all available templates.',
      annotations: {
        readOnlyHint: true,
        idempotentHint: true,
        openWorldHint: false
      },
      inputSchema: z.object({
        type: z
          .string()
          .optional()
          .describe(
            'Diagram type or keyword (e.g. "architecture-beta", "radar", "wardley", "sankey"). Omit to list all available templates.'
          )
      })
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
            mimeType: a.kind === 'html' ? 'text/html' : 'text/markdown'
          }))
        };
      }
    }),
    {
      title: 'Artifact',
      description: 'Read a Markdown or HTML artifact by ID.'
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
            mimeType: artifact.kind === 'html' ? 'text/html' : 'text/markdown',
            text: artifact.content
          }
        ]
      };
    }
  );

  return server;
}
