const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });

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

export async function upsertArtifactFts(
  db: D1Database,
  artifact: { id: string; title: string; content: string; tags: string[] }
): Promise<void> {
  await db.prepare('DELETE FROM artifacts_fts WHERE artifact_id = ?').bind(artifact.id).run();
  await db
    .prepare('INSERT INTO artifacts_fts (artifact_id, title, content, tags) VALUES (?, ?, ?, ?)')
    .bind(
      artifact.id,
      segmentText(artifact.title),
      segmentText(artifact.content),
      segmentText(artifact.tags.join(' '))
    )
    .run();
}

export async function deleteArtifactFts(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM artifacts_fts WHERE artifact_id = ?').bind(id).run();
}
