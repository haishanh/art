import { extractHtmlSearchText, parseArtifactKind, type ArtifactKind } from '#lib/artifact-kind.ts';
import {
  SNIPPET_END,
  SNIPPET_START,
  artifactFtsStatements,
  buildFtsQuery,
  formatSnippet
} from './search.ts';

export interface ArtifactRow {
  id: string;
  title: string;
  content: string;
  kind?: string;
  tags: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

export interface ArtifactSummary {
  id: string;
  title: string;
  kind: ArtifactKind;
  tags: string[];
  pinned: boolean;
  created_at: string;
  updated_at: string;
  snippet?: string;
}

export interface Artifact extends ArtifactSummary {
  content: string;
}

export interface ImageRow {
  key: string;
  artifact_id: string | null;
  filename: string;
  content_type: string;
  size: number;
  created_at: string;
}

export interface ImageRecord extends ImageRow {
  path: string;
  url: string;
}

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/avif': 'avif'
};

export const ALLOWED_IMAGE_TYPES = Object.keys(IMAGE_EXTENSIONS) as [string, ...string[]];

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB

export const MAX_ARTIFACT_REVISIONS = 30;

export interface ArtifactRevisionSummary {
  id: number;
  artifact_id: string;
  title: string;
  kind: ArtifactKind;
  tags: string[];
  content_length: number;
  created_at: string;
}

export interface ArtifactRevision extends ArtifactRevisionSummary {
  content: string;
}

function hasRevisionWorthyChange(
  existing: Artifact,
  next: { title: string; content: string; kind: ArtifactKind; tags: string[] }
): boolean {
  return (
    next.title !== existing.title ||
    next.content !== existing.content ||
    next.kind !== existing.kind ||
    JSON.stringify(next.tags) !== JSON.stringify(existing.tags)
  );
}

async function recordArtifactRevision(db: D1Database, existing: Artifact): Promise<void> {
  await db.batch([
    db
      .prepare(
        'INSERT INTO artifact_revisions (artifact_id, title, content, kind, tags, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .bind(
        existing.id,
        existing.title,
        existing.content,
        existing.kind,
        JSON.stringify(existing.tags),
        existing.updated_at
      ),
    db
      .prepare(
        `DELETE FROM artifact_revisions
         WHERE artifact_id = ?
           AND id NOT IN (
             SELECT id FROM artifact_revisions
             WHERE artifact_id = ?
             ORDER BY id DESC
             LIMIT ?
           )`
      )
      .bind(existing.id, existing.id, MAX_ARTIFACT_REVISIONS)
  ]);
}

export async function listArtifactRevisions(
  db: D1Database,
  artifactId: string,
  limit = MAX_ARTIFACT_REVISIONS
): Promise<ArtifactRevisionSummary[]> {
  const safeLimit = Math.min(Math.max(limit, 1), MAX_ARTIFACT_REVISIONS);
  const { results } = await db
    .prepare(
      `SELECT id, artifact_id, title, kind, tags, length(content) AS content_length, created_at
       FROM artifact_revisions
       WHERE artifact_id = ?
       ORDER BY id DESC
       LIMIT ?`
    )
    .bind(artifactId, safeLimit)
    .all<{
      id: number;
      artifact_id: string;
      title: string;
      kind?: string;
      tags: string;
      content_length: number;
      created_at: string;
    }>();

  return results.map((row) => ({
    id: Number(row.id),
    artifact_id: row.artifact_id,
    title: row.title,
    kind: parseArtifactKind(row.kind),
    tags: parseJsonStringArray(row.tags),
    content_length: Number(row.content_length),
    created_at: row.created_at
  }));
}

export async function getArtifactRevision(
  db: D1Database,
  artifactId: string,
  revisionId: number
): Promise<ArtifactRevision | null> {
  const row = await db
    .prepare(
      `SELECT id, artifact_id, title, content, kind, tags, created_at
       FROM artifact_revisions
       WHERE artifact_id = ? AND id = ?`
    )
    .bind(artifactId, revisionId)
    .first<{
      id: number;
      artifact_id: string;
      title: string;
      content: string;
      kind?: string;
      tags: string;
      created_at: string;
    }>();

  if (!row) return null;

  return {
    id: Number(row.id),
    artifact_id: row.artifact_id,
    title: row.title,
    kind: parseArtifactKind(row.kind),
    content: row.content,
    tags: parseJsonStringArray(row.tags),
    content_length: row.content.length,
    created_at: row.created_at
  };
}

