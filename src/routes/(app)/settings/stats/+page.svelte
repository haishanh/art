<script lang="ts">
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
</script>

<svelte:head>
  <title>Stats · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Stats</h2>
    <p class="panel-desc">Overview of your artifacts, tags, images, and shared snapshots.</p>
  </div>
</div>

<div class="stats-grid">
  <div class="stat-card">
    <span class="stat-label">Artifacts</span>
    <span class="stat-value">{data.stats.artifacts}</span>
    <div class="stat-footer">
      <span class="stat-meta">
        {data.stats.markdownArtifacts} Markdown · {data.stats.htmlArtifacts} HTML
      </span>
      <a href="/" class="stat-link">Browse →</a>
    </div>
  </div>

  <div class="stat-card">
    <span class="stat-label">Tags</span>
    <span class="stat-value">{data.stats.tags}</span>
    <div class="stat-footer">
      <span class="stat-meta">
        {#if data.stats.topTags.length > 0}
          Top: {data.stats.topTags.map((t) => `#${t}`).join(' ')}
        {:else}
          No tags yet
        {/if}
      </span>
    </div>
  </div>

  <div class="stat-card">
    <span class="stat-label">Private Images (R2)</span>
    <span class="stat-value">{data.stats.images}</span>
    <div class="stat-footer">
      <span class="stat-meta">{formatBytes(data.stats.imageBytes)}</span>
      <a href="/settings/images" class="stat-link">Manage →</a>
    </div>
  </div>

  <div class="stat-card">
    <span class="stat-label">Public Shares</span>
    <span class="stat-value">{data.stats.activeShares}</span>
    <div class="stat-footer">
      <span class="stat-meta">
        {data.stats.totalShareViews}
        {data.stats.totalShareViews === 1 ? 'total view' : 'total views'}
      </span>
      <a href="/settings/shares" class="stat-link">Manage →</a>
    </div>
  </div>
</div>

<style>
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .stat-card {
    display: grid;
    gap: 0.35rem;
    padding: 0.95rem 1.05rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
  }

  .stat-label {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .stat-value {
    font-size: 1.5rem;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .stat-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }

  .stat-meta {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .stat-link {
    font-size: 0.78rem;
    color: var(--link);
    text-decoration: none;
    white-space: nowrap;
  }

  .stat-link:hover,
  .stat-link:focus-visible {
    text-decoration: underline;
  }

  @media (max-width: 640px) {
    .stats-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
