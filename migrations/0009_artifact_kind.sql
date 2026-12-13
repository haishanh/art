-- Support standalone HTML presentation artifacts ('html') alongside pure 'markdown'
ALTER TABLE artifacts ADD COLUMN kind TEXT NOT NULL DEFAULT 'markdown';
ALTER TABLE artifact_revisions ADD COLUMN kind TEXT NOT NULL DEFAULT 'markdown';
ALTER TABLE artifact_shares ADD COLUMN kind TEXT NOT NULL DEFAULT 'markdown';