export async function restoreArtifactRevision(
  db: D1Database,
  artifactId: string,
  revisionId: number
): Promise<Artifact | null> {
  const revision = await getArtifactRevision(db, artifactId, revisionId);
  if (!revision) {
    return null;
  }

  return updateArtifact(db, artifactId, {
    title: revision.title,
    kind: revision.kind,
    content: revision.content,
    tags: revision.tags
  });
}

export function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

export function parseTagInput(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function toArtifactSummary(row: Omit<ArtifactRow, 'content'>): ArtifactSummary {
  return {
    id: row.id,
    title: row.title,
    kind: parseArtifactKind(row.kind),
    tags: parseJsonStringArray(row.tags),
    pinned: Boolean(row.pinned),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function toArtifact(row: ArtifactRow): Artifact {
  return {
    ...toArtifactSummary(row),
    content: row.content
  };
}

function toImageRecord(row: ImageRow, origin: string): ImageRecord {
  const path = `/images/${encodeURIComponent(row.key)}`;
  return {
    ...row,
    path,
    url: `${origin}${path}`
  };
}

function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) {
    throw new Error('Artifact id must contain at least one alphanumeric character.');
  }
  return cleaned;
}

function decodeBase64(base64: string): Uint8Array {
  const cleaned = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildArtifactFilter(options: {
  query?: string;
  tag?: string;
  pinned?: boolean;
  kind?: ArtifactKind;
}): {
  isFts: boolean;
  fromClause: string;
  whereClause: string;
  params: unknown[];
} {
  const trimmedQuery = options.query?.trim();
  const trimmedTag = options.tag?.trim();
  const ftsQuery = trimmedQuery ? buildFtsQuery(trimmedQuery) : null;

  if (ftsQuery) {
    const conditions = ['artifacts_fts MATCH ?'];
    const params: unknown[] = [ftsQuery];

    if (trimmedTag) {
      conditions.push('EXISTS (SELECT 1 FROM json_each(a.tags) WHERE value = ?)');
      params.push(trimmedTag);
    }

    if (options.pinned !== undefined) {
      conditions.push('a.pinned = ?');
      params.push(options.pinned ? 1 : 0);
    }

    if (options.kind !== undefined) {
      conditions.push('a.kind = ?');
      params.push(options.kind);
    }

    return {
      isFts: true,
      fromClause: 'artifacts_fts JOIN artifacts a ON a.id = artifacts_fts.artifact_id',
      whereClause: `WHERE ${conditions.join(' AND ')}`,
      params
    };
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (trimmedQuery) {
    const pattern = `%${trimmedQuery}%`;
    conditions.push('(a.title LIKE ? OR a.content LIKE ?)');
    params.push(pattern, pattern);
  }

  if (trimmedTag) {
    conditions.push('EXISTS (SELECT 1 FROM json_each(a.tags) WHERE value = ?)');
    params.push(trimmedTag);
  }

  if (options.pinned !== undefined) {
    conditions.push('a.pinned = ?');
    params.push(options.pinned ? 1 : 0);
  }

  if (options.kind !== undefined) {
    conditions.push('a.kind = ?');
    params.push(options.kind);
  }

  return {
    isFts: false,
    fromClause: 'artifacts a',
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params
  };
}

export async function listArtifacts(
  db: D1Database,
  options: {
    query?: string;
    tag?: string;
    pinned?: boolean;
    kind?: ArtifactKind;
    limit?: number;
    offset?: number;
  } = {}
): Promise<ArtifactSummary[]> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 201);
  const offset = Math.max(options.offset ?? 0, 0);
  const filter = buildArtifactFilter(options);

  if (filter.isFts) {
    const sql = `SELECT a.id, a.title, a.kind, a.tags, a.pinned, a.created_at, a.updated_at,
        snippet(artifacts_fts, 2, ?, ?, '…', 20) AS snippet
      FROM ${filter.fromClause}
      ${filter.whereClause}
      ORDER BY bm25(artifacts_fts, 0.0, 5.0, 1.0, 2.0), a.pinned DESC, a.updated_at DESC
      LIMIT ? OFFSET ?`;

    const { results } = await db
      .prepare(sql)
      .bind(SNIPPET_START, SNIPPET_END, ...filter.params, limit, offset)
      .all<Omit<ArtifactRow, 'content'> & { snippet: string | null }>();

    return results.map((row) => ({
      ...toArtifactSummary(row),
      ...(row.snippet ? { snippet: formatSnippet(row.snippet) } : {})
    }));
  }

  const sql = `SELECT a.id, a.title, a.kind, a.tags, a.pinned, a.created_at, a.updated_at
    FROM ${filter.fromClause}
    ${filter.whereClause}
    ORDER BY a.pinned DESC, a.updated_at DESC
    LIMIT ? OFFSET ?`;

  const { results } = await db
    .prepare(sql)
    .bind(...filter.params, limit, offset)
    .all<Omit<ArtifactRow, 'content'>>();

  return results.map(toArtifactSummary);
}

export async function countArtifacts(
  db: D1Database,
  options: { query?: string; tag?: string; pinned?: boolean; kind?: ArtifactKind } = {}
): Promise<number> {
  const filter = buildArtifactFilter(options);
  const row = await db
    .prepare(`SELECT COUNT(*) AS count FROM ${filter.fromClause} ${filter.whereClause}`)
    .bind(...filter.params)
    .first<{ count: number }>();

  return Number(row?.count ?? 0);
}

export async function listTags(db: D1Database): Promise<Array<{ tag: string; count: number }>> {
  const { results } = await db
    .prepare(
      `SELECT value AS tag, COUNT(*) AS count
       FROM artifacts, json_each(artifacts.tags)
       GROUP BY value
       ORDER BY count DESC, tag ASC`
    )
    .all<{ tag: string; count: number }>();

  return results.map((row) => ({ tag: row.tag, count: Number(row.count) }));
}

export function prepareGetArtifact(db: D1Database, id: string): D1PreparedStatement {
  return db
    .prepare(
      'SELECT id, title, content, kind, tags, pinned, created_at, updated_at FROM artifacts WHERE id = ?'
    )
    .bind(id);
}

export function mapArtifactRow(row: unknown): Artifact | null {
  return row ? toArtifact(row as ArtifactRow) : null;
}

export async function getArtifact(db: D1Database, id: string): Promise<Artifact | null> {
  const row = await prepareGetArtifact(db, id).first<ArtifactRow>();
  return row ? toArtifact(row) : null;
}

export async function createArtifact(
  db: D1Database,
  input: {
    id?: string;
    title: string;
    content: string;
    kind?: ArtifactKind;
    tags?: string[];
    pinned?: boolean;
  }
): Promise<Artifact> {
  const id = input.id ? sanitizeId(input.id) : crypto.randomUUID();
  if (input.id) {
    const existing = await db
      .prepare('SELECT id FROM artifacts WHERE id = ?')
      .bind(id)
      .first<{ id: string }>();
    if (existing) {
      throw new Error(`An artifact with id "${id}" already exists.`);
    }
  }
  const now = new Date().toISOString();
  const kind = parseArtifactKind(input.kind);
  const tags = [...new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean))];
  const pinned = Boolean(input.pinned);
  const ftsContent = kind === 'html' ? extractHtmlSearchText(input.content) : input.content;

  try {
    await db.batch([
      db
        .prepare(
          'INSERT INTO artifacts (id, title, content, kind, tags, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(id, input.title, input.content, kind, JSON.stringify(tags), pinned ? 1 : 0, now, now),
      ...artifactFtsStatements(db, {
        id,
        title: input.title,
        content: ftsContent,
        tags,
        updated_at: now
      })
    ]);
  } catch (err) {
    // Handle a concurrent create racing the check above
    if (err instanceof Error && /UNIQUE constraint failed: artifacts\.id/.test(err.message)) {
      throw new Error(`An artifact with id "${id}" already exists.`);
    }
    throw err;
  }

  return {
    id,
    title: input.title,
    content: input.content,
    kind,
    tags,
    pinned,
    created_at: now,
    updated_at: now
  };
}

