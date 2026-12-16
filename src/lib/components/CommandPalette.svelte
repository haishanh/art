<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { FileText, Image, Pin, Plus, Search, Settings } from '@lucide/svelte';
  import { Command, Dialog } from 'bits-ui';

  interface SearchArtifact {
    id: string;
    title: string;
    kind?: 'markdown' | 'html';
    tags: string[];
    pinned?: boolean;
  }

  interface PaletteItem {
    key: string;
    label: string;
    meta?: string;
    href: string;
    pinned?: boolean;
    artifactKind?: 'markdown' | 'html';
    kind: 'artifact' | 'new' | 'images' | 'settings';
  }

  const QUICK_ACTIONS: PaletteItem[] = [
    { key: 'action:new', label: 'New artifact', meta: '/new', href: '/new', kind: 'new' },
    {
      key: 'action:images',
      label: 'Images gallery',
      meta: '/settings/images',
      href: '/settings/images',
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

  let { initialOpen = false }: { initialOpen?: boolean } = $props();

  let open = $state(false);
  let query = $state('');
  let artifacts = $state<SearchArtifact[]>([]);
  let loading = $state(false);

  onMount(() => {
    if (initialOpen) {
      handleOpenChange(true);
    }
  });

  let controller: AbortController | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  let artifactItems = $derived<PaletteItem[]>(
    artifacts.map((a) => ({
      key: `artifact:${a.id}`,
      label: a.title,
      meta: a.tags.length > 0 ? a.tags.map((t) => `#${t}`).join(' ') : a.id,
      href: `/e/${encodeURIComponent(a.id)}`,
      pinned: Boolean(a.pinned),
      artifactKind: a.kind,
      kind: 'artifact' as const
    }))
  );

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

  function handleOpenChange(nextOpen: boolean) {
    open = nextOpen;
    if (nextOpen) {
      query = '';
      void fetchResults('');
    } else {
      if (debounceTimer) clearTimeout(debounceTimer);
      controller?.abort();
    }
  }

  function selectItem(item: PaletteItem) {
    handleOpenChange(false);
    void goto(item.href);
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      handleOpenChange(!open);
    }
  }

  function handleInput(event: Event) {
    const next = (event.currentTarget as HTMLInputElement).value;
    query = next;
    scheduleSearch(next);
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<Dialog.Root {open} onOpenChange={handleOpenChange}>
  <Dialog.Portal>
    <Dialog.Overlay class="art-palette-backdrop" />
    <Dialog.Content class="art-palette-dialog" aria-label="Quick switcher">
      <Command.Root shouldFilter={false} loop class="art-palette-root">
        <div class="art-palette-input-row">
          <Search size={16} strokeWidth={2} class="art-palette-search-icon" aria-hidden="true" />
          <Command.Input
            value={query}
            oninput={handleInput}
            placeholder="Jump to artifact or action…"
            aria-label="Jump to artifact or action"
            class="art-palette-input"
          />
          <kbd class="art-palette-kbd">Esc</kbd>
        </div>

        <Command.List class="art-palette-results">
          <Command.Viewport>
            {#if query.trim() === ''}
              <Command.Group class="art-palette-group">
                <Command.GroupHeading class="art-palette-heading">Actions</Command.GroupHeading>
                <Command.GroupItems>
                  {#each QUICK_ACTIONS as item (item.key)}
                    <Command.Item
                      value={item.key}
                      onSelect={() => selectItem(item)}
                      class="art-palette-item"
                    >
                      <span class="art-palette-item-left">
                        {#if item.kind === 'new'}
                          <Plus size={15} strokeWidth={2} aria-hidden="true" />
                        {:else if item.kind === 'images'}
                          <Image size={15} strokeWidth={2} aria-hidden="true" />
                        {:else}
                          <Settings size={15} strokeWidth={2} aria-hidden="true" />
                        {/if}
                        <span class="art-palette-item-label">{item.label}</span>
                      </span>
                      {#if item.meta}
                        <span class="art-palette-item-meta">{item.meta}</span>
                      {/if}
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/if}

            {#if artifactItems.length > 0}
              <Command.Group class="art-palette-group">
                <Command.GroupHeading class="art-palette-heading">
                  {query.trim() === '' ? 'Recent artifacts' : 'Artifacts'}
                </Command.GroupHeading>
                <Command.GroupItems>
                  {#each artifactItems as item (item.key)}
                    <Command.Item
                      value={item.key}
                      onSelect={() => selectItem(item)}
                      class="art-palette-item"
                    >
                      <span class="art-palette-item-left">
                        {#if item.pinned}
                          <Pin
                            size={14}
                            strokeWidth={2}
                            class="art-palette-pin"
                            aria-hidden="true"
                          />
                        {:else}
                          <FileText size={15} strokeWidth={1.85} aria-hidden="true" />
                        {/if}
                        <span class="art-palette-item-label">{item.label}</span>
                        {#if item.artifactKind === 'html'}
                          <span class="art-palette-kind-badge">HTML</span>
                        {/if}
                      </span>
                      {#if item.meta}
                        <span class="art-palette-item-meta">{item.meta}</span>
                      {/if}
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {:else if query.trim() !== ''}
              <Command.Empty class="art-palette-empty">
                {loading ? 'Searching…' : 'No matching artifacts.'}
              </Command.Empty>
            {/if}
          </Command.Viewport>
        </Command.List>

        <div class="art-palette-footer">
          <span>
            <kbd class="art-palette-kbd">↑</kbd><kbd class="art-palette-kbd">↓</kbd> navigate
          </span>
          <span><kbd class="art-palette-kbd">↵</kbd> open</span>
          <span><kbd class="art-palette-kbd">Esc</kbd> close</span>
        </div>
      </Command.Root>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  :global(.art-palette-backdrop) {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(4px);
  }

  :global(.art-palette-dialog) {
    position: fixed;
    top: min(14vh, 7rem);
    left: 50%;
    transform: translateX(-50%);
    z-index: 101;
    width: min(580px, calc(100vw - 2rem));
    box-sizing: border-box;
    border: 1px solid var(--border);
    border-radius: 0.85rem;
    background: var(--bg);
    color: var(--text);
    box-shadow:
      0 24px 64px rgba(0, 0, 0, 0.42),
      0 0 0 1px color-mix(in srgb, var(--text) 6%, transparent);
    overflow: hidden;
    outline: none;
  }

  :global(.art-palette-root) {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .art-palette-input-row {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.85rem 1rem;
    border-bottom: 1px solid var(--border);
  }

  :global(.art-palette-search-icon) {
    flex-shrink: 0;
    color: var(--text-muted);
  }

  :global(.art-palette-input) {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 0.925rem;
    outline: none;
  }

  :global(.art-palette-input::placeholder) {
    color: var(--text-muted);
  }

  .art-palette-kbd {
    padding: 0.12rem 0.4rem;
    border: 1px solid var(--border);
    border-radius: 0.3rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.68rem;
    line-height: 1.2;
  }

  :global(.art-palette-results) {
    max-height: min(360px, 55vh);
    overflow-x: hidden;
    overflow-y: auto;
    padding: 0.45rem 0.5rem;
    box-sizing: border-box;
    scrollbar-width: thin;
    scrollbar-color: var(--border) transparent;
  }

  :global(.art-palette-group + .art-palette-group) {
    margin-top: 0.35rem;
    padding-top: 0.35rem;
    border-top: 1px solid var(--border-subtle);
  }

  :global(.art-palette-heading) {
    padding: 0.35rem 0.65rem 0.25rem;
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  :global(.art-palette-empty) {
    padding: 1.75rem 1rem;
    text-align: center;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  :global(.art-palette-item) {
    width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem 0.65rem;
    border-radius: 0.45rem;
    color: var(--text);
    font-size: 0.875rem;
    line-height: 1.35;
    cursor: pointer;
    user-select: none;
    outline: none;
    transition: background-color 80ms ease;
  }

  :global(.art-palette-item[data-selected]) {
    background: var(--surface);
  }

  .art-palette-item-left {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    flex: 1;
    color: var(--text-muted);
  }

  .art-palette-item-left :global(svg) {
    flex-shrink: 0;
  }

  .art-palette-item-left :global(.art-palette-pin) {
    color: var(--link);
    fill: currentColor;
  }

  .art-palette-kind-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.08rem 0.36rem;
    border: 1px solid var(--border);
    border-radius: 0.3rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.65rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    flex-shrink: 0;
  }

  :global(.art-palette-item[data-selected]) .art-palette-item-left {
    color: var(--text);
  }

  .art-palette-item-label {
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .art-palette-item-meta {
    flex-shrink: 0;
    max-width: 36%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.72rem;
    color: var(--text-muted);
    opacity: 0.85;
  }

  .art-palette-footer {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem 1rem;
    border-top: 1px solid var(--border);
    background: var(--surface-subtle);
    font-size: 0.72rem;
    color: var(--text-muted);
  }

  .art-palette-footer span {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
</style>
