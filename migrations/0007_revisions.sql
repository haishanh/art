-- Automatic revision snapshots for artifacts before edits/restores
CREATE TABLE IF NOT EXISTS artifact_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  artifact_id TEXT NOT NULL REFERENCES artifacts (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_artifact_revisions_artifact_id
  ON artifact_revisions (artifact_id, id DESC);