export async function upsertArtifact(
  db: D1Database,
  input: {
    id?: string;
    title: string;
    content: string;
    kind?: ArtifactKind;
    tags?: string[];
    pinned?: boolean;
  }
): Promise<{ artifact: Artifact; created: boolean }> {
  if (input.id) {
    const id = sanitizeId(input.id);
    const updated = await updateArtifact(db, id, {
      title: input.title,
      content: input.content,
      kind: input.kind,
      tags: input.tags,
      pinned: input.pinned
    });
    if (updated) {
      return { artifact: updated, created: false };
    }
  }

  const artifact = await createArtifact(db, input);
  return { artifact, created: true };
}

export async function updateArtifact(
  db: D1Database,
  id: string,
  patch: {
    title?: string;
    content?: string;
    kind?: ArtifactKind;
    tags?: string[];
    pinned?: boolean;
  }
): Promise<Artifact | null> {
  const existing = await getArtifact(db, id);
  if (!existing) {
    return null;
  }

  const title = patch.title ?? existing.title;
  const content = patch.content ?? existing.content;
  const kind = patch.kind !== undefined ? parseArtifactKind(patch.kind) : existing.kind;
  const tags =
    patch.tags !== undefined
      ? [...new Set(patch.tags.map((t) => t.trim()).filter(Boolean))]
      : existing.tags;
  const pinned = patch.pinned ?? existing.pinned;
  const updated_at = new Date().toISOString();

  if (hasRevisionWorthyChange(existing, { title, content, kind, tags })) {
    await recordArtifactRevision(db, existing);
  }

  const ftsContent = kind === 'html' ? extractHtmlSearchText(content) : content;

  // The artifact write and its FTS row are one transaction, so a concurrent update can never
  // leave the search index describing a different version than the row.
  await db.batch([
    db
      .prepare(
        'UPDATE artifacts SET title = ?, content = ?, kind = ?, tags = ?, pinned = ?, updated_at = ? WHERE id = ?'
      )
      .bind(title, content, kind, JSON.stringify(tags), pinned ? 1 : 0, updated_at, id),
    ...artifactFtsStatements(db, { id, title, content: ftsContent, tags, updated_at })
  ]);

  return {
    ...existing,
    title,
    content,
    kind,
    tags,
    pinned,
    updated_at
  };
}

