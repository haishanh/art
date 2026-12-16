<script lang="ts">
  import { Check, Copy, Download, Maximize2, X } from '@lucide/svelte';
  import { Dialog, DropdownMenu } from 'bits-ui';
  import {
    extractTableData,
    tableToCsv,
    tableToMarkdown,
    tableToTsv
  } from '#lib/table-export.ts';

  interface Props {
    getTable: () => HTMLTableElement | null;
  }

  let { getTable }: Props = $props();
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let fullscreenOpen = $state(false);
  let fullscreenHtml = $state('');

  function serialize(format: 'markdown' | 'csv' | 'tsv'): string {
    const table = getTable();
    if (!table) return '';
    const data = extractTableData(table);
    if (format === 'csv') return tableToCsv(data);
    if (format === 'tsv') return tableToTsv(data);
    return tableToMarkdown(data);
  }

  async function copyAs(format: 'markdown' | 'csv' | 'tsv') {
    const text = serialize(format);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function downloadAs(format: 'csv' | 'markdown') {
    const text = serialize(format);
    if (!text) return;
    const mime =
      format === 'csv' ? 'text/csv;charset=utf-8' : 'text/markdown;charset=utf-8';
    const ext = format === 'csv' ? 'csv' : 'md';
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `table.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openFullscreen() {
    const table = getTable();
    if (!table) return;
    fullscreenHtml = table.outerHTML;
    fullscreenOpen = true;
  }
</script>

{#snippet actionMenus()}
  <DropdownMenu.Root>
    <DropdownMenu.Trigger
      class={['table-action-btn', copied && 'copied']}
      aria-label={copied ? 'Copied table' : 'Copy table'}
      title={copied ? 'Copied!' : 'Copy table'}
    >
      {#if copied}
        <Check size={14} strokeWidth={2.2} aria-hidden="true" />
      {:else}
        <Copy size={14} strokeWidth={1.9} aria-hidden="true" />
      {/if}
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content class="art-table-menu" sideOffset={4} align="end">
        <DropdownMenu.Item class="art-table-menu-item" onSelect={() => copyAs('markdown')}>
          Markdown
        </DropdownMenu.Item>
        <DropdownMenu.Item class="art-table-menu-item" onSelect={() => copyAs('csv')}>
          CSV
        </DropdownMenu.Item>
        <DropdownMenu.Item class="art-table-menu-item" onSelect={() => copyAs('tsv')}>
          TSV
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>

  <DropdownMenu.Root>
    <DropdownMenu.Trigger
      class="table-action-btn"
      aria-label="Download table"
      title="Download table"
    >
      <Download size={14} strokeWidth={1.9} aria-hidden="true" />
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content class="art-table-menu" sideOffset={4} align="end">
        <DropdownMenu.Item class="art-table-menu-item" onSelect={() => downloadAs('csv')}>
          CSV (.csv)
        </DropdownMenu.Item>
        <DropdownMenu.Item class="art-table-menu-item" onSelect={() => downloadAs('markdown')}>
          Markdown (.md)
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
{/snippet}

<div class="table-toolbar">
  {@render actionMenus()}
  <button
    type="button"
    class="table-action-btn"
    aria-label="View table fullscreen"
    title="View fullscreen"
    onclick={openFullscreen}
  >
    <Maximize2 size={14} strokeWidth={1.9} aria-hidden="true" />
  </button>
</div>

<Dialog.Root bind:open={fullscreenOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="art-table-backdrop" />
    <Dialog.Content class="art-table-dialog" aria-label="Fullscreen table">
      <div class="art-table-dialog-head">
        <span class="art-table-dialog-title">Table</span>
        <div class="art-table-dialog-actions">
          {@render actionMenus()}
          <Dialog.Close class="table-action-btn" aria-label="Close fullscreen table" title="Close">
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </Dialog.Close>
        </div>
      </div>
      <div class="art-table-dialog-body">
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        {@html fullscreenHtml}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  .table-toolbar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.15rem;
    padding: 0 0.15rem;
  }

  :global(.table-action-btn) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  :global(.table-action-btn:hover),
  :global(.table-action-btn:focus-visible) {
    color: var(--text);
    background: var(--surface);
    outline: none;
  }

  :global(.table-action-btn.copied) {
    color: var(--copy-success);
  }

  :global([data-bits-floating-content-wrapper]:has(.art-table-menu)) {
    z-index: 120 !important;
  }

  :global(.art-table-menu) {
    position: relative;
    z-index: 120;
    min-width: 8rem;
    padding: 0.25rem;
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
    outline: none;
  }

  :global(.art-table-menu-item) {
    display: flex;
    align-items: center;
    padding: 0.38rem 0.65rem;
    border-radius: 0.375rem;
    font-size: 0.8rem;
    color: var(--text);
    cursor: pointer;
    user-select: none;
    outline: none;
  }

  :global(.art-table-menu-item[data-highlighted]) {
    background: var(--surface);
  }

  :global(.art-table-backdrop) {
    position: fixed;
    inset: 0;
    z-index: 90;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(5px);
  }

  :global(.art-table-dialog) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 91;
    width: min(94vw, 1440px);
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-subtle);
    color: var(--text);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.5);
    outline: none;
    overflow: hidden;
  }

  :global(.art-table-dialog-head) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.65rem 0.9rem;
    border-bottom: 1px solid var(--border);
  }

  :global(.art-table-dialog-title) {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  :global(.art-table-dialog-actions) {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  :global(.art-table-dialog-body) {
    flex: 1;
    overflow: auto;
    padding: 0.75rem;
    background: var(--bg);
  }

  :global(.art-table-dialog-body table) {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.925rem;
  }

  :global(.art-table-dialog-body th),
  :global(.art-table-dialog-body td) {
    padding: 0.65rem 0.9rem;
    text-align: left;
    border-bottom: 1px solid var(--border-subtle);
  }

  :global(.art-table-dialog-body th) {
    background: var(--surface-subtle);
    font-weight: 600;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
  }

  :global(.art-table-dialog-body tbody tr:last-child td) {
    border-bottom: 0;
  }

  :global(.art-table-dialog-body code) {
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.9em;
    background: var(--code-bg);
    padding: 0.15em 0.35em;
    border-radius: 0.25rem;
  }

  @media print {
    .table-toolbar {
      display: none;
    }
  }
</style>
