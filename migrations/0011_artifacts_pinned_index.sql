-- Composite index matching listArtifacts ORDER BY pinned DESC, updated_at DESC
CREATE INDEX IF NOT EXISTS idx_artifacts_pinned_updated_at
  ON artifacts (pinned DESC, updated_at DESC);
