<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { TocItem } from '#lib/server/markdown.ts';
  import HtmlArtifactFrame from './HtmlArtifactFrame.svelte';
  import MarkdownBody from './MarkdownBody.svelte';
  import TableOfContents from './TableOfContents.svelte';

  interface Props {
    toc: TocItem[];
    html?: string;
    htmlArtifact?: { source: string; title: string; openHref?: string };
    header: Snippet;
  }

  let { toc, html = '', htmlArtifact, header }: Props = $props();
</script>

<article class={['artifact-layout', toc.length > 0 && 'has-toc']}>
  <header class="artifact-header">
    {@render header()}
  </header>

  {#if toc.length > 0}
    <aside class="toc-sidebar">
      <TableOfContents items={toc} />
    </aside>

    <details class="toc-mobile">
      <summary>Table of contents</summary>
      <div class="toc-mobile-body">
        <TableOfContents items={toc} />
      </div>
    </details>
  {/if}

  <div class="artifact-body">
    {#if htmlArtifact}
      <HtmlArtifactFrame
        source={htmlArtifact.source}
        title={htmlArtifact.title}
        openHref={htmlArtifact.openHref}
      />
    {:else}
      <MarkdownBody {html} />
    {/if}
  </div>
</article>

<style>
  .artifact-layout {
    max-width: var(--article-max-width, 860px);
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
    font-family: 'IBM Plex Sans Variable', system-ui, sans-serif;
    color: var(--text);
    line-height: 1.7;
  }

  :global(:root[data-article-width='full']) .artifact-layout {
    max-width: none;
    padding-left: 4rem;
    padding-right: 2rem;
  }

  .artifact-layout.has-toc {
    max-width: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, var(--article-max-width, 860px)) minmax(0, 1fr);
    column-gap: 2.5rem;
    align-items: start;
  }

  .artifact-layout.has-toc .artifact-header {
    grid-column: 2;
    grid-row: 1;
  }

  .artifact-layout.has-toc .toc-sidebar {
    grid-column: 3;
    grid-row: 2;
    justify-self: stretch;
    width: 100%;
    position: sticky;
    top: 2.5rem;
    max-height: calc(100vh - 5rem);
    overflow-x: hidden;
    overflow-y: auto;
    padding: 0 0.75rem 2rem;
    box-sizing: border-box;
    scrollbar-width: thin;
    scrollbar-color: transparent transparent;
  }

  .artifact-layout.has-toc .toc-sidebar:hover,
  .artifact-layout.has-toc .toc-sidebar:focus-within {
    scrollbar-color: var(--border) transparent;
  }

  .artifact-layout.has-toc .toc-sidebar > :global(.toc) {
    max-width: 248px;
  }

  .artifact-body {
    font-family: var(--font-reading);
  }

  .artifact-layout.has-toc .artifact-body {
    grid-column: 2;
    grid-row: 2;
    min-width: 0;
  }

  /* Full width: stretch from left button clearance to right TOC */
  :global(:root[data-article-width='full']) .artifact-layout.has-toc {
    grid-template-columns: minmax(0, 1fr) 240px;
    padding-left: 4rem;
    padding-right: 1.5rem;
  }

  :global(:root[data-article-width='full']) .artifact-layout.has-toc .artifact-header,
  :global(:root[data-article-width='full']) .artifact-layout.has-toc .artifact-body {
    grid-column: 1;
  }

  :global(:root[data-article-width='full']) .artifact-layout.has-toc .toc-sidebar {
    grid-column: 2;
  }

  /* Wide preset on screens under 1680px: drop the mirrored left gutter */
  @media (max-width: 1680px) {
    :global(:root[data-article-width='wide']) .artifact-layout.has-toc {
      grid-template-columns: minmax(0, var(--article-max-width, 1100px)) 240px;
      justify-content: center;
      padding-left: 4rem;
      padding-right: 1.5rem;
    }

    :global(:root[data-article-width='wide']) .artifact-layout.has-toc .artifact-header,
    :global(:root[data-article-width='wide']) .artifact-layout.has-toc .artifact-body {
      grid-column: 1;
    }

    :global(:root[data-article-width='wide']) .artifact-layout.has-toc .toc-sidebar {
      grid-column: 2;
    }
  }

  /* Laptop screens: collapse the empty left gutter so article + TOC both breathe */
  @media (max-width: 1440px) {
    .artifact-layout.has-toc {
      grid-template-columns: minmax(0, var(--article-max-width, 860px)) 240px;
      justify-content: center;
      padding-left: 4rem;
      padding-right: 1.5rem;
    }

    .artifact-layout.has-toc .artifact-header,
    .artifact-layout.has-toc .artifact-body {
      grid-column: 1;
    }

    .artifact-layout.has-toc .toc-sidebar {
      grid-column: 2;
    }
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

  @media (max-width: 1024px) {
    .artifact-layout.has-toc,
    :global(:root[data-article-width='wide']) .artifact-layout.has-toc {
      display: block;
      max-width: var(--article-max-width, 860px);
      padding-left: 1.5rem;
      padding-right: 1.5rem;
    }

    :global(:root[data-article-width='full']) .artifact-layout.has-toc {
      display: block;
      max-width: none;
      padding-left: 4rem;
      padding-right: 2rem;
    }

    .toc-sidebar {
      display: none;
    }

    .toc-mobile {
      display: block;
    }
  }

  @media (max-width: 640px) {
    :global(:root[data-article-width='full']) .artifact-layout,
    :global(:root[data-article-width='full']) .artifact-layout.has-toc {
      padding-left: 1.5rem;
      padding-right: 1.5rem;
    }
  }

  .artifact-header {
    margin-bottom: 2rem;
  }

  .artifact-header :global(h1) {
    margin: 0 0 0.75rem;
    font-family: var(--font-reading);
    font-size: 2rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }
</style>