export interface PatchEdit {
  old_text: string;
  new_text: string;
  replace_all?: boolean;
}

export interface PatchArtifactResult {
  id: string;
  title: string;
  tags: string[];
  pinned: boolean;
  updated_at: string;
  edits_applied: number;
  total_replacements: number;
  content_length: number;
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let pos = 0;
  while ((pos = haystack.indexOf(needle, pos)) !== -1) {
    count++;
    pos += needle.length;
  }
  return count;
}

export async function patchArtifact(
  db: D1Database,
  id: string,
  edits: PatchEdit[],
  options: {
    expected_updated_at?: string;
    title?: string;
    tags?: string[];
    pinned?: boolean;
    prepend_text?: string;
    append_text?: string;
  } = {}
): Promise<PatchArtifactResult> {
  const hasPrepend = Boolean(options.prepend_text);
  const hasAppend = Boolean(options.append_text);
  const hasMetadataUpdate =
    options.title !== undefined || options.tags !== undefined || options.pinned !== undefined;
  if (edits.length === 0 && !hasPrepend && !hasAppend && !hasMetadataUpdate) {
    throw new Error(
      'At least one edit, prepend_text, append_text, or metadata update (title, tags, pinned) is required.'
    );
  }

  const existing = await getArtifact(db, id);
  if (!existing) {
    throw new Error(`Artifact "${id}" not found.`);
  }

  if (options.expected_updated_at && existing.updated_at !== options.expected_updated_at) {
    throw new Error(
      `Conflict: artifact "${id}" was modified (expected updated_at "${options.expected_updated_at}", actual "${existing.updated_at}").`
    );
  }

  let content = existing.content;
  let total_replacements = 0;

  for (let i = 0; i < edits.length; i++) {
    const { old_text, new_text, replace_all = false } = edits[i];
    if (!old_text) {
      throw new Error(`Edit #${i + 1} failed: old_text must not be empty.`);
    }

    const matches = countOccurrences(content, old_text);
    if (matches === 0) {
      throw new Error(`Edit #${i + 1} failed: old_text was not found in artifact "${id}".`);
    }
    if (matches > 1 && !replace_all) {
      throw new Error(
        `Edit #${i + 1} failed: old_text matched ${matches} times; include more surrounding context or set replace_all: true.`
      );
    }

    if (replace_all) {
      content = content.split(old_text).join(new_text);
      total_replacements += matches;
    } else {
      const idx = content.indexOf(old_text);
      content = content.slice(0, idx) + new_text + content.slice(idx + old_text.length);
      total_replacements += 1;
    }
  }

  if (options.prepend_text) {
    const sep =
      content.length === 0 || options.prepend_text.endsWith('\n') || content.startsWith('\n')
        ? ''
        : '\n\n';
    content = `${options.prepend_text}${sep}${content}`;
    total_replacements += 1;
  }

  if (options.append_text) {
    const sep =
      content.length === 0 || content.endsWith('\n') || options.append_text.startsWith('\n')
        ? ''
        : '\n\n';
    content = `${content}${sep}${options.append_text}`;
    total_replacements += 1;
  }

  const title = options.title ?? existing.title;
  const tags =
    options.tags !== undefined
      ? [...new Set(options.tags.map((t) => t.trim()).filter(Boolean))]
      : existing.tags;
  const pinned = options.pinned ?? existing.pinned;
  const updated_at = new Date().toISOString();

  const results = await db.batch([
    db
      .prepare(
        'UPDATE artifacts SET title = ?, content = ?, tags = ?, pinned = ?, updated_at = ? WHERE id = ? AND updated_at = ?'
      )
      .bind(
        title,
        content,
        JSON.stringify(tags),
        pinned ? 1 : 0,
        updated_at,
        id,
        existing.updated_at
      ),
    ...artifactFtsStatements(db, {
      id: existing.id,
      title,
      content: existing.kind === 'html' ? extractHtmlSearchText(content) : content,
      tags,
      updated_at
    })
  ]);

  if ((results[0]?.meta?.changes ?? 0) === 0) {
    throw new Error(`Conflict: artifact "${id}" was modified concurrently. Please retry.`);
  }

  if (hasRevisionWorthyChange(existing, { title, content, kind: existing.kind, tags })) {
    await recordArtifactRevision(db, existing);
  }

  return {
    id: existing.id,
    title,
    tags,
    pinned,
    updated_at,
    edits_applied: edits.length,
    total_replacements,
    content_length: content.length
  };
}

