<script lang="ts">
  import 'katex/dist/katex.min.css';
  import { ArrowLeft } from '@lucide/svelte';
  import { mount, unmount } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import CopyCodeButton from '#lib/components/CopyCodeButton.svelte';
  import TableOfContents from '#lib/components/TableOfContents.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let updatedLabel = $derived(
    new Date(data.artifact.updated_at).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC'
    })
  );

  function enhanceCodeBlocks(html: string): Attachment<HTMLElement> {
    void html;
    return (container) => {
      const cleanups: Array<() => void> = [];

      for (const pre of container.querySelectorAll('pre')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'code-block';
        pre.parentNode?.insertBefore(wrapper, pre);
        wrapper.appendChild(pre);

        const instance = mount(CopyCodeButton, {
          target: wrapper,
          props: {
            getCode: () => pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
          }
        });

        cleanups.push(() => {
          unmount(instance);
          if (wrapper.parentNode) {
            wrapper.parentNode.insertBefore(pre, wrapper);
            wrapper.remove();
          }
        });
      }

      return () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      };
    };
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
      <a href="/e/{encodeURIComponent(data.artifact.id)}/edit" class="edit-link">Edit</a>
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

  <div class="markdown-body" {@attach enhanceCodeBlocks(data.html)}>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html data.html}
  </div>
</article>

<style>
  .artifact-layout {
    max-width: 860px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
    font-family: 'Allo', system-ui, sans-serif;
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

  .toc-sidebar {
    grid-column: 1;
    grid-row: 2;
    justify-self: start;
    width: 220px;
    position: sticky;
    top: 2.5rem;
    max-height: calc(100vh - 5rem);
    overflow-y: auto;
  }

  .artifact-layout.has-toc .markdown-body {
    grid-column: 2;
    grid-row: 2;
    min-width: 0;
  }

  .toc-mobile {
    display: none;
    margin-bottom: 1.75rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
  }

  .toc-mobile summary {
    cursor: pointer;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text);
  }

  .toc-mobile-body {
    margin-top: 0.75rem;
  }

  @media (max-width: 1380px) {
    .artifact-layout.has-toc {
      max-width: 860px;
      display: block;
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

  .back-link,
  .edit-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    transition: color 120ms ease;
  }

  .back-link:hover,
  .back-link:focus-visible,
  .edit-link:hover,
  .edit-link:focus-visible {
    color: var(--text);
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

  .markdown-body :global {
    :first-child {
      margin-top: 0;
    }

    h1,
    h2,
    h3,
    h4 {
      margin-top: 1.8em;
      margin-bottom: 0.6em;
      line-height: 1.3;
      letter-spacing: -0.015em;
      scroll-margin-top: 2rem;
    }

    h1 .heading-anchor,
    h2 .heading-anchor,
    h3 .heading-anchor,
    h4 .heading-anchor {
      margin-left: 0.4em;
      color: var(--text-muted);
      text-decoration: none;
      font-weight: 400;
      opacity: 0;
      transition:
        opacity 120ms ease,
        color 120ms ease;
    }

    h1:hover .heading-anchor,
    h2:hover .heading-anchor,
    h3:hover .heading-anchor,
    h4:hover .heading-anchor {
      opacity: 0.65;
    }

    .heading-anchor:hover,
    .heading-anchor:focus-visible {
      opacity: 1 !important;
      color: var(--link);
    }

    h2 {
      padding-bottom: 0.3em;
      border-bottom: 1px solid var(--border-subtle);
    }

    p,
    ul,
    ol,
    blockquote,
    pre,
    table {
      margin: 1em 0;
    }

    li + li {
      margin-top: 0.5em;
    }

    li > ul,
    li > ol {
      margin: 0.4em 0;
    }

    a {
      color: var(--link);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    img {
      max-width: 100%;
      height: auto;
      border-radius: 0.5rem;
      display: block;
      margin: 1.25rem 0;
    }

    code {
      font-family:
        'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em;
      background: var(--code-bg);
      padding: 0.15em 0.35em;
      border-radius: 0.25rem;
    }

    .code-block {
      position: relative;
      margin: 1em 0;
    }

    .code-block pre {
      margin: 0;
      padding-right: 3.25rem;
    }

    pre {
      background: var(--pre-bg);
      color: var(--pre-text);
      border: 1px solid var(--pre-border);
      padding: 1rem 1.25rem;
      border-radius: 0.5rem;
      overflow-x: auto;
      line-height: 1.55;
    }

    pre code {
      background: transparent;
      padding: 0;
      font-size: 0.875rem;
    }

    blockquote {
      margin-left: 0;
      padding: 0.25rem 1rem;
      border-left: 3px solid var(--border-quote);
      color: var(--text-blockquote);
    }

    .mermaid-diagram {
      margin: 1.5rem 0;
      padding: 1rem;
      border: 1px solid var(--border);
      border-radius: 0.625rem;
      background: var(--bg);
      overflow-x: auto;
      display: flex;
      justify-content: center;
    }

    .mermaid-diagram svg {
      max-width: 100%;
      height: auto;
    }

    .katex-display {
      overflow-x: auto;
      overflow-y: hidden;
      padding: 0.4rem 0;
    }

    .callout {
      margin: 1.25rem 0;
      padding: 0.85rem 1rem;
      border: 1px solid var(--border);
      border-left: 3px solid var(--callout-accent, var(--link));
      border-radius: 0.5rem;
      background: var(--surface-subtle);
    }

    .callout > :last-child {
      margin-bottom: 0;
    }

    .callout-title {
      margin: 0 0 0.4rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--callout-accent, var(--link));
    }

    .callout-note {
      --callout-accent: #3b82f6;
    }

    .callout-tip {
      --callout-accent: #22c55e;
    }

    .callout-important {
      --callout-accent: #a855f7;
    }

    .callout-warning {
      --callout-accent: #eab308;
    }

    .callout-caution {
      --callout-accent: #ef4444;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.925rem;
    }

    th,
    td {
      border: 1px solid var(--border);
      padding: 0.5rem 0.75rem;
      text-align: left;
    }

    th {
      background: var(--surface-subtle);
      font-weight: 600;
    }

    hr {
      border: 0;
      border-top: 1px solid var(--border);
      margin: 2rem 0;
    }
  }
</style>
