<script lang="ts">
  import MarkdownBody from '#lib/components/MarkdownBody.svelte';
  import TableOfContents from '#lib/components/TableOfContents.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let snapshotLabel = $derived(
    new Date(data.share.created_at).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC'
    })
  );
</script>

<svelte:head>
  <title>{data.share.title}</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<article class={['artifact-layout', data.toc.length > 0 && 'has-toc']}>
  <header class="artifact-header">
    <div class="snapshot-bar">
      <span class="snapshot-badge">Shared snapshot</span>
      <time datetime={data.share.created_at}>Captured {snapshotLabel} UTC</time>
    </div>
    <h1>{data.share.title}</h1>
    {#if data.share.tags.length > 0}
      <ul class="tags" aria-label="Tags">
        {#each data.share.tags as tag (tag)}
          <li class="tag">{tag}</li>
        {/each}
      </ul>
    {/if}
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

  .artifact-header {
    margin-bottom: 2rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--border);
  }

  .snapshot-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
    margin-bottom: 0.75rem;
    font-size: 0.8rem;
    color: var(--text-muted);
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

  .artifact-header h1 {
    margin: 0 0 0.75rem;
    font-size: 2rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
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
  }
</style>
