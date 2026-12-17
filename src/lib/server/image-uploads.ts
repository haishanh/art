import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, getArtifact } from './artifacts.ts';
import { randomToken, sha256Hex } from './auth.ts';

export const IMAGE_UPLOAD_TOKEN_TTL_SECONDS = 5 * 60; // 5 minutes
const PRUNE_USED_AFTER_MS = 60 * 60 * 1000; // 1 hour

export interface ImageUploadGrant {
  token: string;
  upload_url: string;
  method: 'PUT';
  content_type: string;
  filename: string | null;
  artifact_id: string | null;
  expires_at: string;
  max_bytes: number;
  curl_command: string;
}

export interface ImageUploadTokenRecord {
  artifact_id: string | null;
  filename: string | null;
  content_type: string;
  expires_at: string;
  used_at: string | null;
}

export async function pruneExpiredImageUploadTokens(
  db: D1Database,
  nowMs = Date.now()
): Promise<void> {
  const now = new Date(nowMs).toISOString();
  const usedCutoff = new Date(nowMs - PRUNE_USED_AFTER_MS).toISOString();
  await db
    .prepare(
      'DELETE FROM image_upload_tokens WHERE expires_at <= ? OR (used_at IS NOT NULL AND used_at <= ?)'
    )
    .bind(now, usedCutoff)
    .run();
}

export async function createImageUploadToken(
  db: D1Database,
  origin: string,
  input: {
    content_type: string;
    filename?: string;
    artifact_id?: string;
  },
  nowMs = Date.now()
): Promise<ImageUploadGrant> {
  if (!ALLOWED_IMAGE_TYPES.includes(input.content_type)) {
    throw new Error(
      `Unsupported image content_type "${input.content_type}". Allowed: ${ALLOWED_IMAGE_TYPES.join(', ')}`
    );
  }

  const artifactId = input.artifact_id?.trim() || null;
  if (artifactId) {
    const artifact = await getArtifact(db, artifactId);
    if (!artifact) {
      throw new Error(`Artifact "${artifactId}" not found.`);
    }
  }

  try {
    await pruneExpiredImageUploadTokens(db, nowMs);
  } catch {
    // Opportunistic cleanup should never block token creation
  }

  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const filename = input.filename?.trim() || null;
  const createdAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + IMAGE_UPLOAD_TOKEN_TTL_SECONDS * 1000).toISOString();

  await db
    .prepare(
      `INSERT INTO image_upload_tokens (token_hash, artifact_id, filename, content_type, created_at, expires_at, used_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`
    )
    .bind(tokenHash, artifactId, filename, input.content_type, createdAt, expiresAt)
    .run();

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const uploadUrl = `${normalizedOrigin}/api/images/upload/${token}`;
  const curlCommand = `curl -sS -X PUT -H 'Content-Type: ${input.content_type}' --data-binary @<path-to-file> '${uploadUrl}'`;

  return {
    token,
    upload_url: uploadUrl,
    method: 'PUT',
    content_type: input.content_type,
    filename,
    artifact_id: artifactId,
    expires_at: expiresAt,
    max_bytes: MAX_IMAGE_BYTES,
    curl_command: curlCommand
  };
}

export async function lookupImageUploadToken(
  db: D1Database,
  token: string
): Promise<ImageUploadTokenRecord | null> {
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      'SELECT artifact_id, filename, content_type, expires_at, used_at FROM image_upload_tokens WHERE token_hash = ?'
    )
    .bind(tokenHash)
    .first<ImageUploadTokenRecord>();
  return row ?? null;
}

export async function consumeImageUploadToken(
  db: D1Database,
  token: string,
  nowMs = Date.now()
): Promise<{ artifact_id: string | null; filename: string | null; content_type: string } | null> {
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = new Date(nowMs).toISOString();
  const row = await db
    .prepare(
      `UPDATE image_upload_tokens
       SET used_at = ?
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
       RETURNING artifact_id, filename, content_type`
    )
    .bind(now, tokenHash, now)
    .first<{ artifact_id: string | null; filename: string | null; content_type: string }>();
  return row ?? null;
}
