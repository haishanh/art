-- Optional owner-only private note on public share snapshots
ALTER TABLE artifact_shares ADD COLUMN note TEXT;
