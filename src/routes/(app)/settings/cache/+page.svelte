<script lang="ts">
  import { enhance } from '$app/forms';
  import { Check, Trash2 } from '@lucide/svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let clearingCache = $state(false);
  let clearedCache = $state(false);
  let clearCacheTimer: ReturnType<typeof setTimeout> | undefined;
</script>

<svelte:head>
  <title>Cache · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Cache</h2>
    <p class="panel-desc">
      Content-addressed D1 and in-isolate cache for SSR-rendered Markdown HTML and TOC.
    </p>
  </div>
</div>

<div class="cache-card">
  <div class="cache-rows">
    <div class="cache-row">
      <span class="cache-label">Cached entries</span>
      <span class="cache-value">
        {data.renderCacheRows} <span class="cache-cap">/ {data.maxRows} max</span>
      </span>
    </div>
    <div class="cache-row">
      <span class="cache-label">Render version</span>
      <code class="id-chip">{data.renderVersion}</code>
    </div>
  </div>

  <div class="cache-actions">
    <span class="cache-hint">
      Entries automatically invalidate on content edits or version bumps.
    </span>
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
        disabled={clearingCache || data.renderCacheRows === 0}
      >
        {#if clearedCache}
          <Check size={13} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
          <span>Cleared</span>
        {:else}
          <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
          <span>Clear render cache</span>
        {/if}
      </button>
    </form>
  </div>
</div>

<style>
  .cache-card {
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
    overflow: hidden;
  }

  .cache-rows {
    display: grid;
  }

  .cache-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.85rem 1.1rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .cache-label {
    font-size: 0.86rem;
    color: var(--text-muted);
  }

  .cache-value {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text);
  }

  .cache-cap {
    font-weight: 400;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .cache-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 0.85rem 1.1rem;
    background: var(--surface-subtle);
  }

  .cache-hint {
    font-size: 0.8rem;
    color: var(--text-muted);
  }
</style>
