<script lang="ts">
  import { enhance } from '$app/forms';
  import { Check, Copy, ExternalLink, FileText, RefreshCw } from '@lucide/svelte';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let copiedToken = $state<string | null>(null);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  let refreshingToken = $state<string | null>(null);
  let refreshedToken = $state<string | null>(null);
  let refreshedTimer: ReturnType<typeof setTimeout> | undefined;

  async function copyLink(token: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      copiedToken = token;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedToken = null;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function isLikelyCustomToken(token: string): boolean {
    return token.length <= 24 || token.includes('-');
  }
</script>

<svelte:head>
  <title>Public Shares · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Public Snapshot Shares</h2>
    <p class="panel-desc">Frozen public snapshots. Edits stay private until you click Update.</p>
  </div>
</div>

{#if data.shares.length === 0}
  <p class="empty">No active public shares.</p>
{:else}
  <ul class="item-list">
    {#each data.shares as share (share.token)}
      {@const isRefreshing = refreshingToken === share.token}
      {@const isRefreshed = refreshedToken === share.token}
      <li class="item">
        <div class="item-info">
          <div class="item-title">
            <a href={share.path} target="_blank" rel="noopener noreferrer" class="share-link">
              <span>{share.title}</span>
              <ExternalLink size={12} strokeWidth={2} class="ext-icon" aria-hidden="true" />
            </a>
            <code class="id-chip" title={share.path}>
              {isLikelyCustomToken(share.token) ? share.path : `/s/${share.token.slice(0, 8)}…`}
            </code>
          </div>
          {#if share.note}
            <p class="share-note">{share.note}</p>
          {/if}
          <div class="item-meta">
            <span>
              {share.views.total}
              {share.views.total === 1 ? 'view' : 'views'}
              {#if share.views.total > 0}
                ({share.views.last_7d} in 7d · {share.views.last_30d} in 30d)
              {/if}
            </span>
            <span>·</span>
            <LocalTime iso={share.created_at} prefix="Captured " />
            {#if share.expires_at}
              <span>·</span>
              <LocalTime iso={share.expires_at} prefix="Expires " />
            {/if}
            {#if share.artifact_id}
              <span>·</span>
              <a href="/e/{encodeURIComponent(share.artifact_id)}" class="source-link">
                <FileText size={11} strokeWidth={2} aria-hidden="true" />
                <span>Source</span>
              </a>
            {/if}
          </div>
        </div>
        <div class="item-actions">
          <button
            type="button"
            class="action-btn"
            onclick={() => copyLink(share.token, share.url)}
          >
            {#if copiedToken === share.token}
              <Check size={13} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
              <span>Copied</span>
            {:else}
              <Copy size={13} strokeWidth={2} aria-hidden="true" />
              <span>Copy</span>
            {/if}
          </button>

          {#if share.artifact_id}
            <form
              method="POST"
              action="?/refreshShare"
              use:enhance={() => {
                const startedAt = Date.now();
                refreshingToken = share.token;
                return async ({ update }) => {
                  const elapsed = Date.now() - startedAt;
                  if (elapsed < 350) {
                    await new Promise((r) => setTimeout(r, 350 - elapsed));
                  }
                  await update();
                  refreshingToken = null;
                  refreshedToken = share.token;
                  clearTimeout(refreshedTimer);
                  refreshedTimer = setTimeout(() => {
                    if (refreshedToken === share.token) refreshedToken = null;
                  }, 2000);
                };
              }}
            >
              <input type="hidden" name="token" value={share.token} />
              <input type="hidden" name="artifact_id" value={share.artifact_id} />
              <button type="submit" class="action-btn" disabled={isRefreshing}>
                {#if isRefreshed && !isRefreshing}
                  <Check size={13} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
                  <span>Updated</span>
                {:else}
                  <RefreshCw
                    size={13}
                    strokeWidth={2}
                    class={isRefreshing ? 'spin' : ''}
                    aria-hidden="true"
                  />
                  <span>Update</span>
                {/if}
              </button>
            </form>
          {/if}

          <ConfirmDialog
            title="Revoke public share?"
            description={`Anyone visiting ${share.path} will immediately get a 404.`}
            confirmLabel="Revoke link"
            formAction="?/revokeShare"
            enhanced
          >
            {#snippet trigger({ props })}
              <button {...props} type="button" class="revoke-btn">Revoke</button>
            {/snippet}
            <input type="hidden" name="token" value={share.token} />
          </ConfirmDialog>
        </div>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .share-link {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--text);
    text-decoration: none;
  }

  .share-link:hover,
  .share-link:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  :global(.ext-icon) {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .source-link {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--text-muted);
    text-decoration: none;
  }

  .source-link:hover,
  .source-link:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  .share-note {
    margin: 0;
    font-size: 0.82rem;
    color: var(--text);
    opacity: 0.85;
    line-height: 1.4;
  }
</style>
