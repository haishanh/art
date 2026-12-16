-- Content-addressed cache for SSR-rendered Markdown HTML and TOC
CREATE TABLE IF NOT EXISTS render_cache (
  cache_key TEXT PRIMARY KEY,
  html TEXT NOT NULL,
  toc TEXT NOT NULL,
  created_at TEXT NOT NULL
);
