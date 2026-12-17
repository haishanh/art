<script lang="ts">
  import { ArrowUpRight, Check, Copy, Download } from '@lucide/svelte';
  import ArticleLayout from '#lib/components/ArticleLayout.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import Tooltip from '#lib/components/Tooltip.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let copiedRaw = $state(false);
  let copyingRaw = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  let rawMdUrl = $derived(`/s/${encodeURIComponent(data.share.token)}.md`);
  let rawHtmlUrl = $derived(`/s/${encodeURIComponent(data.share.token)}.html`);

  async function copyRawMarkdown() {
    if (copyingRaw) return;
    copyingRaw = true;
    try {
      const res = await fetch(rawMdUrl);
      if (!res.ok) return;
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      copiedRaw = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedRaw = false;
      }, 2000);
    } catch {
      // Ignore network or clipboard permission errors
    } finally {
      copyingRaw = false;
    }
  }
</script>

<svelte:head>
  <title>{data.share.title}</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<header class="page-header">
  <div class="snapshot-meta">
    <span class="snapshot-badge">Shared snapshot</span>
    <LocalTime iso={data.share.created_at} prefix="Captured " />
  </div>

  <div class="snapshot-actions">
    {#if data.sourceHref}
      <Tooltip label="Open original artifact">
        {#snippet trigger({ props })}
          <a
            {...props}
            href={data.sourceHref}
            class="icon-action"
            aria-label="Open original artifact"
          >
            <ArrowUpRight size={15} strokeWidth={1.85} aria-hidden="true" />
          </a>
        {/snippet}
      </Tooltip>
    {/if}
    {#if data.share.kind === 'markdown'}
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
              <Check size={15} strokeWidth={2.1} aria-hidden="true" />
            {:else}
              <Copy size={15} strokeWidth={1.85} aria-hidden="true" />
            {/if}
          </button>
        {/snippet}
      </Tooltip>

      <Tooltip label="Download .md">
        {#snippet trigger({ props })}
          <a
            {...props}
            href={`${rawMdUrl}?download=1`}
            download
            data-sveltekit-reload
            data-sveltekit-preload-data="off"
            class="icon-action"
            aria-label="Download markdown"
          >
            <Download size={15} strokeWidth={1.85} aria-hidden="true" />
          </a>
        {/snippet}
      </Tooltip>
    {:else}
      <Tooltip label="Download .html">
        {#snippet trigger({ props })}
          <a
            {...props}
            href={`${rawHtmlUrl}?download=1`}
            download
            data-sveltekit-reload
            data-sveltekit-preload-data="off"
            class="icon-action"
            aria-label="Download HTML"
          >
            <Download size={15} strokeWidth={1.85} aria-hidden="true" />
          </a>
        {/snippet}
      </Tooltip>
    {/if}
  </div>
</header>

<ArticleLayout toc={data.toc} html={data.html} htmlArtifact={data.htmlArtifact}>
  {#snippet header()}
    <h1>{data.share.title}</h1>
  {/snippet}
</ArticleLayout>

<style>
  .page-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 1.15rem 2rem;
    font-family: 'Inter Variable', system-ui, sans-serif;
    font-size: 0.8rem;
    color: var(--text-muted);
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

  .snapshot-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }

  .snapshot-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
  }

  .snapshot-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.15rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-size: 0.72rem;
    font-weight: 500;
    letter-spacing: 0.01em;
  }

  .icon-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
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
  .icon-action:focus-visible {
    color: var(--text);
    border-color: var(--border);
    background: var(--surface-subtle);
  }

  .icon-action.copied {
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }

  .icon-action:disabled {
    opacity: 0.5;
    cursor: progress;
  }
</style>
