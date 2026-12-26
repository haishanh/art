<script lang="ts">
  import { beforeNavigate } from '$app/navigation';
  import { ArrowLeft } from '@lucide/svelte';
  import { RadioGroup } from 'bits-ui';
  import { untrack } from 'svelte';
  import { parseArtifactKind, type ArtifactKind } from '#lib/artifact-kind.ts';
  import HtmlArtifactFrame from '#lib/components/HtmlArtifactFrame.svelte';
  import MarkdownEditor from '#lib/components/MarkdownEditor.svelte';
  import type { PageProps } from './$types';

  let { form }: PageProps = $props();

  const initial = untrack(() => ({
    title: form?.title ?? '',
    id: form?.id ?? '',
    tags: form?.tags ?? '',
    kind: parseArtifactKind(
      form && 'kind' in form && typeof form.kind === 'string' ? form.kind : null
    ),
    content: form?.content ?? ''
  }));

  let title = $state(initial.title);
  let slug = $state(initial.id);
  let tags = $state(initial.tags);
  let content = $state(initial.content);
  let kind = $state<ArtifactKind>(initial.kind);
  let htmlTab = $state<'write' | 'preview'>('write');
  let submitting = $state(false);

  let dirty = $derived(
    title !== '' || slug !== '' || tags !== '' || content !== '' || kind !== 'markdown'
  );

  beforeNavigate(({ cancel, willUnload }) => {
    if (!dirty || submitting) return;
    if (willUnload) {
      cancel();
    } else if (!window.confirm('Discard unsaved changes?')) {
      cancel();
    }
  });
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

  <form method="POST" class="editor-form" onsubmit={() => (submitting = true)}>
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
        bind:value={title}
        placeholder="Untitled document"
      />
    </div>

    <div class="row">
      <div class="field">
        <label for="id">Slug <span class="optional">(optional)</span></label>
        <input id="id" name="id" type="text" bind:value={slug} placeholder="auto-generated-uuid" />
      </div>

      <div class="field">
        <label for="tags">Tags <span class="optional">(comma-separated)</span></label>
        <input id="tags" name="tags" type="text" bind:value={tags} placeholder="notes, guide" />
      </div>
    </div>

    <div class="field">
      <span class="field-label" id="format-label">Format</span>
      <input type="hidden" name="kind" value={kind} />
      <RadioGroup.Root
        value={kind}
        onValueChange={(v) => {
          kind = parseArtifactKind(v);
        }}
        orientation="horizontal"
        class="kind-picker"
        aria-labelledby="format-label"
      >
        <RadioGroup.Item value="markdown" class="kind-option">Markdown</RadioGroup.Item>
        <RadioGroup.Item value="html" class="kind-option">HTML</RadioGroup.Item>
      </RadioGroup.Root>
    </div>

    <div class="field">
      {#if kind === 'html'}
        <div class="code-field-head">
          <label for="content">HTML</label>
          <div class="code-tabs" role="tablist" aria-label="HTML editor mode">
            <button
              type="button"
              role="tab"
              aria-selected={htmlTab === 'write'}
              class={['code-tab', htmlTab === 'write' && 'active']}
              onclick={() => (htmlTab = 'write')}
            >
              Write
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={htmlTab === 'preview'}
              class={['code-tab', htmlTab === 'preview' && 'active']}
              onclick={() => (htmlTab = 'preview')}
            >
              Preview
            </button>
          </div>
        </div>
        {#if htmlTab === 'preview'}
          <input type="hidden" name="content" value={content} />
          <HtmlArtifactFrame
            source={content}
            title={title || 'HTML preview'}
            showSourceToggle={false}
          />
        {:else}
          <textarea
            id="content"
            name="content"
            rows={18}
            class="html-textarea"
            spellcheck="false"
            placeholder="<!doctype html>&#10;<html>&#10;  <body>&#10;    <h1>Hello</h1>&#10;  </body>&#10;</html>"
            bind:value={content}></textarea>
        {/if}
      {:else}
        <label for="content">Markdown</label>
        <MarkdownEditor
          id="content"
          name="content"
          rows={18}
          placeholder="# Heading&#10;&#10;Write markdown here…"
          bind:value={content}
        />
      {/if}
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
    padding-block: 0.35rem;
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

  .field label,
  .field-label {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--text);
  }

  :global(.kind-picker) {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    width: fit-content;
    padding: 0.2rem;
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    background: var(--surface-subtle);
  }

  :global(.kind-option) {
    padding: 0.32rem 0.75rem;
    border: none;
    border-radius: 0.38rem;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  :global(.kind-option:hover) {
    color: var(--text);
  }

  :global(.kind-option[data-state='checked']) {
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }

  .code-field-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .code-tabs {
    display: inline-flex;
    gap: 0.2rem;
    padding: 0.15rem;
    border: 1px solid var(--border);
    border-radius: 0.45rem;
    background: var(--surface-subtle);
  }

  .code-tab {
    padding: 0.2rem 0.6rem;
    border: none;
    border-radius: 0.32rem;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }

  .code-tab.active {
    background: var(--bg);
    color: var(--text);
  }

  .html-textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.75rem 0.85rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.85rem;
    line-height: 1.55;
    tab-size: 2;
    resize: vertical;
  }

  .html-textarea:focus {
    outline: none;
    border-color: var(--link);
    box-shadow: 0 0 0 2px var(--focus-ring);
    background: var(--bg);
  }

  .optional {
    font-weight: 400;
    color: var(--text-muted);
  }

  .field input {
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

  .field input:focus {
    outline: none;
    border-color: var(--link);
    box-shadow: 0 0 0 2px var(--focus-ring);
    background: var(--bg);
  }

  .error {
    margin: 0;
    padding: 0.65rem 0.85rem;
    border: 1px solid var(--danger-border);
    border-radius: 0.5rem;
    background: var(--danger-bg);
    color: var(--danger);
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
