<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  let confirmingDelete = $state(false);

  let viewHref = $derived(`/e/${encodeURIComponent(data.artifact.id)}`);
  let initialTags = $derived(data.artifact.tags.join(', '));
</script>

<svelte:head>
  <title>Edit {data.artifact.title} · Artifacts</title>
</svelte:head>

<main class="editor-page">
  <header class="editor-header">
    <a href={viewHref} class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Back to artifact</span>
    </a>
    <h1>Edit Artifact</h1>
    <p class="slug-meta">ID: <code>{data.artifact.id}</code></p>
  </header>

  <form method="POST" action="?/save" class="editor-form">
    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    <div class="field">
      <label for="title">Title</label>
      <input
        id="title"
        name="title"
        type="text"
        required
        value={form && 'title' in form ? form.title : data.artifact.title}
      />
    </div>

    <div class="field">
      <label for="tags">Tags <span class="optional">(comma-separated)</span></label>
      <input
        id="tags"
        name="tags"
        type="text"
        value={form && 'tags' in form ? form.tags : initialTags}
        placeholder="notes, guide"
      />
    </div>

    <div class="field">
      <label for="content">Markdown</label>
      <textarea id="content" name="content" rows="20"
        >{form && 'content' in form ? form.content : data.artifact.content}</textarea
      >
    </div>

    <div class="actions">
      <button type="submit" class="primary-btn">Save changes</button>
      <a href={viewHref} class="secondary-btn">Cancel</a>
    </div>
  </form>

  <section class="danger-zone">
    <h2>Delete artifact</h2>
    <p class="danger-desc">This permanently removes the markdown document from D1.</p>

    {#if confirmingDelete}
      <form method="POST" action="?/delete" class="delete-form">
        <label class="checkbox-label">
          <input type="checkbox" name="delete_images" />
          <span>Also delete images linked to this artifact from R2</span>
        </label>
        <div class="actions">
          <button type="submit" class="danger-btn-solid">Confirm delete</button>
          <button type="button" class="secondary-btn" onclick={() => (confirmingDelete = false)}>
            Cancel
          </button>
        </div>
      </form>
    {:else}
      <button type="button" class="danger-btn" onclick={() => (confirmingDelete = true)}>
        Delete artifact…
      </button>
    {/if}
  </section>
</main>

<style>
  .editor-page {
    max-width: 860px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
  }

  .editor-header {
    margin-bottom: 1.75rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--border);
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-bottom: 0.85rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    transition: color 120ms ease;
  }

  .back-link:hover,
  .back-link:focus-visible {
    color: var(--text);
  }

  h1 {
    margin: 0;
    font-size: 1.85rem;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .slug-meta {
    margin: 0.45rem 0 0;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .slug-meta code {
    padding: 0.1rem 0.35rem;
    border-radius: 0.25rem;
    background: var(--code-bg);
    font-size: 0.85em;
  }

  .editor-form {
    display: grid;
    gap: 1.25rem;
  }

  .field {
    display: grid;
    gap: 0.4rem;
  }

  .field label {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--text);
  }

  .optional {
    font-weight: 400;
    color: var(--text-muted);
  }

  .field input,
  .field textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text);
    font: inherit;
    font-size: 0.925rem;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .field textarea {
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.875rem;
    line-height: 1.6;
    resize: vertical;
  }

  .field input:focus,
  .field textarea:focus {
    outline: none;
    border-color: var(--border-quote);
    background: var(--bg);
  }

  .error {
    margin: 0;
    padding: 0.65rem 0.85rem;
    border: 1px solid rgba(239, 68, 68, 0.35);
    border-radius: 0.5rem;
    background: rgba(239, 68, 68, 0.08);
    color: #ef4444;
    font-size: 0.875rem;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .primary-btn,
  .secondary-btn,
  .danger-btn,
  .danger-btn-solid {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.55rem 1.1rem;
    border-radius: 9999px;
    font: inherit;
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    transition:
      opacity 120ms ease,
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .primary-btn {
    border: 1px solid transparent;
    background: var(--text);
    color: var(--bg);
  }

  .primary-btn:hover {
    opacity: 0.9;
  }

  .secondary-btn {
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text-muted);
  }

  .secondary-btn:hover,
  .secondary-btn:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
  }

  .danger-zone {
    margin-top: 3rem;
    padding-top: 1.5rem;
    border-top: 1px solid var(--border);
  }

  .danger-zone h2 {
    margin: 0 0 0.35rem;
    font-size: 1.05rem;
    font-weight: 600;
  }

  .danger-desc {
    margin: 0 0 1rem;
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .delete-form {
    display: grid;
    gap: 1rem;
  }

  .checkbox-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    color: var(--text);
    cursor: pointer;
  }

  .danger-btn {
    border: 1px solid rgba(239, 68, 68, 0.4);
    background: var(--bg);
    color: #ef4444;
  }

  .danger-btn:hover,
  .danger-btn:focus-visible {
    background: rgba(239, 68, 68, 0.08);
    border-color: #ef4444;
  }

  .danger-btn-solid {
    border: 1px solid transparent;
    background: #ef4444;
    color: #ffffff;
  }

  .danger-btn-solid:hover {
    opacity: 0.9;
  }
</style>
