<script lang="ts">
  import { ExternalLink } from '@lucide/svelte';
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
        {data.stats.markdownArtifacts} MD · {data.stats.htmlArtifacts} HTML
        {#if data.stats.pinnedArtifacts > 0}
          · {data.stats.pinnedArtifacts} pinned
        {/if}
        · {formatBytes(data.stats.contentBytes)}
      </span>
      <a href="/" class="stat-link">Browse →</a>
    </div>
  </div>

  <div class="stat-card">
    <span class="stat-label">Tags</span>
    <span class="stat-value">{data.stats.tags}</span>
    <div class="stat-footer">
      <span class="stat-meta">Unique tags across artifacts</span>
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
        {data.stats.totalShareViews === 1 ? 'view' : 'views'}
        {#if data.stats.totalShareViews > 0}
          ({data.stats.views7d} in 7d · {data.stats.views30d} in 30d)
        {/if}
      </span>
      <a href="/settings/shares" class="stat-link">Manage →</a>
    </div>
  </div>
</div>

{#if data.stats.topTags.length > 0}
  <section class="sub-section">
    <h3 class="sub-title">Top Tags</h3>
    <div class="tag-cloud">
      {#each data.stats.topTags as item (item.tag)}
        <a href="/?tag={encodeURIComponent(item.tag)}" class="tag-pill">
          <span>#{item.tag}</span>
          <span class="tag-count">{item.count}</span>
        </a>
      {/each}
    </div>
  </section>
{/if}

{#if data.stats.topShares.length > 0}
  <section class="sub-section">
    <h3 class="sub-title">Most Viewed Shares</h3>
    <ul class="top-shares">
      {#each data.stats.topShares as share (share.token)}
        <li class="top-share-row">
          <a href={share.path} target="_blank" rel="noopener noreferrer" class="top-share-link">
            <span class="top-share-title">{share.title}</span>
            <ExternalLink size={12} strokeWidth={2} class="ext-icon" aria-hidden="true" />
          </a>
          <span class="top-share-views">
            {share.viewsTotal}
            {share.viewsTotal === 1 ? 'view' : 'views'}
            {#if share.views7d > 0}
              <span class="top-share-7d">({share.views7d} in 7d)</span>
            {/if}
          </span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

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

  .sub-section {
    margin-top: 1.75rem;
  }

  .sub-title {
    margin: 0 0 0.7rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .tag-cloud {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .tag-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.28rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text);
    font-size: 0.8rem;
    text-decoration: none;
    transition:
      border-color 120ms ease,
      background-color 120ms ease,
      color 120ms ease;
  }

  .tag-pill:hover,
  .tag-pill:focus-visible {
    border-color: var(--link);
    color: var(--link);
    background: var(--surface-subtle);
  }

  .tag-count {
    font-size: 0.72rem;
    color: var(--text-muted);
  }

  .top-shares {
    list-style: none;
    margin: 0;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
    overflow: hidden;
  }

  .top-share-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.7rem 1rem;
  }

  .top-share-row + .top-share-row {
    border-top: 1px solid var(--border-subtle);
  }

  .top-share-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
    color: var(--text);
    font-size: 0.88rem;
    font-weight: 500;
    text-decoration: none;
  }

  .top-share-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .top-share-link:hover,
  .top-share-link:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  :global(.ext-icon) {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .top-share-views {
    font-size: 0.8rem;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .top-share-7d {
    opacity: 0.85;
  }

  @media (max-width: 640px) {
    .stats-grid {
      grid-template-columns: 1fr;
    }

    .top-share-row {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.25rem;
    }
  }
</style>
