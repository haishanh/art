<script lang="ts">
  import { beforeNavigate } from '$app/navigation';
  import { ArrowLeft } from '@lucide/svelte';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import HtmlArtifactFrame from '#lib/components/HtmlArtifactFrame.svelte';
  import MarkdownEditor from '#lib/components/MarkdownEditor.svelte';
  import { untrack } from 'svelte';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();

  const initial = untrack(() => ({
    title:
      form && 'title' in form && typeof form.title === 'string' ? form.title : data.artifact.title,
    tags:
      form && 'tags' in form && typeof form.tags === 'string'
        ? form.tags
        : data.artifact.tags.join(', '),
    content:
      form && 'content' in form && typeof form.content === 'string'
        ? form.content
        : data.artifact.content
  }));

  let viewHref = $derived(`/e/${encodeURIComponent(data.artifact.id)}`);
  let isHtml = $derived(data.artifact.kind === 'html');
  let htmlTab = $state<'write' | 'preview'>('write');
  let title = $state(initial.title);
  let tags = $state(initial.tags);
  let content = $state(initial.content);
  let submitting = $state(false);

  let savedTags = $derived(data.artifact.tags.join(', '));
  let dirty = $derived(
    title !== data.artifact.title || tags !== savedTags || content !== data.artifact.content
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
  <title>Edit {data.artifact.title} · Artifacts</title>
</svelte:head>

<main class="editor-page">
  <header class="editor-header">
    <a href={viewHref} class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Back to artifact</span>
    </a>
    <h1>Edit Artifact</h1>
    <p class="slug-meta">
      ID: <code>{data.artifact.id}</code>
      {#if isHtml}
        <span class="kind-badge">HTML</span>
      {/if}
    </p>
  </header>

  <form method="POST" action="?/save" class="editor-form" onsubmit={() => (submitting = true)}>
    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    <div class="field">
      <label for="title">Title</label>
      <input id="title" name="title" type="text" required bind:value={title} />
    </div>

    <div class="field">
      <label for="tags">Tags <span class="optional">(comma-separated)</span></label>
      <input id="tags" name="tags" type="text" bind:value={tags} placeholder="notes, guide" />
    </div>

    <div class="field">
      {#if isHtml}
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
          <HtmlArtifactFrame source={content} {title} showSourceToggle={false} />
        {:else}
          <textarea
            id="content"
            name="content"
            rows={20}
            class="html-textarea"
            spellcheck="false"
            bind:value={content}></textarea>
        {/if}
      {:else}
        <label for="content">Markdown</label>
        <MarkdownEditor
          id="content"
          name="content"
          rows={20}
          artifactId={data.artifact.id}
          bind:value={content}
        />
      {/if}
    </div>

    <div class="actions">
      <button type="submit" class="primary-btn">Save changes</button>
      <a href={viewHref} class="secondary-btn">Cancel</a>
    </div>
  </form>

  <section class="danger-zone">
    <h2>Delete artifact</h2>
    <p class="danger-desc">This permanently removes the artifact from D1.</p>

    <ConfirmDialog
      title="Delete “{data.artifact.title}”?"
      description="This permanently removes the artifact from D1 and cannot be undone."
      confirmLabel="Delete artifact"
      formAction="?/delete"
      onSubmit={() => (submitting = true)}
    >
      {#snippet trigger({ props })}
        <button {...props} type="button" class="danger-btn">Delete artifact…</button>
      {/snippet}

      <div class="delete-options">
        <label class="checkbox-label">
          <input type="checkbox" name="delete_images" />
          <span>Also delete images linked to this artifact from R2</span>
        </label>
        {#if data.activeShareCount > 0}
          <label class="checkbox-label">
            <input type="checkbox" name="revoke_shares" checked />
            <span>
              Also revoke {data.activeShareCount}
              {data.activeShareCount === 1
                ? 'active public share link'
                : 'active public share links'}
            </span>
          </label>
        {/if}
      </div>
    </ConfirmDialog>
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

  .kind-badge {
    display: inline-flex;
    align-items: center;
    margin-left: 0.45rem;
    padding: 0.1rem 0.42rem;
    border: 1px solid var(--border);
    border-radius: 0.35rem;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    vertical-align: middle;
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
  .secondary-btn,
  .danger-btn {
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

  .delete-options {
    display: grid;
    gap: 0.55rem;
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
    border: 1px solid var(--danger-border);
    background: var(--bg);
    color: var(--danger);
  }

  .danger-btn:hover,
  .danger-btn:focus-visible {
    background: var(--danger-bg);
    border-color: var(--danger);
  }
</style>
