<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    ChevronLeft,
    ChevronRight,
    Image,
    LogOut,
    Pin,
    Plus,
    Search,
    Settings,
    X
  } from '@lucide/svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import Logo from '#lib/components/Logo.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  let query = $derived(data.query);
  let searchInputEl: HTMLInputElement | undefined;

  let clearTagHref = $derived(data.query ? `/?q=${encodeURIComponent(data.query)}` : '/');

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams();
    if (data.query) params.set('q', data.query);
    if (data.tag) params.set('tag', data.tag);
    if (targetPage > 1) params.set('page', String(targetPage));
    const qs = params.toString();
    return qs ? `/?${qs}` : '/';
  }

  function captureSearchInput(node: HTMLInputElement) {
    searchInputEl = node;
    return () => {
      searchInputEl = undefined;
    };
  }

  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;
    event.preventDefault();
    searchInputEl?.focus();
    searchInputEl?.select();
  }

  function clearSearch() {
    query = '';
    if (data.query) {
      goto(data.tag ? `/?tag=${encodeURIComponent(data.tag)}` : '/');
    }
  }

  function parseSnippet(snippet: string): Array<{ text: string; highlight: boolean }> {
    const parts: Array<{ text: string; highlight: boolean }> = [];
    let rest = snippet;
    while (rest.length > 0) {
      const start = rest.indexOf('[[H]]');
      if (start === -1) {
        parts.push({ text: rest, highlight: false });
        break;
      }
      if (start > 0) {
        parts.push({ text: rest.slice(0, start), highlight: false });
      }
      rest = rest.slice(start + 5);
      const end = rest.indexOf('[[/H]]');
      if (end === -1) {
        parts.push({ text: rest, highlight: true });
        break;
      }
      parts.push({ text: rest.slice(0, end), highlight: true });
      rest = rest.slice(end + 6);
    }
    return parts;
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
  <title>{data.query ? `Search: ${data.query} · Artifacts` : 'Artifacts'}</title>
</svelte:head>

<header class="page-header">
  <a href="/" class="brand" aria-label="Artifacts">
    <Logo height={26} />
  </a>

  <nav class="header-nav" aria-label="Primary">
    <a href="/new" class="nav-item">
      <Plus size={15} strokeWidth={2} aria-hidden="true" />
      <span>New</span>
    </a>
    <a href="/images" class="nav-item">
      <Image size={15} strokeWidth={1.85} aria-hidden="true" />
      <span>Images</span>
    </a>
    <a href="/settings" class="nav-item">
      <Settings size={15} strokeWidth={1.85} aria-hidden="true" />
      <span>Settings</span>
    </a>
    <form method="POST" action="/logout" class="logout-form">
      <button type="submit" class="nav-item">
        <LogOut size={15} strokeWidth={1.85} aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </form>
  </nav>
</header>

<main class="home">
  <form method="GET" action="/" class="search-form" role="search">
    {#if data.tag}
      <input type="hidden" name="tag" value={data.tag} />
    {/if}
    <span class="search-icon" aria-hidden="true">
      <Search size={16} strokeWidth={2} />
    </span>
    <input
      {@attach captureSearchInput}
      type="search"
      name="q"
      bind:value={query}
      placeholder="Search artifacts…"
      aria-label="Search artifacts"
      class="search-input"
    />
    {#if query}
      <button
        type="button"
        class="clear-btn"
        aria-label="Clear search"
        title="Clear search"
        onclick={clearSearch}
      >
        <X size={15} strokeWidth={2} aria-hidden="true" />
      </button>
    {/if}
  </form>

  <div class="list-meta">
    <p class="count">
      {#if data.query || data.tag}
        {data.total}
        {data.total === 1 ? 'result' : 'results'}
        {#if data.query}for “{data.query}”{/if}
        {#if data.tag}in #{data.tag}{/if}
      {:else}
        {data.total}
        {data.total === 1 ? 'document' : 'documents'}
      {/if}
    </p>
    {#if data.tag}
      <span class="filter-chip">
        <span>#{data.tag}</span>
        <a href={clearTagHref} class="filter-clear" aria-label="Clear tag filter" title="Clear tag">
          <X size={13} strokeWidth={2.2} aria-hidden="true" />
        </a>
      </span>
    {/if}
  </div>

  {#if data.artifacts.length === 0}
    {#if data.query || data.tag}
      <p class="empty">No artifacts matched your filter.</p>
    {:else}
      <p class="empty">No artifacts yet. Create one via the MCP server at <code>/mcp</code>.</p>
    {/if}
  {:else}
    <ul class="artifact-list">
      {#each data.artifacts as artifact (artifact.id)}
        <li class="artifact-item">
          <div class="artifact-title-row">
            {#if artifact.pinned}
              <span class="pin-badge" title="Pinned" aria-label="Pinned">
                <Pin size={14} strokeWidth={2} aria-hidden="true" />
              </span>
            {/if}
            <a href="/e/{encodeURIComponent(artifact.id)}" class="artifact-title-link">
              {artifact.title}
            </a>
            {#if artifact.kind === 'html'}
              <span class="kind-badge" title="Standalone HTML artifact">HTML</span>
            {/if}
          </div>
          {#if artifact.snippet}
            <p class="artifact-snippet">
              {#each parseSnippet(artifact.snippet) as part, idx (idx)}
                {#if part.highlight}
                  <mark>{part.text}</mark>
                {:else}
                  {part.text}
                {/if}
              {/each}
            </p>
          {/if}
          <div class="artifact-meta">
            <LocalTime iso={artifact.updated_at} dateOnly />
            {#if artifact.tags.length > 0}
              <span class="tags">
                {#each artifact.tags as tag (tag)}
                  <a
                    href="/?tag={encodeURIComponent(tag)}"
                    class={['tag', data.tag === tag && 'active']}
                  >
                    {tag}
                  </a>
                {/each}
              </span>
            {/if}
          </div>
        </li>
      {/each}
    </ul>

    {#if data.totalPages > 1}
      <nav class="pagination" aria-label="Pagination">
        {#if data.page > 1}
          <a href={pageHref(data.page - 1)} class="page-btn">
            <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>Previous</span>
          </a>
        {:else}
          <span class="page-btn disabled" aria-disabled="true">
            <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>Previous</span>
          </span>
        {/if}

        <span class="page-info">Page {data.page} of {data.totalPages}</span>

        {#if data.page < data.totalPages}
          <a href={pageHref(data.page + 1)} class="page-btn">
            <span>Next</span>
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        {:else}
          <span class="page-btn disabled" aria-disabled="true">
            <span>Next</span>
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </span>
        {/if}
      </nav>
    {/if}
  {/if}
</main>

<style>
  .page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.15rem 2rem;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--text);
    font-size: 0.975rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    text-decoration: none;
  }

  .header-nav {
    display: inline-flex;
    align-items: center;
    gap: 1.25rem;
  }

  .logout-form {
    display: inline-flex;
    margin: 0;
  }

  .nav-item {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    padding: 0.25rem 0;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.875rem;
    text-decoration: none;
    cursor: pointer;
    transition: color 120ms ease;
  }

  .nav-item:hover,
  .nav-item:focus-visible {
    color: var(--text);
  }

  .home {
    max-width: 860px;
    margin: 0 auto;
    padding: 1.25rem 1.5rem 4rem;
  }

  .list-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .count {
    margin: 0;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  @media (max-width: 640px) {
    .page-header {
      padding: 1rem 1.25rem;
    }

    .header-nav {
      gap: 0.85rem;
    }

    .nav-item span {
      display: none;
    }
  }

  .search-form {
    position: relative;
    display: flex;
    align-items: center;
    margin-bottom: 1.25rem;
  }

  .search-icon {
    position: absolute;
    left: 1rem;
    display: inline-flex;
    color: var(--text-muted);
    pointer-events: none;
  }

  .search-input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.6rem 2.6rem 0.6rem 2.65rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    font-size: 0.925rem;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .search-input::placeholder {
    color: var(--text-muted);
  }

  .search-input::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }

  .search-input:focus {
    outline: none;
    border-color: var(--border-quote);
    background: var(--bg);
  }

  .clear-btn {
    position: absolute;
    right: 0.55rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: 9999px;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  .clear-btn:hover,
  .clear-btn:focus-visible {
    color: var(--text);
    background: var(--surface);
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.45rem 0.2rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface);
    color: var(--text);
    font-size: 0.8rem;
    font-weight: 500;
  }

  .filter-clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 9999px;
    color: var(--text-muted);
    text-decoration: none;
  }

  .filter-clear:hover,
  .filter-clear:focus-visible {
    color: var(--text);
    background: var(--border);
  }

  .empty {
    color: var(--text-muted);
    font-size: 0.95rem;
  }

  .empty code {
    background: var(--code-bg);
    padding: 0.15em 0.35em;
    border-radius: 0.25rem;
    font-size: 0.9em;
  }

  .artifact-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.25rem;
  }

  .artifact-item {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.85rem 0;
  }

  .artifact-title-row {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .pin-badge {
    display: inline-flex;
    align-items: center;
    color: var(--link);
    flex-shrink: 0;
  }

  .kind-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.1rem 0.42rem;
    border: 1px solid var(--border);
    border-radius: 0.35rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    flex-shrink: 0;
  }

  .pin-badge :global(svg) {
    fill: currentColor;
  }

  .artifact-title-link {
    font-size: 1.05rem;
    font-weight: 500;
    line-height: 1.35;
    color: var(--text);
    text-decoration: none;
    transition: color 120ms ease;
  }

  .artifact-item:hover .artifact-title-link,
  .artifact-title-link:focus-visible {
    color: var(--link);
  }

  .artifact-title-link::after {
    content: '';
    position: absolute;
    inset: 0;
  }

  .artifact-snippet {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--text-muted);
  }

  .artifact-snippet mark {
    padding: 0 0.2em;
    border-radius: 0.2rem;
    background: var(--code-bg);
    color: var(--text);
    font-weight: 500;
  }

  .artifact-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
    font-size: 0.825rem;
    color: var(--text-muted);
  }

  .tags {
    position: relative;
    z-index: 1;
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .tag {
    padding: 0.1rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--tag-text);
    font-size: 0.725rem;
    font-weight: 500;
    text-decoration: none;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  .tag:hover,
  .tag:focus-visible,
  .tag.active {
    background: var(--border);
    color: var(--text);
  }

  .pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-top: 1.75rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--border);
  }

  .page-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.42rem 0.85rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text);
    font-size: 0.825rem;
    font-weight: 500;
    text-decoration: none;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .page-btn:not(.disabled):hover,
  .page-btn:not(.disabled):focus-visible {
    border-color: var(--border-quote);
    background: var(--surface);
  }

  .page-btn.disabled {
    color: var(--text-muted);
    opacity: 0.45;
    pointer-events: none;
  }

  .page-info {
    font-size: 0.825rem;
    color: var(--text-muted);
  }
</style>