export async function deleteArtifact(
  db: D1Database,
  images: R2Bucket,
  id: string,
  options: { deleteImages?: boolean; revokeShares?: boolean } = {}
): Promise<{ deleted: boolean; deletedImages: string[] }> {
  const existing = await getArtifact(db, id);
  if (!existing) {
    return { deleted: false, deletedImages: [] };
  }

  const deletedImages: string[] = [];

  if (options.deleteImages) {
    const { results } = await db
      .prepare('SELECT key FROM images WHERE artifact_id = ?')
      .bind(id)
      .all<{ key: string }>();

    for (const row of results) {
      await images.delete(row.key);
      deletedImages.push(row.key);
    }

    await db.prepare('DELETE FROM images WHERE artifact_id = ?').bind(id).run();
  }

  const statements: D1PreparedStatement[] = [];
  if (options.revokeShares) {
    statements.push(
      db
        .prepare(
          'UPDATE artifact_shares SET revoked_at = ? WHERE artifact_id = ? AND revoked_at IS NULL'
        )
        .bind(new Date().toISOString(), id)
    );
  }
  statements.push(
    db.prepare('DELETE FROM artifacts_fts WHERE artifact_id = ?').bind(id),
    db.prepare('DELETE FROM artifacts WHERE id = ?').bind(id)
  );

  await db.batch(statements);

  return { deleted: true, deletedImages };
}

