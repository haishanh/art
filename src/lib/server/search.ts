const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });

export const SNIPPET_START = '[[H]]';
export const SNIPPET_END = '[[/H]]';

export function formatSnippet(raw: string): string {
  // Collapse artificial spaces between CJK characters introduced by Intl.Segmenter
  let cleaned = raw.trim();
  const cjkSpace = /([\p{Script=Han}])\s+(?=[\p{Script=Han}])/gu;
  const cjkBeforeMark = /([\p{Script=Han}])\s+(\[\[\/?H\]\])(?=[\p{Script=Han}])/gu;
  const cjkAfterMark = /([\p{Script=Han}]\[\[\/?H\]\])\s+(?=[\p{Script=Han}])/gu;
  cleaned = cleaned.replace(cjkSpace, '$1');
  cleaned = cleaned.replace(cjkBeforeMark, '$1$2');
  cleaned = cleaned.replace(cjkAfterMark, '$1');
  return cleaned;
}

export function segmentText(text: string): string {
  const tokens: string[] = [];
  for (const { segment, isWordLike } of segmenter.segment(text)) {
    if (isWordLike) {
      tokens.push(segment);
    }
  }
  return tokens.join(' ');
}

function isAsciiWord(token: string): boolean {
  return /^[a-z0-9]+$/i.test(token);
}

export function buildFtsQuery(rawQuery: string): string | null {
  const tokens: string[] = [];
  for (const { segment, isWordLike } of segmenter.segment(rawQuery)) {
    if (isWordLike) {
      tokens.push(segment);
    }
  }

  if (tokens.length === 0) return null;

  return tokens
    .map((token) => {
      const escaped = token.replaceAll('"', '""');
      return isAsciiWord(token) && token.length >= 2 ? `"${escaped}"*` : `"${escaped}"`;
    })
    .join(' ');
}

/**
 * Statements that replace an artifact's FTS row inside a `db.batch(...)` alongside the
 * corresponding write to `artifacts`. Guarded on `(id, updated_at)` so a no-op or conflicted
 * write does not leave the search index out of sync.
 */
export function artifactFtsStatements(
  db: D1Database,
  artifact: { id: string; title: string; content: string; tags: string[]; updated_at: string }
): D1PreparedStatement[] {
  const guard = 'EXISTS (SELECT 1 FROM artifacts WHERE id = ? AND updated_at = ?)';
  const guardParams = [artifact.id, artifact.updated_at];

  return [
    db
      .prepare(`DELETE FROM artifacts_fts WHERE artifact_id = ? AND ${guard}`)
      .bind(artifact.id, ...guardParams),
    db
      .prepare(
        `INSERT INTO artifacts_fts (artifact_id, title, content, tags)
         SELECT ?, ?, ?, ?
         WHERE ${guard}`
      )
      .bind(
        artifact.id,
        segmentText(artifact.title),
        segmentText(artifact.content),
        segmentText(artifact.tags.join(' ')),
        ...guardParams
      )
  ];
}
