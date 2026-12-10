CREATE VIRTUAL TABLE IF NOT EXISTS artifacts_fts USING fts5(
  artifact_id UNINDEXED,
  title,
  content,
  tags,
  tokenize = 'porter unicode61'
);

INSERT INTO artifacts_fts (artifact_id, title, content, tags)
SELECT id, title, content, tags FROM artifacts;