export async function uploadImageBytes(
  db: D1Database,
  images: R2Bucket,
  origin: string,
  input: {
    bytes: Uint8Array | ArrayBuffer;
    content_type: string;
    filename?: string;
    artifact_id?: string;
  }
): Promise<ImageRecord> {
  const ext = IMAGE_EXTENSIONS[input.content_type];
  if (!ext) {
    throw new Error(
      `Unsupported image content_type "${input.content_type}". Allowed: ${ALLOWED_IMAGE_TYPES.join(', ')}`
    );
  }

  const bytes = input.bytes instanceof Uint8Array ? input.bytes : new Uint8Array(input.bytes);
  if (bytes.byteLength === 0) {
    throw new Error('Image data cannot be empty.');
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(`Image exceeds maximum allowed size of ${MAX_IMAGE_BYTES} bytes.`);
  }

  if (input.artifact_id) {
    const artifact = await getArtifact(db, input.artifact_id);
    if (!artifact) {
      throw new Error(`Artifact "${input.artifact_id}" not found.`);
    }
  }

  const key = `${crypto.randomUUID()}.${ext}`;
  const filename = input.filename?.trim() || key;
  const created_at = new Date().toISOString();

  await images.put(key, bytes, {
    httpMetadata: {
      contentType: input.content_type
    },
    customMetadata: {
      filename,
      ...(input.artifact_id ? { artifact_id: input.artifact_id } : {})
    }
  });

  await db
    .prepare(
      'INSERT INTO images (key, artifact_id, filename, content_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(
      key,
      input.artifact_id ?? null,
      filename,
      input.content_type,
      bytes.byteLength,
      created_at
    )
    .run();

  return toImageRecord(
    {
      key,
      artifact_id: input.artifact_id ?? null,
      filename,
      content_type: input.content_type,
      size: bytes.byteLength,
      created_at
    },
    origin
  );
}

export async function uploadImage(
  db: D1Database,
  images: R2Bucket,
  origin: string,
  input: {
    data_base64: string;
    content_type: string;
    filename?: string;
    artifact_id?: string;
  }
): Promise<ImageRecord> {
  const bytes = decodeBase64(input.data_base64);
  return uploadImageBytes(db, images, origin, {
    bytes,
    content_type: input.content_type,
    filename: input.filename,
    artifact_id: input.artifact_id
  });
}

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif'
};

function assertSafeRemoteImageUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid source_url.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('source_url must use http or https.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '[::1]' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('169.254.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('source_url cannot target private or loopback addresses.');
  }

  return parsed;
}

