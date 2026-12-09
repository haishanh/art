import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  ALLOWED_IMAGE_TYPES,
  cleanupOrphanImages,
  createArtifact,
  deleteArtifact,
  deleteImage,
  getArtifact,
  listArtifacts,
  listImages,
  patchArtifact,
  updateArtifact,
  uploadImage
} from './artifacts.ts';
import { createArtifactShare, listShares, revokeShare } from './shares.ts';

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

function artifactUrl(origin: string, id: string) {
  const path = `/e/${encodeURIComponent(id)}`;
  return { path, url: `${origin}${path}` };
}

export function createMcpServer({ db, images, origin }: McpServerContext): McpServer {
  const server = new McpServer({
    name: 'art-mcp',
    version: '0.1.0'
  });

  server.registerTool(
    'list_artifacts',
    {
      title: 'List Markdown Artifacts',
      description:
        'List markdown artifacts stored in D1, with optional search query and tag filter.',
      inputSchema: {
        query: z
          .string()
          .optional()
          .describe('Case-insensitive substring search in title or content'),
        tag: z.string().optional().describe('Filter artifacts by exact tag'),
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
      description: 'Retrieve a markdown artifact and its linked images by id.',
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID')
      }
    },
    async ({ id }) => {
      const artifact = await getArtifact(db, id);
      if (!artifact) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      const linkedImages = await listImages(db, origin, { artifact_id: id });
      return jsonResult({ ...artifact, ...artifactUrl(origin, artifact.id), images: linkedImages });
    }
  );

  server.registerTool(
    'create_artifact',
    {
      title: 'Create Markdown Artifact',
      description: 'Create and store a new markdown artifact in D1.',
      inputSchema: {
        id: z
          .string()
          .optional()
          .describe('Optional custom slug/ID (auto-generated UUID if omitted)'),
        title: z.string().min(1).describe('Artifact title'),
        content: z.string().describe('Markdown content'),
        tags: z.array(z.string()).optional().describe('Optional list of tags')
      }
    },
    async (args) => {
      try {
        const artifact = await createArtifact(db, args);
        return jsonResult({ ...artifact, ...artifactUrl(origin, artifact.id) });
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to create artifact.');
      }
    }
  );

  server.registerTool(
    'update_artifact',
    {
      title: 'Update Markdown Artifact',
      description: 'Update an existing markdown artifact by ID.',
      inputSchema: {
        id: z.string().min(1).describe('Artifact ID'),
        title: z.string().min(1).optional().describe('New title'),
        content: z.string().optional().describe('New markdown content'),
        tags: z.array(z.string()).optional().describe('Replacement list of tags')
      }
    },
    async ({ id, title, content, tags }) => {
      const updated = await updateArtifact(db, id, { title, content, tags });
      if (!updated) {
        return errorResult(`Artifact "${id}" not found.`);
      }
      return jsonResult({ ...updated, ...artifactUrl(origin, updated.id) });
    }
  );

  server.registerTool(
    'patch_artifact',
    {
      title: 'Patch Markdown Artifact',
      description:
        'Apply one or more atomic search-and-replace edits to a markdown artifact without resending the entire document.',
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
          .min(1)
          .describe('Ordered list of search-and-replace edits applied atomically'),
        expected_updated_at: z
          .string()
          .optional()
          .describe(
            'Optional optimistic concurrency guard matching the current updated_at timestamp'
          )
      }
    },
    async ({ id, edits, expected_updated_at }) => {
      try {
        const result = await patchArtifact(db, id, edits, { expected_updated_at });
        return jsonResult({ ...result, ...artifactUrl(origin, result.id) });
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
        'Upload a base64-encoded image to the private R2 bucket and return a URL served through this server for embedding in markdown.',
      inputSchema: {
        data_base64: z
          .string()
          .min(1)
          .describe('Base64-encoded image bytes (data URI prefix optional)'),
        content_type: z
          .enum(ALLOWED_IMAGE_TYPES)
          .describe(
            'Image MIME type (e.g. image/png, image/jpeg, image/webp, image/gif, image/svg+xml, image/avif)'
          ),
        filename: z.string().optional().describe('Original filename or alt label'),
        artifact_id: z
          .string()
          .optional()
          .describe('Optional artifact ID to associate this image with')
      }
    },
    async (args) => {
      try {
        const image = await uploadImage(db, images, origin, args);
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
        'Create an immutable public snapshot share link (/s/<token>) for an artifact. Future edits to the artifact do not alter the snapshot.',
      inputSchema: {
        artifact_id: z.string().min(1).describe('Artifact ID to snapshot and share'),
        expires_in_days: z
          .number()
          .positive()
          .optional()
          .describe('Optional number of days until the share link expires')
      }
    },
    async ({ artifact_id, expires_in_days }) => {
      try {
        const share = await createArtifactShare(db, artifact_id, origin, {
          expiresInDays: expires_in_days
        });
        return jsonResult(share);
      } catch (err) {
        return errorResult(err instanceof Error ? err.message : 'Failed to create share.');
      }
    }
  );

  server.registerTool(
    'list_shares',
    {
      title: 'List Public Shares',
      description: 'List active public snapshot shares, optionally filtered by artifact_id.',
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

  server.registerResource(
    'artifacts-list',
    'artifact://list',
    {
      title: 'Markdown Artifacts List',
      description: 'JSON list of all markdown artifacts stored in D1.',
      mimeType: 'application/json'
    },
    async (uri) => {
      const artifacts = await listArtifacts(db);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(artifacts, null, 2)
          }
        ]
      };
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
