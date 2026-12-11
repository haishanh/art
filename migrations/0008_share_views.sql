-- Daily-bucketed view counts for public snapshot share links (no PII)
CREATE TABLE IF NOT EXISTS share_views_daily (
  token TEXT NOT NULL REFERENCES artifact_shares (token) ON DELETE CASCADE,
  day TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (token, day)
);

CREATE INDEX IF NOT EXISTS idx_share_views_daily_day ON share_views_daily (day);
