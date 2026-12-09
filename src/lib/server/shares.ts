import { getArtifact } from './artifacts.ts';

interface ShareRow {
  token: string;
  artifact_id: string | null;
  title: string;
  content: string;
  tags: string;
  image_keys: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
}

export interface ShareSummary {
  token: string;
  path: string;
  url: string;
  artifact_id: string | null;
  title: string;
  tags: string[];
  image_keys: string[];
  created_at: string;
  expires_at: string | null;
}

export interface ArtifactShare extends ShareSummary {
  content: string;
}

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function generateShareToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function extractImageKeys(content: string): string[] {
  const keys = new Set<string>();
  const pattern = /\/images\/([A-Za-z0-9._%-]+)/g;
  for (const match of content.matchAll(pattern)) {
    const raw = match[1];
    if (!raw) continue;
    try {
      const decoded = decodeURIComponent(raw);
      if (decoded && !decoded.includes('/') && !decoded.includes('..')) {
        keys.add(decoded);
      }
    } catch {
      if (!raw.includes('/') && !raw.includes('..')) {
        keys.add(raw);
      }
    }
  }
  return [...keys];
}

export function rewriteShareImagePaths(
  content: string,
  token: string,
  allowedKeys: string[]
): string {
  if (allowedKeys.length === 0) return content;
  const encodedToken = encodeURIComponent(token);
  let rewritten = content;
  for (const key of allowedKeys) {
    const encodedKey = encodeURIComponent(key);
    const target = `/s/${encodedToken}/images/${encodedKey}`;
    rewritten = rewritten.split(`/images/${encodedKey}`).join(target);
    if (encodedKey !== key) {
      rewritten = rewritten.split(`/images/${key}`).join(target);
    }
  }
  return rewritten;
}

function toShareSummary(row: Omit<ShareRow, 'content'>, origin: string): ShareSummary {
  const path = `/s/${encodeURIComponent(row.token)}`;
  return {
    token: row.token,
    path,
    url: `${origin}${path}`,
    artifact_id: row.artifact_id,
    title: row.title,
    tags: parseStringArray(row.tags),
    image_keys: parseStringArray(row.image_keys),
    created_at: row.created_at,
    expires_at: row.expires_at
  };
}

export async function createArtifactShare(
  db: D1Database,
  artifactId: string,
  origin: string,
  options: { expiresInDays?: number } = {}
): Promise<ShareSummary> {
  const artifact = await getArtifact(db, artifactId);
  if (!artifact) {
    throw new Error(`Artifact "${artifactId}" not found.`);
  }

  const token = generateShareToken();
  const imageKeys = extractImageKeys(artifact.content);
  const nowDate = new Date();
  const created_at = nowDate.toISOString();

  let expires_at: string | null = null;
  if (options.expiresInDays !== undefined) {
    if (!Number.isFinite(options.expiresInDays) || options.expiresInDays <= 0) {
      throw new Error('expiresInDays must be a positive number.');
    }
    expires_at = new Date(
      nowDate.getTime() + options.expiresInDays * 24 * 60 * 60 * 1000
    ).toISOString();
  }

  await db
    .prepare(
      `INSERT INTO artifact_shares
        (token, artifact_id, title, content, tags, image_keys, created_at, expires_at, revoked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    )
    .bind(
      token,
      artifact.id,
      artifact.title,
      artifact.content,
      JSON.stringify(artifact.tags),
      JSON.stringify(imageKeys),
      created_at,
      expires_at
    )
    .run();

  const path = `/s/${encodeURIComponent(token)}`;
  return {
    token,
    path,
    url: `${origin}${path}`,
    artifact_id: artifact.id,
    title: artifact.title,
    tags: artifact.tags,
    image_keys: imageKeys,
    created_at,
    expires_at
  };
}

export async function getActiveShare(
  db: D1Database,
  token: string,
  origin = ''
): Promise<ArtifactShare | null> {
  const now = new Date().toISOString();
  const row = await db
    .prepare(
      `SELECT token, artifact_id, title, content, tags, image_keys, created_at, expires_at, revoked_at
       FROM artifact_shares
       WHERE token = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
    )
    .bind(token, now)
    .first<ShareRow>();

  if (!row) return null;

  return {
    ...toShareSummary(row, origin),
    content: row.content
  };
}

export async function listShares(
  db: D1Database,
  origin: string,
  options: { artifactId?: string } = {}
): Promise<ShareSummary[]> {
  const now = new Date().toISOString();
  const { results } = options.artifactId
    ? await db
        .prepare(
          `SELECT token, artifact_id, title, tags, image_keys, created_at, expires_at, revoked_at
           FROM artifact_shares
           WHERE artifact_id = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)
           ORDER BY created_at DESC`
        )
        .bind(options.artifactId, now)
        .all<Omit<ShareRow, 'content'>>()
    : await db
        .prepare(
          `SELECT token, artifact_id, title, tags, image_keys, created_at, expires_at, revoked_at
           FROM artifact_shares
           WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)
           ORDER BY created_at DESC`
        )
        .bind(now)
        .all<Omit<ShareRow, 'content'>>();

  return results.map((row) => toShareSummary(row, origin));
}

export async function revokeShare(db: D1Database, token: string): Promise<boolean> {
  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE artifact_shares SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL')
    .bind(now, token)
    .run();

  return (result.meta?.changes ?? 0) > 0;
}
