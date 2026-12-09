<script lang="ts">
  import { ArrowLeft, Check, ChevronDown, Copy, Download, Pencil, Share2 } from '@lucide/svelte';
  import { Popover, Select, mergeProps } from 'bits-ui';
  import MarkdownBody from '#lib/components/MarkdownBody.svelte';
  import TableOfContents from '#lib/components/TableOfContents.svelte';
  import Tooltip from '#lib/components/Tooltip.svelte';
  import type { PageProps } from './$types';

  const EXPIRY_OPTIONS = [
    { value: 'never', label: 'No expiry' },
    { value: '7', label: '7 days' },
    { value: '30', label: '30 days' }
  ];

  let { data, form }: PageProps = $props();

  let shareOpen = $derived(
    Boolean(form && ('createdShare' in form || 'revokedToken' in form || 'shareError' in form))
  );
  let expiresInDays = $state('never');
  let expiryLabel = $derived(
    EXPIRY_OPTIONS.find((opt) => opt.value === expiresInDays)?.label ?? 'No expiry'
  );
  let copiedToken = $state<string | null>(null);
  let copiedRaw = $state(false);
  let copyingRaw = $state(false);

  let rawMdPath = $derived(`/e/${encodeURIComponent(data.artifact.id)}.md`);

  let updatedLabel = $derived(
    new Date(data.artifact.updated_at).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC'
    })
  );

  function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC'
    });
  }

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

<article class={['artifact-layout', data.toc.length > 0 && 'has-toc']}>
  <header class="artifact-header">
    <div class="header-nav">
      <a href="/" class="back-link">
        <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
        <span>Artifacts</span>
      </a>
      <div class="header-actions">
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
              class="icon-action"
              aria-label="Download markdown"
            >
              <Download size={16} strokeWidth={1.85} aria-hidden="true" />
            </a>
          {/snippet}
        </Tooltip>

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
                    class={['icon-action', shareOpen && 'active']}
                    aria-label={data.shares.length > 0
                      ? `Share snapshot (${data.shares.length} active)`
                      : 'Share snapshot'}
                  >
                    <Share2 size={16} strokeWidth={1.85} aria-hidden="true" />
                    {#if data.shares.length > 0}
                      <span class="share-dot" aria-hidden="true"></span>
                    {/if}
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
                <h2>Share a fixed snapshot</h2>
                <p class="share-desc">
                  Creates a public read-only link frozen at this version. Future edits won't appear
                  in the snapshot.
                </p>
              </div>

              <form method="POST" action="?/createShare" class="share-create-form">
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
                <button type="submit" class="share-create-btn">Create snapshot link</button>
              </form>

              {#if form && 'shareError' in form && form.shareError}
                <p class="share-error" role="alert">{form.shareError}</p>
              {/if}

              {#if data.shares.length > 0}
                <ul class="share-list">
                  {#each data.shares as share (share.token)}
                    <li class="share-item">
                      <div class="share-item-info">
                        <a
                          href={share.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="share-url"
                        >
                          {share.url}
                        </a>
                        <span class="share-meta">
                          Captured {formatDateTime(share.created_at)} UTC
                          {#if share.expires_at}
                            · Expires {formatDateTime(share.expires_at)} UTC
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
                        <form method="POST" action="?/revokeShare">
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
    </div>

    <h1>{data.artifact.title}</h1>
    <div class="artifact-meta">
      <time datetime={data.artifact.updated_at}>Updated {updatedLabel} UTC</time>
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
  </header>

  {#if data.toc.length > 0}
    <aside class="toc-sidebar">
      <TableOfContents items={data.toc} />
    </aside>

    <details class="toc-mobile">
      <summary>Table of contents</summary>
      <div class="toc-mobile-body">
        <TableOfContents items={data.toc} />
      </div>
    </details>
  {/if}

  <div class="artifact-body">
    <MarkdownBody html={data.html} />
  </div>
</article>

<style>
  .artifact-layout {
    max-width: 860px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
    font-family: 'IBM Plex Sans Variable', system-ui, sans-serif;
    color: var(--text);
    line-height: 1.7;
  }

  .artifact-layout.has-toc {
    max-width: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 860px) minmax(0, 1fr);
    column-gap: 2.5rem;
    align-items: start;
  }

  .artifact-layout.has-toc .artifact-header {
    grid-column: 2;
    grid-row: 1;
  }

  .artifact-layout.has-toc .toc-sidebar {
    grid-column: 1;
    grid-row: 2;
    justify-self: stretch;
    width: 100%;
    position: sticky;
    top: 2.5rem;
    min-height: calc(100vh - 5rem);
    max-height: calc(100vh - 5rem);
    overflow-y: auto;
    padding-right: 0.75rem;
  }

  .artifact-layout.has-toc .toc-sidebar > :global(.toc) {
    max-width: 240px;
    opacity: 0.35;
    transition: opacity 200ms ease;
  }

  .artifact-layout.has-toc .toc-sidebar:hover > :global(.toc),
  .artifact-layout.has-toc .toc-sidebar:focus-within > :global(.toc) {
    opacity: 1;
  }

  .artifact-layout.has-toc .artifact-body {
    grid-column: 2;
    grid-row: 2;
    min-width: 0;
  }

  .toc-mobile {
    display: none;
    margin-bottom: 1.5rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
  }

  .toc-mobile summary {
    cursor: pointer;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text);
  }

  .toc-mobile-body {
    margin-top: 0.75rem;
  }

  @media (max-width: 1200px) {
    .artifact-layout.has-toc {
      display: block;
      max-width: 860px;
    }

    .toc-sidebar {
      display: none;
    }

    .toc-mobile {
      display: block;
    }
  }

  .header-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 0.85rem;
  }

  .header-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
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
    outline: none;
  }

  .icon-action.copied {
    color: var(--copy-success);
  }

  .icon-action:disabled {
    opacity: 0.5;
    cursor: wait;
  }

  .share-dot {
    position: absolute;
    top: 0.35rem;
    right: 0.35rem;
    width: 0.38rem;
    height: 0.38rem;
    border-radius: 9999px;
    background: var(--link);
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
    align-items: center;
    gap: 0.5rem;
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
    outline: none;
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
  }

  .share-create-btn:hover {
    opacity: 0.9;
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

  .artifact-header {
    margin-bottom: 2rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--border);
  }

  .artifact-header h1 {
    margin: 0 0 0.75rem;
    font-size: 2rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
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
