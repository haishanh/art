import { parseArtifactKind, type ArtifactKind } from '#lib/artifact-kind.ts';
import { getArtifact, parseJsonStringArray } from './artifacts.ts';
import { randomToken } from './auth.ts';

interface ShareRow {
  token: string;
  artifact_id: string | null;
  title: string;
  content: string;
  kind?: string;
  tags: string;
  image_keys: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  note?: string | null;
}

export interface ShareViewStats {
  total: number;
  last_7d: number;
  last_30d: number;
  last_viewed_day: string | null;
}

interface ShareRowWithViews extends Omit<ShareRow, 'content'> {
  views_total?: number | null;
  views_7d?: number | null;
  views_30d?: number | null;
  last_viewed_day?: string | null;
  artifact_updated_at?: string | null;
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
  note: string | null;
  artifact_updated_at: string | null;
  views: ShareViewStats;
}

const ZERO_VIEWS: ShareViewStats = {
  total: 0,
  last_7d: 0,
  last_30d: 0,
  last_viewed_day: null
};

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|preview|fetch|curl|wget|python-requests|go-http-client|headlesschrome|slackbot|telegrambot|whatsapp|discordbot|twitterbot|facebookexternalhit|linkedinbot|applebot|googlebot|bingbot|duckduckbot|yandexbot|baiduspider|embedly|unfurl/i;

export function isLikelyBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return BOT_UA_PATTERN.test(userAgent);
}

function utcDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function utcDayDaysAgo(now: Date, daysAgo: number): string {
  return utcDayString(new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000));
}

export async function recordShareView(
  db: D1Database,
  token: string,
  now = new Date()
): Promise<void> {
  const day = utcDayString(now);
  await db
    .prepare(
      `INSERT INTO share_views_daily (token, day, views)
       VALUES (?, ?, 1)
       ON CONFLICT(token, day) DO UPDATE SET views = views + 1`
    )
    .bind(token, day)
    .run();
}

