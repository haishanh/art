-- Public immutable snapshot share links
CREATE TABLE IF NOT EXISTS artifact_shares (
  token TEXT PRIMARY KEY,
  artifact_id TEXT REFERENCES artifacts (id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  image_keys TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_artifact_shares_artifact_id ON artifact_shares (artifact_id);
CREATE INDEX IF NOT EXISTS idx_artifact_shares_created_at ON artifact_shares (created_at DESC);
