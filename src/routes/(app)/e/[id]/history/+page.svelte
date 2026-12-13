<script lang="ts">
  import { ArrowLeft, RotateCcw } from '@lucide/svelte';
  import { Tabs } from 'bits-ui';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import MarkdownBody from '#lib/components/MarkdownBody.svelte';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  let view = $state('diff');

  function formatChars(n: number): string {
    if (n < 1000) return `${n} chars`;
    return `${(n / 1000).toFixed(1)}k chars`;
  }

  let titleChanged = $derived(
    data.selected !== null && data.selected.title !== data.artifact.title
  );
  let tagsChanged = $derived(
    data.selected !== null &&
      JSON.stringify(data.selected.tags) !== JSON.stringify(data.artifact.tags)
  );
</script>

<svelte:head>
  <title>History · {data.artifact.title}</title>
</svelte:head>

<main class="history-page">
  <header class="history-header">
    <a href="/e/{encodeURIComponent(data.artifact.id)}" class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Back to artifact</span>
    </a>
    <div class="title-row">
      <h1>Revision history</h1>
      <span class="rev-count">
        {data.revisions.length}
        {data.revisions.length === 1 ? 'snapshot' : 'snapshots'}
      </span>
    </div>
    <p class="artifact-subtitle">{data.artifact.title}</p>
  </header>

  {#if form?.error}
    <p class="error-banner" role="alert">{form.error}</p>
  {/if}

  {#if data.revisions.length === 0 || !data.selected}
    <section class="empty-state">
      <p>No previous revisions yet.</p>
      <p class="empty-hint">
        A snapshot is saved automatically whenever this artifact's title, tags, or content is
        edited.
      </p>
    </section>
  {:else}
    <div class="history-grid">
      <aside class="rev-sidebar" aria-label="Revisions">
        <ul class="rev-list">
          {#each data.revisions as rev (rev.id)}
            {@const isSelected = rev.id === data.selected.id}
            <li>
              <a
                href="/e/{encodeURIComponent(data.artifact.id)}/history?rev={rev.id}"
                class={['rev-item', isSelected && 'active']}
                aria-current={isSelected ? 'page' : undefined}
              >
                <span class="rev-time">
                  <LocalTime iso={rev.created_at} />
                </span>
                <span class="rev-title">{rev.title}</span>
                <span class="rev-meta">#{rev.id} · {formatChars(rev.content_length)}</span>
              </a>
            </li>
          {/each}
        </ul>
      </aside>

      <section class="rev-detail">
        <div class="detail-bar">
          <div class="detail-meta">
            <span class="detail-badge">Revision #{data.selected.id}</span>
            <span class="detail-time">
              <LocalTime iso={data.selected.created_at} />
            </span>
            {#if data.diff}
              <span class="diff-stats">
                <span class="stat-add">+{data.diff.added}</span>
                <span class="stat-del">-{data.diff.removed}</span>
              </span>
            {/if}
          </div>

          <form method="POST" action="?/restore" class="restore-form">
            <input type="hidden" name="revision_id" value={data.selected.id} />
            <button type="submit" class="restore-btn">
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>Restore this version</span>
            </button>
          </form>
        </div>

        {#if titleChanged || tagsChanged}
          <div class="meta-changes">
            {#if titleChanged}
              <div class="meta-change-row">
                <span class="meta-change-label">Title</span>
                <span class="meta-old">{data.selected.title}</span>
                <span class="meta-arrow">→</span>
                <span class="meta-new">{data.artifact.title}</span>
              </div>
            {/if}
            {#if tagsChanged}
              <div class="meta-change-row">
                <span class="meta-change-label">Tags</span>
                <span class="meta-old">
                  {data.selected.tags.length > 0 ? data.selected.tags.join(', ') : '(none)'}
                </span>
                <span class="meta-arrow">→</span>
                <span class="meta-new">
                  {data.artifact.tags.length > 0 ? data.artifact.tags.join(', ') : '(none)'}
                </span>
              </div>
            {/if}
          </div>
        {/if}

        <Tabs.Root bind:value={view} class="view-tabs">
          <Tabs.List class="view-tab-list">
            <Tabs.Trigger value="diff" class="view-tab">Diff vs. current</Tabs.Trigger>
            <Tabs.Trigger value="preview" class="view-tab">Preview</Tabs.Trigger>
            <Tabs.Trigger value="raw" class="view-tab">Raw</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="diff" class="view-panel">
            {#if !data.diff || data.diff.hunks.length === 0}
              <p class="no-diff">Markdown content is identical to the current version.</p>
            {:else}
              <div
                class="diff-box"
                role="region"
                aria-label="Line diff compared to current version"
              >
                <div class="diff-legend">
                  Showing changes from <strong>Revision #{data.selected.id}</strong> →
                  <strong>Current</strong>
                </div>
                {#each data.diff.hunks as hunk, hunkIdx (hunkIdx)}
                  {#if hunkIdx > 0}
                    <div class="diff-sep">···</div>
                  {/if}
                  <div class="diff-hunk">
                    {#each hunk.lines as line, lineIdx (lineIdx)}
                      <div class={['diff-line', `diff-${line.kind}`]}>
                        <span class="diff-num">{line.oldLine ?? ''}</span>
                        <span class="diff-num">{line.newLine ?? ''}</span>
                        <span class="diff-sign">
                          {line.kind === 'add' ? '+' : line.kind === 'remove' ? '-' : ' '}
                        </span>
                        <span class="diff-text">{line.text || ' '}</span>
                      </div>
                    {/each}
                  </div>
                {/each}
              </div>
            {/if}
          </Tabs.Content>

          <Tabs.Content value="preview" class="view-panel">
            {#if data.previewHtml !== null}
              <div class="preview-box">
                <MarkdownBody html={data.previewHtml} />
              </div>
            {/if}
          </Tabs.Content>

          <Tabs.Content value="raw" class="view-panel">
            <pre class="raw-box"><code>{data.selected.content}</code></pre>
          </Tabs.Content>
        </Tabs.Root>
      </section>
    </div>
  {/if}
</main>

<style>
  .history-page {
    max-width: 1120px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
    color: var(--text);
  }

  .history-header {
    margin-bottom: 1.75rem;
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    margin-bottom: 0.75rem;
  }

  .back-link:hover,
  .back-link:focus-visible {
    color: var(--text);
  }

  .title-row {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  h1 {
    margin: 0;
    font-size: 1.6rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .rev-count {
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .artifact-subtitle {
    margin: 0.3rem 0 0;
    font-size: 0.92rem;
    color: var(--text-muted);
  }

  .error-banner {
    margin: 0 0 1.25rem;
    padding: 0.7rem 0.9rem;
    border: 1px solid #ef4444;
    border-radius: 0.5rem;
    background: color-mix(in srgb, #ef4444 10%, var(--bg));
    color: #ef4444;
    font-size: 0.875rem;
  }

  .empty-state {
    padding: 2.5rem 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-subtle);
    text-align: center;
  }

  .empty-state p {
    margin: 0;
  }

  .empty-hint {
    margin-top: 0.5rem !important;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .history-grid {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 1.5rem;
    align-items: start;
  }

  .rev-sidebar {
    position: sticky;
    top: 1.5rem;
    max-height: calc(100vh - 3rem);
    overflow-y: auto;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--surface-subtle);
  }

  .rev-list {
    list-style: none;
    margin: 0;
    padding: 0.35rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .rev-item {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.55rem 0.65rem;
    border-radius: 0.45rem;
    text-decoration: none;
    color: var(--text);
    transition: background-color 120ms ease;
  }

  .rev-item:hover,
  .rev-item:focus-visible {
    background: var(--surface);
  }

  .rev-item.active {
    background: var(--bg);
    box-shadow: inset 0 0 0 1px var(--border);
  }

  .rev-time {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text);
  }

  .rev-title {
    font-size: 0.82rem;
    color: var(--text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .rev-meta {
    font-size: 0.73rem;
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  .rev-detail {
    min-width: 0;
  }

  .detail-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .detail-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
    font-size: 0.85rem;
  }

  .detail-badge {
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--text);
  }

  .detail-time {
    color: var(--text-muted);
  }

  .diff-stats {
    display: inline-flex;
    gap: 0.35rem;
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.78rem;
    font-weight: 600;
  }

  .stat-add {
    color: #16a34a;
  }

  .stat-del {
    color: #dc2626;
  }

  .restore-form {
    margin: 0;
  }

  .restore-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.85rem;
    border: 1px solid transparent;
    border-radius: 0.5rem;
    background: var(--text);
    color: var(--bg);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
  }

  .restore-btn:hover {
    opacity: 0.9;
  }

  .meta-changes {
    margin-bottom: 1rem;
    padding: 0.65rem 0.85rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.82rem;
  }

  .meta-change-row {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .meta-change-label {
    font-weight: 600;
    color: var(--text-muted);
  }

  .meta-old {
    color: #dc2626;
    text-decoration: line-through;
  }

  .meta-arrow {
    color: var(--text-muted);
  }

  .meta-new {
    color: #16a34a;
  }

  :global(.view-tab-list) {
    display: inline-flex;
    gap: 0.25rem;
    padding: 0.2rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    margin-bottom: 1rem;
  }

  :global(.view-tab) {
    padding: 0.35rem 0.75rem;
    border: 0;
    border-radius: 0.35rem;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
  }

  :global(.view-tab[data-state='active']) {
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  .no-diff {
    padding: 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-size: 0.875rem;
    margin: 0;
  }

  .diff-box {
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    overflow: hidden;
    background: var(--bg);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.8rem;
    line-height: 1.55;
  }

  .diff-legend {
    padding: 0.5rem 0.85rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-subtle);
    font-family: 'IBM Plex Sans Variable', system-ui, sans-serif;
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .diff-sep {
    padding: 0.2rem 0.85rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    border-top: 1px solid var(--border-subtle);
    border-bottom: 1px solid var(--border-subtle);
    font-size: 0.75rem;
  }

  .diff-hunk {
    overflow-x: auto;
  }

  .diff-line {
    display: grid;
    grid-template-columns: 3rem 3rem 1.25rem minmax(0, 1fr);
    padding: 0 0.75rem 0 0.35rem;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .diff-num {
    color: var(--text-muted);
    text-align: right;
    padding-right: 0.6rem;
    user-select: none;
    opacity: 0.65;
  }

  .diff-sign {
    user-select: none;
    font-weight: 600;
  }

  .diff-add {
    background: color-mix(in srgb, #22c55e 14%, var(--bg));
  }

  .diff-add .diff-sign {
    color: #16a34a;
  }

  .diff-remove {
    background: color-mix(in srgb, #ef4444 14%, var(--bg));
  }

  .diff-remove .diff-sign {
    color: #dc2626;
  }

  .preview-box {
    padding: 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
  }

  .raw-box {
    margin: 0;
    padding: 1rem 1.25rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--pre-bg);
    color: var(--pre-text);
    overflow-x: auto;
    font-size: 0.82rem;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
  }

  @media (max-width: 820px) {
    .history-grid {
      grid-template-columns: 1fr;
    }

    .rev-sidebar {
      position: static;
      max-height: 220px;
    }
  }
</style>