export async function uploadImageFromUrl(
  db: D1Database,
  images: R2Bucket,
  origin: string,
  input: {
    source_url: string;
    content_type?: string;
    filename?: string;
    artifact_id?: string;
  },
  fetcher: typeof fetch = fetch
): Promise<ImageRecord> {
  const parsed = assertSafeRemoteImageUrl(input.source_url);
  const res = await fetcher(parsed.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch source_url (HTTP ${res.status}).`);
  }

  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
      throw new Error(`Image exceeds maximum allowed size of ${MAX_IMAGE_BYTES} bytes.`);
    }
  }

  const rawHeaderType = res.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  const pathBase = decodeURIComponent(parsed.pathname.split('/').pop() ?? '').trim();
  const pathExt = pathBase.includes('.') ? pathBase.split('.').pop()?.toLowerCase() : undefined;
  const inferredFromExt = pathExt ? EXT_TO_CONTENT_TYPE[pathExt] : undefined;

  const contentType =
    input.content_type ||
    (rawHeaderType && rawHeaderType in IMAGE_EXTENSIONS ? rawHeaderType : undefined) ||
    inferredFromExt;

  if (!contentType) {
    throw new Error(
      `Could not determine a supported image content_type from source_url. Allowed: ${ALLOWED_IMAGE_TYPES.join(', ')}`
    );
  }

  const bytes = new Uint8Array(await res.arrayBuffer());
  return uploadImageBytes(db, images, origin, {
    bytes,
    content_type: contentType,
    filename: input.filename || pathBase || undefined,
    artifact_id: input.artifact_id
  });
}

export interface MarkdownHeadingSummary {
  depth: number;
  text: string;
  line: number;
}

export function extractMarkdownHeadings(content: string): MarkdownHeadingSummary[] {
  const lines = content.split(/\r?\n/);
  const headings: MarkdownHeadingSummary[] = [];
  let fence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) {
        fence = marker;
      } else if (fence === marker) {
        fence = null;
      }
      continue;
    }
    if (fence) continue;

    const headingMatch = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (headingMatch) {
      headings.push({
        depth: headingMatch[1].length,
        text: headingMatch[2].trim(),
        line: i + 1
      });
    }
  }

  return headings;
}

export async function listImages(
  db: D1Database,
  origin: string,
  options: { artifact_id?: string; limit?: number } = {}
): Promise<ImageRecord[]> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);

  const { results } = options.artifact_id
    ? await db
        .prepare(
          'SELECT key, artifact_id, filename, content_type, size, created_at FROM images WHERE artifact_id = ? ORDER BY created_at DESC LIMIT ?'
        )
        .bind(options.artifact_id, limit)
        .all<ImageRow>()
    : await db
        .prepare(
          'SELECT key, artifact_id, filename, content_type, size, created_at FROM images ORDER BY created_at DESC LIMIT ?'
        )
        .bind(limit)
        .all<ImageRow>();

  return results.map((row) => toImageRecord(row, origin));
}

export async function deleteImage(db: D1Database, images: R2Bucket, key: string): Promise<boolean> {
  const existing = await db
    .prepare('SELECT key FROM images WHERE key = ?')
    .bind(key)
    .first<{ key: string }>();

  if (!existing) {
    return false;
  }

  await images.delete(key);
  await db.prepare('DELETE FROM images WHERE key = ?').bind(key).run();
  return true;
}

export async function findOrphanImages(db: D1Database, origin: string): Promise<ImageRecord[]> {
  const [{ results: imageRows }, { results: artifactRows }] = await Promise.all([
    db
      .prepare(
        'SELECT key, artifact_id, filename, content_type, size, created_at FROM images ORDER BY created_at DESC'
      )
      .all<ImageRow>(),
    db.prepare('SELECT id, content FROM artifacts').all<{ id: string; content: string }>()
  ]);

  const artifactIds = new Set(artifactRows.map((a) => a.id));

  return imageRows
    .filter((row) => {
      if (row.artifact_id && artifactIds.has(row.artifact_id)) {
        return false;
      }
      const rawPath = `/images/${row.key}`;
      const encodedPath = `/images/${encodeURIComponent(row.key)}`;
      return !artifactRows.some(
        (a) => a.content.includes(rawPath) || a.content.includes(encodedPath)
      );
    })
    .map((row) => toImageRecord(row, origin));
}

export async function cleanupOrphanImages(
  db: D1Database,
  images: R2Bucket,
  origin: string,
  options: { dryRun?: boolean } = {}
): Promise<{ dry_run: boolean; count: number; orphans: ImageRecord[] }> {
  const dryRun = options.dryRun ?? true;
  const orphans = await findOrphanImages(db, origin);

  if (!dryRun) {
    for (const orphan of orphans) {
      await images.delete(orphan.key);
      await db.prepare('DELETE FROM images WHERE key = ?').bind(orphan.key).run();
    }
  }

  return {
    dry_run: dryRun,
    count: orphans.length,
    orphans
  };
}

export function isValidImageKey(key: string | undefined): key is string {
  return Boolean(key && !key.includes('/') && !key.includes('..'));
}

export async function serveR2Image(
  images: R2Bucket,
  key: string,
  request: Request,
  cacheControl: string
): Promise<Response> {
  if (!isValidImageKey(key)) {
    return new Response('Invalid image key', { status: 400 });
  }

  const object = await images.get(key);
  if (!object) {
    return new Response('Image not found', { status: 404 });
  }

  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch && ifNoneMatch === object.httpEtag) {
    return new Response(null, {
      status: 304,
      headers: {
        etag: object.httpEtag,
        'cache-control': cacheControl
      }
    });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/octet-stream');
  }
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', cacheControl);
  headers.set('x-content-type-options', 'nosniff');

  return new Response(object.body, { headers });
}
