-- Pin/star important artifacts so they stay at the top of lists
ALTER TABLE artifacts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_artifacts_pinned_updated_at ON artifacts (pinned DESC, updated_at DESC);
