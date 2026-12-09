<script lang="ts">
  import { goto } from '$app/navigation';
  import { FileText, Image, Plus, Search, Settings } from '@lucide/svelte';

  interface SearchArtifact {
    id: string;
    title: string;
    tags: string[];
  }

  interface PaletteItem {
    key: string;
    label: string;
    meta?: string;
    href: string;
    kind: 'artifact' | 'new' | 'images' | 'settings';
  }

  const QUICK_ACTIONS: PaletteItem[] = [
    { key: 'action:new', label: 'New artifact', meta: '/new', href: '/new', kind: 'new' },
    {
      key: 'action:images',
      label: 'Images gallery',
      meta: '/images',
      href: '/images',
      kind: 'images'
    },
    {
      key: 'action:settings',
      label: 'Settings',
      meta: '/settings',
      href: '/settings',
      kind: 'settings'
    }
  ];

  let open = $state(false);
  let query = $state('');
  let artifacts = $state<SearchArtifact[]>([]);
  let loading = $state(false);
  let activeIndex = $state(0);

  let controller: AbortController | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  let items = $derived<PaletteItem[]>([
    ...(query.trim() === '' ? QUICK_ACTIONS : []),
    ...artifacts.map((a) => ({
      key: `artifact:${a.id}`,
      label: a.title,
      meta: a.tags.length > 0 ? a.tags.map((t) => `#${t}`).join(' ') : a.id,
      href: `/e/${encodeURIComponent(a.id)}`,
      kind: 'artifact' as const
    }))
  ]);

  let clampedIndex = $derived(items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1));

  function focusOnMount(node: HTMLInputElement) {
    node.focus();
    node.select();
  }

  async function fetchResults(q: string) {
    controller?.abort();
    controller = new AbortController();
    loading = true;
    try {
      const url = q.trim() ? `/api/search?q=${encodeURIComponent(q.trim())}` : '/api/search';
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return;
      const body = (await res.json()) as { artifacts?: SearchArtifact[] };
      artifacts = body.artifacts ?? [];
      activeIndex = 0;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    } finally {
      loading = false;
    }
  }

  function scheduleSearch(q: string) {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void fetchResults(q);
    }, 150);
  }

  function openPalette() {
    open = true;
    query = '';
    activeIndex = 0;
    void fetchResults('');
  }

  function closePalette() {
    open = false;
    if (debounceTimer) clearTimeout(debounceTimer);
    controller?.abort();
  }

  function selectItem(item: PaletteItem) {
    closePalette();
    void goto(item.href);
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (open) {
        closePalette();
      } else {
        openPalette();
      }
      return;
    }

    if (!open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closePalette();
    }
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (items.length > 0) {
        activeIndex = (clampedIndex + 1) % items.length;
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length > 0) {
        activeIndex = (clampedIndex - 1 + items.length) % items.length;
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = items[clampedIndex];
      if (chosen) {
        selectItem(chosen);
      }
    }
  }

  function handleInput(event: Event) {
    const next = (event.currentTarget as HTMLInputElement).value;
    query = next;
    scheduleSearch(next);
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#if open}
  <div
    class="palette-backdrop"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget) closePalette();
    }}
  >
    <div class="palette" role="dialog" aria-modal="true" aria-label="Quick switcher">
      <div class="palette-input-row">
        <Search size={16} strokeWidth={2} class="palette-search-icon" aria-hidden="true" />
        <input
          {@attach focusOnMount}
          type="text"
          value={query}
          oninput={handleInput}
          onkeydown={handleInputKeydown}
          placeholder="Jump to artifact or action…"
          aria-label="Jump to artifact or action"
          autocomplete="off"
          spellcheck="false"
        />
        <kbd class="esc-kbd">Esc</kbd>
      </div>

      <div class="palette-results" role="listbox" aria-label="Results">
        {#if items.length === 0}
          <p class="palette-empty">
            {loading ? 'Searching…' : 'No matching artifacts.'}
          </p>
        {:else}
          {#each items as item, idx (item.key)}
            <button
              type="button"
              role="option"
              aria-selected={idx === clampedIndex}
              class="palette-item"
              class:active={idx === clampedIndex}
              onmouseenter={() => (activeIndex = idx)}
              onclick={() => selectItem(item)}
            >
              <span class="palette-item-left">
                {#if item.kind === 'new'}
                  <Plus size={15} strokeWidth={2} aria-hidden="true" />
                {:else if item.kind === 'images'}
                  <Image size={15} strokeWidth={2} aria-hidden="true" />
                {:else if item.kind === 'settings'}
                  <Settings size={15} strokeWidth={2} aria-hidden="true" />
                {:else}
                  <FileText size={15} strokeWidth={1.85} aria-hidden="true" />
                {/if}
                <span class="palette-item-label">{item.label}</span>
              </span>
              {#if item.meta}
                <span class="palette-item-meta">{item.meta}</span>
              {/if}
            </button>
          {/each}
        {/if}
      </div>

      <div class="palette-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
        <span><kbd>↵</kbd> open</span>
        <span><kbd>Esc</kbd> close</span>
      </div>
    </div>
  </div>
{/if}

<style>
  .palette-backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: min(14vh, 7rem) 1rem 2rem;
    background: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(2px);
  }

  .palette {
    width: 100%;
    max-width: 560px;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--bg);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
    overflow: hidden;
  }

  .palette-input-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.85rem 1rem;
    border-bottom: 1px solid var(--border);
  }

  :global(.palette-search-icon) {
    flex-shrink: 0;
    color: var(--text-muted);
  }

  .palette-input-row input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.95rem;
    outline: none;
  }

  .palette-input-row input::placeholder {
    color: var(--text-muted);
  }

  .esc-kbd,
  .palette-footer kbd {
    padding: 0.1rem 0.4rem;
    border: 1px solid var(--border);
    border-radius: 0.3rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.7rem;
  }

  .palette-results {
    max-height: 340px;
    overflow-y: auto;
    padding: 0.4rem;
  }

  .palette-empty {
    margin: 0;
    padding: 1.5rem 1rem;
    text-align: center;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .palette-item {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.55rem 0.75rem;
    border: 0;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.9rem;
    text-align: left;
    cursor: pointer;
  }

  .palette-item.active {
    background: var(--surface);
  }

  .palette-item-left {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    color: var(--text-muted);
  }

  .palette-item.active .palette-item-left {
    color: var(--text);
  }

  .palette-item-label {
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .palette-item-meta {
    flex-shrink: 0;
    max-width: 40%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .palette-footer {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.55rem 1rem;
    border-top: 1px solid var(--border);
    background: var(--surface-subtle);
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .palette-footer span {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
</style>
