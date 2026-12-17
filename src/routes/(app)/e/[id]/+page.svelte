<script lang="ts">
  import { enhance } from '$app/forms';
  import {
    ArrowLeft,
    Check,
    ChevronDown,
    Copy,
    Download,
    History,
    Pencil,
    Pin,
    RefreshCw,
    Share2
  } from '@lucide/svelte';
  import { Popover, Select, mergeProps } from 'bits-ui';
  import ArticleLayout from '#lib/components/ArticleLayout.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import Tooltip from '#lib/components/Tooltip.svelte';
  import type { PageProps, SubmitFunction } from './$types';

  const EXPIRY_OPTIONS = [
    { value: 'never', label: 'No expiry' },
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' }
  ];

  let { data, form }: PageProps = $props();

  let shareOpen = $derived(
    Boolean(
      form &&
        ('createdShare' in form ||
          'refreshedShare' in form ||
          'revokedToken' in form ||
          'shareError' in form)
    )
  );
  let expiresInDays = $state('never');
  let expiryLabel = $derived(
    EXPIRY_OPTIONS.find((opt) => opt.value === expiresInDays)?.label ?? 'No expiry'
  );
  let copiedToken = $state<string | null>(null);
  let creatingShare = $state(false);
  let justCreatedToken = $state<string | null>(null);
  let justCreatedTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshingToken = $state<string | null>(null);
  let justRefreshedToken = $state<string | null>(null);
  let justRefreshedTimer: ReturnType<typeof setTimeout> | undefined;
  let copiedRaw = $state(false);
  let copyingRaw = $state(false);

  const handleCreateShare: SubmitFunction = () => {
    creatingShare = true;
    return async ({ result, update }) => {
      await update();
      creatingShare = false;
      if (result.type === 'success' && result.data && 'createdShare' in result.data) {
        const created = result.data.createdShare as { token?: string; url?: string } | undefined;
        if (created?.token && created?.url) {
          justCreatedToken = created.token;
          clearTimeout(justCreatedTimer);
          justCreatedTimer = setTimeout(() => {
            if (justCreatedToken === created.token) justCreatedToken = null;
          }, 2400);
          void copyShareUrl(created.token, created.url);
        }
      }
    };
  };

  function handleRefreshShare(token: string): SubmitFunction {
    return () => {
      const startedAt = Date.now();
      refreshingToken = token;
      return async ({ result, update }) => {
        await update();
        const remaining = 350 - (Date.now() - startedAt);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
        if (refreshingToken === token) refreshingToken = null;
        if (result.type === 'success') {
          justRefreshedToken = token;
          clearTimeout(justRefreshedTimer);
          justRefreshedTimer = setTimeout(() => {
            if (justRefreshedToken === token) justRefreshedToken = null;
          }, 2400);
        }
      };
    };
  }

  let rawMdPath = $derived(`/e/${encodeURIComponent(data.artifact.id)}.md`);
  let rawHtmlPath = $derived(`/e/${encodeURIComponent(data.artifact.id)}.html`);

  async function copyRawMarkdown() {
    if (copyingRaw) return;
    copyingRaw = true;
    try {
      const res = await fetch(rawMdPath);
      if (!res.ok) return;
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      copiedRaw = true;
      setTimeout(() => {
        copiedRaw = false;
      }, 2000);
    } catch {
      // Clipboard or network unavailable
    } finally {
      copyingRaw = false;
    }
  }

  async function copyShareUrl(token: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      copiedToken = token;
      setTimeout(() => {
        if (copiedToken === token) copiedToken = null;
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  }
</script>

<svelte:head>
  <title>{data.artifact.title}</title>
</svelte:head>

<header class="page-header">
  <a href="/" class="back-link">
    <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
    <span>Artifacts</span>
  </a>
  <div class="header-actions">
        <form method="POST" action="?/togglePin" use:enhance class="pin-form">
          <Tooltip label={data.artifact.pinned ? 'Unpin artifact' : 'Pin artifact'}>
            {#snippet trigger({ props })}
              <button
                {...props}
                type="submit"
                class={['icon-action', data.artifact.pinned && 'pinned']}
                aria-label={data.artifact.pinned ? 'Unpin artifact' : 'Pin artifact'}
                aria-pressed={data.artifact.pinned}
              >
                <Pin size={16} strokeWidth={1.85} aria-hidden="true" />
              </button>
            {/snippet}
          </Tooltip>
        </form>

        {#if data.artifact.kind === 'markdown'}
          <Tooltip label={copiedRaw ? 'Copied!' : 'Copy .md'}>
            {#snippet trigger({ props })}
              <button
                {...props}
                type="button"
                class={['icon-action', copiedRaw && 'copied']}
                onclick={copyRawMarkdown}
                disabled={copyingRaw}
                aria-label={copiedRaw ? 'Copied markdown' : 'Copy markdown'}
              >
                {#if copiedRaw}
                  <Check size={16} strokeWidth={2.1} aria-hidden="true" />
                {:else}
                  <Copy size={16} strokeWidth={1.85} aria-hidden="true" />
                {/if}
              </button>
            {/snippet}
          </Tooltip>

          <Tooltip label="Download .md">
            {#snippet trigger({ props })}
              <a
                {...props}
                href="{rawMdPath}?download=1"
                download="{data.artifact.id}.md"
                data-sveltekit-reload
                data-sveltekit-preload-data="off"
                class="icon-action"
                aria-label="Download markdown"
              >
                <Download size={16} strokeWidth={1.85} aria-hidden="true" />
              </a>
            {/snippet}
          </Tooltip>
        {:else}
          <Tooltip label="Download .html">
            {#snippet trigger({ props })}
              <a
                {...props}
                href="{rawHtmlPath}?download=1"
                download="{data.artifact.id}.html"
                data-sveltekit-reload
                data-sveltekit-preload-data="off"
                class="icon-action"
                aria-label="Download HTML"
              >
                <Download size={16} strokeWidth={1.85} aria-hidden="true" />
              </a>
            {/snippet}
          </Tooltip>
        {/if}

        <Popover.Root bind:open={shareOpen}>
          <Tooltip
            label={data.shares.length > 0 ? `Share (${data.shares.length} active)` : 'Share'}
          >
            {#snippet trigger({ props: tooltipProps })}
              <Popover.Trigger>
                {#snippet child({ props: popoverProps })}
                  <button
                    {...mergeProps(tooltipProps, popoverProps)}
                    type="button"
                    class={['icon-action', shareOpen && 'active', data.shares.length > 0 && 'shared']}
                    aria-label={data.shares.length > 0
                      ? `Share snapshot (${data.shares.length} active)`
                      : 'Share snapshot'}
                  >
                    <Share2 size={16} strokeWidth={1.85} aria-hidden="true" />
                  </button>
                {/snippet}
              </Popover.Trigger>
            {/snippet}
          </Tooltip>

          <Popover.Portal>
            <Popover.Content
              side="bottom"
              align="end"
              sideOffset={8}
              class="art-share-popover"
              aria-label="Public snapshot shares"
            >
              <div class="share-panel-head">
                <h2>Share a snapshot</h2>
                <p class="share-desc">
                  Frozen at capture time — future edits stay private until you click Update on an
                  existing link.
                </p>
              </div>

              <form
                method="POST"
                action="?/createShare"
                use:enhance={handleCreateShare}
                class="share-create-form"
              >
                <input
                  type="text"
                  name="note"
                  class="share-note-input"
                  placeholder="Private note (optional, e.g. Shared in Discord)"
                  maxlength="280"
                  aria-label="Private note"
                />

                <div class="share-custom-link-field">
                  <label class="share-custom-link-wrap">
                    <span class="share-link-prefix">/s/</span>
                    <input
                      type="text"
                      name="custom_token"
                      class="share-custom-link-input"
                      placeholder="custom-link (optional)"
                      autocomplete="off"
                      autocapitalize="off"
                      spellcheck="false"
                      maxlength="64"
                    />
                  </label>
                  <span class="share-custom-hint">
                    Leave blank for a random private link. Custom links are easier to guess.
                  </span>
                </div>

                <div class="share-create-row">
                  <input
                    type="hidden"
                    name="expires_in_days"
                    value={expiresInDays === 'never' ? '' : expiresInDays}
                  />
                  <Select.Root type="single" bind:value={expiresInDays} items={EXPIRY_OPTIONS}>
                    <Select.Trigger class="art-select-trigger" aria-label="Expiration">
                      <span>{expiryLabel}</span>
                      <ChevronDown size={13} strokeWidth={2} aria-hidden="true" />
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Content sideOffset={4} class="art-select-content">
                        <Select.Viewport>
                          {#each EXPIRY_OPTIONS as option (option.value)}
                            <Select.Item
                              value={option.value}
                              label={option.label}
                              class="art-select-item"
                            >
                              {#snippet children({ selected })}
                                <span>{option.label}</span>
                                {#if selected}
                                  <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                                {/if}
                              {/snippet}
                            </Select.Item>
                          {/each}
                        </Select.Viewport>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                  <button
                    type="submit"
                    class={['share-create-btn', justCreatedToken && 'created']}
                    disabled={creatingShare}
                  >
                    {#if creatingShare}
                      <span>Creating…</span>
                    {:else if justCreatedToken}
                      <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                      <span>Created &amp; copied</span>
                    {:else}
                      <span>Create snapshot link</span>
                    {/if}
                  </button>
                </div>
              </form>

              {#if form && 'shareError' in form && form.shareError}
                <p class="share-error" role="alert">{form.shareError}</p>
              {/if}

              {#if data.shares.length > 0}
                <ul class="share-list">
                  {#each data.shares as share (share.token)}
                    <li class={['share-item', justCreatedToken === share.token && 'share-item-new']}>
                      <div class="share-item-info">
                        <a
                          href={share.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="share-url"
                        >
                          {share.url}
                        </a>
                        {#if share.note}
                          <span class="share-note">{share.note}</span>
                        {/if}
                        <span class="share-meta">
                          {share.views.total}
                          {share.views.total === 1 ? 'view' : 'views'}
                          {#if share.views.total > 0}
                            ({share.views.last_7d} in 7d)
                          {/if}
                          · <LocalTime iso={share.created_at} prefix="Captured " />
                          {#if data.artifact.updated_at > share.created_at}
                            <span
                              class="share-stale-badge"
                              title="Artifact was edited after this snapshot was captured"
                            >
                              Old version
                            </span>
                          {/if}
                          {#if share.expires_at}
                            · <LocalTime iso={share.expires_at} prefix="Expires " />
                          {/if}
                        </span>
                      </div>
                      <div class="share-item-actions">
                        <button
                          type="button"
                          class="share-btn"
                          onclick={() => copyShareUrl(share.token, share.url)}
                        >
                          {#if copiedToken === share.token}
                            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>Copied</span>
                          {:else}
                            <Copy size={13} strokeWidth={2} aria-hidden="true" />
                            <span>Copy</span>
                          {/if}
                        </button>
                        <form
                          method="POST"
                          action="?/refreshShare"
                          use:enhance={handleRefreshShare(share.token)}
                        >
                          <input type="hidden" name="token" value={share.token} />
                          <button
                            type="submit"
                            disabled={refreshingToken === share.token}
                            class={[
                              'share-btn',
                              justRefreshedToken === share.token
                                ? 'share-btn-updated'
                                : data.artifact.updated_at > share.created_at &&
                                  'share-update-highlight'
                            ]}
                            title="Update this link with the latest version of this artifact"
                          >
                            {#if refreshingToken === share.token}
                              <span class="share-spin" aria-hidden="true">
                                <RefreshCw size={12} strokeWidth={2} />
                              </span>
                              <span>Updating…</span>
                            {:else if justRefreshedToken === share.token}
                              <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                              <span>Updated</span>
                            {:else}
                              <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
                              <span>Update</span>
                            {/if}
                          </button>
                        </form>
                        <form method="POST" action="?/revokeShare" use:enhance>
                          <input type="hidden" name="token" value={share.token} />
                          <button type="submit" class="share-revoke-btn">Revoke</button>
                        </form>
                      </div>
                    </li>
                  {/each}
                </ul>
              {/if}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <Tooltip label="Revision history">
          {#snippet trigger({ props })}
            <a
              {...props}
              href="/e/{encodeURIComponent(data.artifact.id)}/history"
              class="icon-action"
              aria-label="Revision history"
            >
              <History size={16} strokeWidth={1.85} aria-hidden="true" />
            </a>
          {/snippet}
        </Tooltip>

        <Tooltip label="Edit">
          {#snippet trigger({ props })}
            <a
              {...props}
              href="/e/{encodeURIComponent(data.artifact.id)}/edit"
              class="icon-action"
              aria-label="Edit artifact"
            >
              <Pencil size={16} strokeWidth={1.85} aria-hidden="true" />
            </a>
          {/snippet}
        </Tooltip>
      </div>
</header>

<ArticleLayout toc={data.toc} html={data.html} htmlArtifact={data.htmlArtifact}>
  {#snippet header()}
    <h1>{data.artifact.title}</h1>
    <div class="artifact-meta">
      <LocalTime iso={data.artifact.updated_at} prefix="Updated " />
      {#if data.artifact.tags.length > 0}
        <ul class="tags" aria-label="Tags">
          {#each data.artifact.tags as tag (tag)}
            <li>
              <a href="/?tag={encodeURIComponent(tag)}" class="tag">{tag}</a>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/snippet}
</ArticleLayout>

<style>
  .page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.15rem 2rem;
    font-family: 'Inter Variable', system-ui, sans-serif;
  }

  .page-header + :global(.artifact-layout) {
    padding-top: 1.25rem;
  }

  @media (max-width: 640px) {
    .page-header {
      padding: 0.9rem 1.25rem;
    }
  }

  @media print {
    .page-header {
      display: none;
    }
  }

  .header-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .pin-form {
    display: inline-flex;
    margin: 0;
  }

  .icon-action.pinned,
  .icon-action.shared {
    color: var(--link);
  }

  .icon-action.pinned :global(svg) {
    fill: currentColor;
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    cursor: pointer;
    transition: color 120ms ease;
  }

  .back-link:hover,
  .back-link:focus-visible {
    color: var(--text);
  }

  .icon-action {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 9999px;
    background: transparent;
    color: var(--text-muted);
    text-decoration: none;
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .icon-action:hover,
  .icon-action:focus-visible,
  .icon-action.active {
    color: var(--text);
    border-color: var(--border);
    background: var(--surface-subtle);
  }

  .icon-action.copied {
    color: var(--copy-success);
  }

  .icon-action:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  :global(.art-share-popover) {
    z-index: 50;
    width: min(440px, calc(100vw - 2rem));
    padding: 1rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.22);
    outline: none;
  }

  .share-panel-head {
    margin-bottom: 0.85rem;
  }

  .share-panel-head h2 {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
  }

  .share-desc {
    margin: 0.2rem 0 0;
    font-size: 0.8rem;
    line-height: 1.45;
    color: var(--text-muted);
  }

  .share-create-form {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.65rem;
  }

  :global(.art-select-trigger) {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    min-width: 6.75rem;
    padding: 0.38rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
    transition: border-color 120ms ease;
  }

  :global(.art-select-trigger:hover),
  :global(.art-select-trigger:focus-visible) {
    border-color: var(--border-quote);
  }

  :global(.art-select-content) {
    z-index: 70;
    min-width: var(--bits-select-anchor-width);
    padding: 0.25rem;
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.2);
    outline: none;
  }

  :global(.art-select-item) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.38rem 0.6rem;
    border-radius: 0.38rem;
    font-size: 0.8rem;
    cursor: pointer;
    user-select: none;
    outline: none;
  }

  :global(.art-select-item[data-highlighted]) {
    background: var(--surface);
  }

  .share-create-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid transparent;
    border-radius: 9999px;
    background: var(--text);
    color: var(--bg);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      opacity 120ms ease,
      background-color 150ms ease,
      color 150ms ease,
      border-color 150ms ease;
  }

  .share-create-btn:hover:not(:disabled) {
    opacity: 0.9;
  }

  .share-create-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .share-create-btn.created {
    background: color-mix(in srgb, var(--copy-success) 16%, var(--bg));
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }

  .share-custom-link-field {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    width: 100%;
  }

  .share-note-input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.38rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    font-size: 0.8rem;
    outline: none;
    transition:
      border-color 120ms ease,
      box-shadow 120ms ease;
  }

  .share-note-input:focus {
    border-color: var(--link);
    box-shadow: 0 0 0 2px var(--focus-ring);
  }

  .share-note-input::placeholder {
    color: var(--text-muted);
    opacity: 0.7;
  }

  .share-note {
    font-size: 0.78rem;
    color: var(--text);
    opacity: 0.85;
    line-height: 1.35;
  }

  .share-custom-link-wrap {
    display: flex;
    align-items: center;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    overflow: hidden;
    transition:
      border-color 120ms ease,
      box-shadow 120ms ease;
  }

  .share-custom-link-wrap:focus-within {
    border-color: var(--link);
    box-shadow: 0 0 0 2px var(--focus-ring);
  }

  .share-link-prefix {
    padding: 0.38rem 0.15rem 0.38rem 0.65rem;
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.78rem;
    color: var(--text-muted);
    user-select: none;
  }

  .share-custom-link-input {
    flex: 1;
    min-width: 0;
    padding: 0.38rem 0.65rem 0.38rem 0.1rem;
    border: 0;
    background: transparent;
    color: var(--text);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.78rem;
    outline: none;
  }

  .share-custom-link-input::placeholder {
    color: var(--text-muted);
    opacity: 0.7;
  }

  .share-custom-hint {
    font-size: 0.72rem;
    color: var(--text-muted);
  }

  .share-create-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
  }

  .share-stale-badge {
    display: inline-flex;
    align-items: center;
    margin-left: 0.3rem;
    padding: 0.05rem 0.4rem;
    border-radius: 9999px;
    border: 1px solid color-mix(in srgb, #eab308 40%, var(--border));
    background: color-mix(in srgb, #eab308 12%, transparent);
    color: #eab308;
    font-size: 0.68rem;
    font-weight: 500;
    vertical-align: middle;
  }

  .share-update-highlight {
    color: var(--text);
    border-color: var(--border-quote);
  }

  .share-btn-updated {
    background: color-mix(in srgb, var(--copy-success) 16%, var(--bg));
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }

  .share-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .share-spin {
    display: inline-flex;
    align-items: center;
    animation: share-spin 0.7s linear infinite;
  }

  @keyframes share-spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  .share-error {
    margin: 0.75rem 0 0;
    color: #ef4444;
    font-size: 0.82rem;
  }

  .share-list {
    list-style: none;
    margin: 0.9rem 0 0;
    padding: 0.85rem 0 0;
    border-top: 1px solid var(--border);
    display: grid;
    gap: 0.6rem;
  }

  .share-item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.45rem 0.55rem;
    margin: 0 -0.55rem;
    border-radius: 0.5rem;
    border: 1px solid transparent;
    transition:
      background-color 250ms ease,
      border-color 250ms ease;
  }

  .share-item-new {
    background: color-mix(in srgb, var(--link) 10%, var(--surface-subtle));
    border-color: color-mix(in srgb, var(--link) 38%, var(--border));
  }

  .share-item-info {
    display: grid;
    gap: 0.15rem;
    min-width: 0;
  }

  .share-url {
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.78rem;
    color: var(--link);
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .share-url:hover {
    text-decoration: underline;
  }

  .share-meta {
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .share-item-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .share-btn,
  .share-revoke-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.76rem;
    cursor: pointer;
    white-space: nowrap;
    transition:
      color 120ms ease,
      border-color 120ms ease;
  }

  .share-btn:hover {
    color: var(--text);
    border-color: var(--border-quote);
  }

  .share-revoke-btn:hover {
    color: #ef4444;
    border-color: rgba(239, 68, 68, 0.45);
  }

  .artifact-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .tag {
    display: inline-block;
    padding: 0.15rem 0.55rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--tag-text);
    font-size: 0.75rem;
    font-weight: 500;
    text-decoration: none;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  .tag:hover,
  .tag:focus-visible {
    background: var(--border);
    color: var(--text);
  }
</style>