export interface ArtifactShare extends ShareSummary {
  content: string;
  kind: ArtifactKind;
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

function toShareSummary(row: ShareRowWithViews, origin: string): ShareSummary {
  const path = `/s/${encodeURIComponent(row.token)}`;
  return {
    token: row.token,
    path,
    url: `${origin}${path}`,
    artifact_id: row.artifact_id,
    title: row.title,
    tags: parseJsonStringArray(row.tags),
    image_keys: parseJsonStringArray(row.image_keys),
    created_at: row.created_at,
    expires_at: row.expires_at,
    note: row.note ?? null,
    artifact_updated_at: row.artifact_updated_at ?? null,
    views: {
      total: Number(row.views_total ?? 0),
      last_7d: Number(row.views_7d ?? 0),
      last_30d: Number(row.views_30d ?? 0),
      last_viewed_day: row.last_viewed_day ?? null
    }
  };
}

const CUSTOM_SHARE_TOKEN_PATTERN = /^[a-z0-9][a-z0-9_-]{2,63}$/;

export async function createArtifactShare(
  db: D1Database,
  artifactId: string,
  origin: string,
  options: { expiresInDays?: number; token?: string; note?: string } = {}
): Promise<ShareSummary> {
  const artifact = await getArtifact(db, artifactId);
  if (!artifact) {
    throw new Error(`Artifact "${artifactId}" not found.`);
  }

  const rawToken = options.token?.trim().toLowerCase();
  let token: string;
  if (rawToken) {
    if (!CUSTOM_SHARE_TOKEN_PATTERN.test(rawToken)) {
      throw new Error(
        'Custom link must be 3–64 characters using letters, numbers, "-" or "_", and start with a letter or number. Uppercase letters are converted to lowercase.'
      );
    }
    const taken = await db
      .prepare('SELECT token FROM artifact_shares WHERE token = ?')
      .bind(rawToken)
      .first<{ token: string }>();
    if (taken) {
      throw new Error(`Share link "/s/${rawToken}" is already taken.`);
    }
    token = rawToken;
  } else {
    token = randomToken(24);
  }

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

  const trimmedNote = options.note?.trim();
  const note = trimmedNote ? trimmedNote.slice(0, 280) : null;

  await db
    .prepare(
      `INSERT INTO artifact_shares
        (token, artifact_id, title, content, kind, tags, image_keys, created_at, expires_at, revoked_at, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
    )
    .bind(
      token,
      artifact.id,
      artifact.title,
      artifact.content,
      artifact.kind,
      JSON.stringify(artifact.tags),
      JSON.stringify(imageKeys),
      created_at,
      expires_at,
      note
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
    expires_at,
    note,
    artifact_updated_at: artifact.updated_at,
    views: { ...ZERO_VIEWS }
  };
}

export async function refreshArtifactShare(
  db: D1Database,
  artifactId: string,
  token: string,
  origin: string
): Promise<ShareSummary> {
  const artifact = await getArtifact(db, artifactId);
  if (!artifact) {
    throw new Error(`Artifact "${artifactId}" not found.`);
  }

  const imageKeys = extractImageKeys(artifact.content);
  const now = new Date().toISOString();

  const result = await db
    .prepare(
      `UPDATE artifact_shares
       SET title = ?, content = ?, kind = ?, tags = ?, image_keys = ?, created_at = ?
       WHERE token = ? AND artifact_id = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
    )
    .bind(
      artifact.title,
      artifact.content,
      artifact.kind,
      JSON.stringify(artifact.tags),
      JSON.stringify(imageKeys),
      now,
      token,
      artifact.id,
      now
    )
    .run();

  if ((result.meta?.changes ?? 0) === 0) {
    throw new Error(`Active share "${token}" not found for artifact "${artifactId}".`);
  }

  const shares = await listShares(db, origin, { artifactId: artifact.id });
  const refreshed = shares.find((s) => s.token === token);
  if (!refreshed) {
    throw new Error(`Active share "${token}" not found for artifact "${artifactId}".`);
  }
  return refreshed;
}

export async function getActiveShare(
  db: D1Database,
  token: string,
  origin = ''
): Promise<ArtifactShare | null> {
  const now = new Date().toISOString();
  const row = await db
    .prepare(
      `SELECT token, artifact_id, title, content, kind, tags, image_keys, created_at, expires_at, revoked_at
       FROM artifact_shares
       WHERE token = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
    )
    .bind(token, now)
    .first<ShareRow>();

  if (!row) return null;

  return {
    ...toShareSummary(row, origin),
    content: row.content,
    kind: parseArtifactKind(row.kind)
  };
}

export function prepareListShares(
  db: D1Database,
  options: { artifactId?: string; now?: Date } = {}
): D1PreparedStatement {
  const nowDate = options.now ?? new Date();
  const now = nowDate.toISOString();
  const since7d = utcDayDaysAgo(nowDate, 6);
  const since30d = utcDayDaysAgo(nowDate, 29);

  const selectCols = `s.token, s.artifact_id, s.title, s.tags, s.image_keys, s.created_at, s.expires_at, s.revoked_at, s.note,
    a.updated_at AS artifact_updated_at,
    COALESCE(v.views_total, 0) AS views_total,
    COALESCE(v.views_7d, 0) AS views_7d,
    COALESCE(v.views_30d, 0) AS views_30d,
    v.last_viewed_day AS last_viewed_day`;

  const viewsJoin = `LEFT JOIN (
    SELECT
      token,
      SUM(views) AS views_total,
      SUM(CASE WHEN day >= ? THEN views ELSE 0 END) AS views_7d,
      SUM(CASE WHEN day >= ? THEN views ELSE 0 END) AS views_30d,
      MAX(day) AS last_viewed_day
    FROM share_views_daily
    GROUP BY token
  ) v ON v.token = s.token`;

  return options.artifactId
    ? db
        .prepare(
          `SELECT ${selectCols}
           FROM artifact_shares s
           LEFT JOIN artifacts a ON a.id = s.artifact_id
           ${viewsJoin}
           WHERE s.artifact_id = ? AND s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > ?)
           ORDER BY s.rowid DESC`
        )
        .bind(since7d, since30d, options.artifactId, now)
    : db
        .prepare(
          `SELECT ${selectCols}
           FROM artifact_shares s
           LEFT JOIN artifacts a ON a.id = s.artifact_id
           ${viewsJoin}
           WHERE s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > ?)
           ORDER BY s.rowid DESC`
        )
        .bind(since7d, since30d, now);
}

export function mapShareRows(rows: unknown[], origin: string): ShareSummary[] {
  return (rows as ShareRowWithViews[]).map((row) => toShareSummary(row, origin));
}

export async function listShares(
  db: D1Database,
  origin: string,
  options: { artifactId?: string; now?: Date } = {}
): Promise<ShareSummary[]> {
  const { results } = await prepareListShares(db, options).all<ShareRowWithViews>();
  return mapShareRows(results, origin);
}

export async function countActiveSharesForArtifact(
  db: D1Database,
  artifactId: string,
  now = new Date()
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM artifact_shares
       WHERE artifact_id = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
    )
    .bind(artifactId, now.toISOString())
    .first<{ count: number }>();
  return Number(row?.count ?? 0);
}

export async function revokeShare(db: D1Database, token: string): Promise<boolean> {
  const now = new Date().toISOString();
  const result = await db
    .prepare('UPDATE artifact_shares SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL')
    .bind(now, token)
    .run();

  return (result.meta?.changes ?? 0) > 0;
}
