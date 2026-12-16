<script lang="ts">
  import { enhance } from '$app/forms';
  import { Check, Trash2 } from '@lucide/svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let clearingCache = $state(false);
  let clearedCache = $state(false);
  let clearCacheTimer: ReturnType<typeof setTimeout> | undefined;

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
</script>

<svelte:head>
  <title>Storage &amp; Cache · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Storage &amp; Cache</h2>
    <p class="panel-desc">D1 artifacts, private R2 images, and SSR render cache.</p>
  </div>
</div>

<div class="stats-grid">
  <div class="stat-card">
    <span class="stat-label">Artifacts</span>
    <span class="stat-value">{data.stats.artifacts}</span>
    <a href="/" class="stat-link">Browse all →</a>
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
    <span class="stat-label">SSR Render Cache</span>
    <span class="stat-value">{data.stats.renderCacheRows}</span>
    <div class="stat-footer">
      <span class="stat-meta">Cached rows</span>
      <form
        method="POST"
        action="?/clearRenderCache"
        use:enhance={() => {
          clearingCache = true;
          return async ({ update }) => {
            await update();
            clearingCache = false;
            clearedCache = true;
            clearTimeout(clearCacheTimer);
            clearCacheTimer = setTimeout(() => {
              clearedCache = false;
            }, 2000);
          };
        }}
      >
        <button
          type="submit"
          class="action-btn"
          disabled={clearingCache || data.stats.renderCacheRows === 0}
        >
          {#if clearedCache}
            <Check size={12} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
            <span>Cleared</span>
          {:else}
            <Trash2 size={12} strokeWidth={2} aria-hidden="true" />
            <span>Clear</span>
          {/if}
        </button>
      </form>
    </div>
  </div>
</div>

<style>
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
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
  }

  .stat-link:hover,
  .stat-link:focus-visible {
    text-decoration: underline;
  }

  @media (max-width: 760px) {
    .stats-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
