<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import type { PageProps } from './$types';

  let { form }: PageProps = $props();
</script>

<svelte:head>
  <title>New Artifact · Artifacts</title>
</svelte:head>

<main class="editor-page">
  <header class="editor-header">
    <a href="/" class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Artifacts</span>
    </a>
    <h1>New Artifact</h1>
  </header>

  <form method="POST" class="editor-form">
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
        value={form?.title ?? ''}
        placeholder="Untitled document"
      />
    </div>

    <div class="row">
      <div class="field">
        <label for="id">Slug <span class="optional">(optional)</span></label>
        <input
          id="id"
          name="id"
          type="text"
          value={form?.id ?? ''}
          placeholder="auto-generated-uuid"
        />
      </div>

      <div class="field">
        <label for="tags">Tags <span class="optional">(comma-separated)</span></label>
        <input
          id="tags"
          name="tags"
          type="text"
          value={form?.tags ?? ''}
          placeholder="notes, guide"
        />
      </div>
    </div>

    <div class="field">
      <label for="content">Markdown</label>
      <textarea
        id="content"
        name="content"
        rows="18"
        placeholder="# Heading&#10;&#10;Write markdown here…">{form?.content ?? ''}</textarea
      >
    </div>

    <div class="actions">
      <button type="submit" class="primary-btn">Create artifact</button>
      <a href="/" class="secondary-btn">Cancel</a>
    </div>
  </form>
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

  .editor-form {
    display: grid;
    gap: 1.25rem;
  }

  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  @media (max-width: 640px) {
    .row {
      grid-template-columns: 1fr;
    }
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
  .secondary-btn {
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
</style>
