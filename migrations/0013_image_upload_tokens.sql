-- Single-use short-lived upload tokens for direct HTTP PUT image uploads (e.g. from coding agents)
CREATE TABLE IF NOT EXISTS image_upload_tokens (
  token_hash TEXT PRIMARY KEY,
  artifact_id TEXT,
  filename TEXT,
  content_type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  FOREIGN KEY (artifact_id) REFERENCES artifacts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_image_upload_tokens_expires
  ON image_upload_tokens(expires_at);
