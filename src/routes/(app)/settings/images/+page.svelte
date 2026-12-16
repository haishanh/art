<script lang="ts">
  import { Check, Copy, Trash } from '@lucide/svelte';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import Tooltip from '#lib/components/Tooltip.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  let copiedKey = $state<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function copyMarkdown(key: string, filename: string, path: string) {
    try {
      await navigator.clipboard.writeText(`![${filename}](${path})`);
      copiedKey = key;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copiedKey = null;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }
</script>

<svelte:head>
  <title>Images · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Images</h2>
    <p class="panel-desc">
      {data.images.length}
      {data.images.length === 1 ? 'image' : 'images'} stored in private R2
      {#if data.orphanCount > 0}
        · {data.orphanCount} orphaned
      {/if}
    </p>
  </div>

  {#if data.orphanCount > 0}
    <ConfirmDialog
      title="Clean up {data.orphanCount} orphan {data.orphanCount === 1 ? 'image' : 'images'}?"
      description="This permanently deletes all unreferenced images from the private R2 bucket and removes their metadata from D1."
      confirmLabel="Delete {data.orphanCount === 1 ? 'orphan' : 'orphans'}"
      formAction="?/cleanupOrphans"
      enhanced
    >
      {#snippet trigger({ props })}
        <button {...props} type="button" class="revoke-btn">
          Clean up {data.orphanCount}
          {data.orphanCount === 1 ? 'orphan' : 'orphans'}
        </button>
      {/snippet}
    </ConfirmDialog>
  {/if}
</div>

{#if data.images.length === 0}
  <p class="empty">
    No images uploaded yet. Upload images via the <code>upload_image</code> MCP tool.
  </p>
{:else}
  <ul class="grid">
    {#each data.images as img (img.key)}
      <li class="card">
        <a href={img.path} target="_blank" rel="noopener noreferrer" class="thumb-wrap">
          <img src={img.path} alt={img.filename} loading="lazy" />
        </a>

        <div class="card-body">
          <div class="card-title-row">
            <span class="filename" title={img.filename}>{img.filename}</span>
            {#if img.is_orphan}
              <span class="orphan-badge">Orphan</span>
            {/if}
          </div>

          <div class="card-meta">
            <span>{formatSize(img.size)}</span>
            {#if img.artifact_id}
              <span>·</span>
              <a href="/e/{encodeURIComponent(img.artifact_id)}" class="artifact-ref">
                {img.artifact_id}
              </a>
            {/if}
          </div>

          <div class="card-actions">
            <Tooltip label={copiedKey === img.key ? 'Copied!' : 'Copy markdown snippet'}>
              {#snippet trigger({ props })}
                <button
                  {...props}
                  type="button"
                  class={['action-btn', copiedKey === img.key && 'copied']}
                  onclick={() => copyMarkdown(img.key, img.filename, img.path)}
                >
                  {#if copiedKey === img.key}
                    <Check size={13} strokeWidth={2.2} class="ok-icon" aria-hidden="true" />
                    <span>Copied</span>
                  {:else}
                    <Copy size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Markdown</span>
                  {/if}
                </button>
              {/snippet}
            </Tooltip>

            <ConfirmDialog
              title="Delete image?"
              description={`Permanently delete "${img.filename}" from private R2? Any artifact embedding it will show a broken image.`}
              confirmLabel="Delete image"
              formAction="?/deleteImage"
              enhanced
            >
              {#snippet trigger({ props })}
                <button {...props} type="button" class="revoke-btn">
                  <Trash size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              {/snippet}
              <input type="hidden" name="key" value={img.key} />
            </ConfirmDialog>
          </div>
        </div>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .empty code {
    background: var(--code-bg);
    padding: 0.15em 0.35em;
    border-radius: 0.25rem;
    font-size: 0.9em;
  }

  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 0.9rem;
  }

  .card {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    overflow: hidden;
    background: var(--bg);
  }

  .thumb-wrap {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 10;
    background: var(--surface-subtle);
    border-bottom: 1px solid var(--border);
    overflow: hidden;
  }

  .thumb-wrap img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .card-body {
    display: grid;
    gap: 0.45rem;
    padding: 0.8rem;
  }

  .card-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-width: 0;
  }

  .filename {
    font-size: 0.85rem;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .orphan-badge {
    flex-shrink: 0;
    padding: 0.1rem 0.45rem;
    border-radius: 9999px;
    background: rgba(239, 68, 68, 0.12);
    color: #ef4444;
    font-size: 0.7rem;
    font-weight: 600;
  }

  .card-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.775rem;
    color: var(--text-muted);
  }

  .artifact-ref {
    color: var(--link);
    text-decoration: none;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .artifact-ref:hover {
    text-decoration: underline;
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.25rem;
  }

  .action-btn.copied {
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }
</style>
