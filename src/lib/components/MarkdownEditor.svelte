<script lang="ts">
  import { ImagePlus, LoaderCircle } from '@lucide/svelte';

  interface Props {
    id?: string;
    name?: string;
    rows?: number;
    placeholder?: string;
    artifactId?: string;
    value?: string;
  }

  let {
    id = 'content',
    name = 'content',
    rows = 18,
    placeholder = '',
    artifactId,
    value = $bindable('')
  }: Props = $props();

  let textareaEl: HTMLTextAreaElement | undefined;
  let dragDepth = $state(0);
  let uploadingCount = $state(0);
  let uploadError = $state<string | null>(null);
  let uploadSeq = 0;

  let isDragging = $derived(dragDepth > 0);

  function captureTextarea(node: HTMLTextAreaElement) {
    textareaEl = node;
    return () => {
      textareaEl = undefined;
    };
  }

  function extractImageFiles(list: FileList | null | undefined): File[] {
    if (!list) return [];
    return Array.from(list).filter((f) => f.type.startsWith('image/'));
  }

  function hasFiles(dt: DataTransfer | null): boolean {
    if (!dt) return false;
    return Array.from(dt.types).includes('Files');
  }

  function insertAtCursor(snippet: string) {
    const el = textareaEl;
    if (!el) {
      value = value ? `${value}\n${snippet}` : snippet;
      return;
    }

    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const before = value.slice(0, start);
    const after = value.slice(end);
    value = `${before}${snippet}${after}`;

    const nextPos = start + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  }

  function replacePlaceholder(token: string, replacement: string) {
    const idx = value.indexOf(token);
    if (idx === -1) return;
    value = `${value.slice(0, idx)}${replacement}${value.slice(idx + token.length)}`;
  }

  async function uploadFiles(files: File[]) {
    if (files.length === 0) return;
    uploadError = null;

    const entries = files.map((file) => {
      uploadSeq += 1;
      const safeName = (file.name || 'image.png').replace(/[\r\n[\]]+/g, ' ').trim();
      const token = `![Uploading ${safeName} #${uploadSeq}…]()`;
      return { file, token };
    });

    insertAtCursor(entries.map((e) => e.token).join('\n'));
    uploadingCount += entries.length;

    const errors: string[] = [];

    await Promise.all(
      entries.map(async ({ file, token }) => {
        try {
          const formData = new FormData();
          formData.set('file', file, file.name || 'pasted-image.png');
          if (artifactId) {
            formData.set('artifact_id', artifactId);
          }

          const res = await fetch('/api/images', {
            method: 'POST',
            body: formData
          });

          const body = (await res.json().catch(() => null)) as {
            markdown?: string;
            error?: string;
          } | null;

          if (!res.ok || !body?.markdown) {
            throw new Error(body?.error || `Upload failed (${res.status})`);
          }

          replacePlaceholder(token, body.markdown);
        } catch (err) {
          replacePlaceholder(token, '');
          errors.push(err instanceof Error ? err.message : 'Failed to upload image.');
        } finally {
          uploadingCount -= 1;
        }
      })
    );

    if (errors.length > 0) {
      uploadError = errors[0];
    }
  }

  function handlePaste(event: ClipboardEvent) {
    const files = extractImageFiles(event.clipboardData?.files);
    if (files.length === 0) return;
    event.preventDefault();
    void uploadFiles(files);
  }

  function handleDragEnter(event: DragEvent) {
    if (!hasFiles(event.dataTransfer)) return;
    event.preventDefault();
    dragDepth += 1;
  }

  function handleDragOver(event: DragEvent) {
    if (!hasFiles(event.dataTransfer)) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  function handleDragLeave(event: DragEvent) {
    if (!hasFiles(event.dataTransfer)) return;
    dragDepth = Math.max(0, dragDepth - 1);
  }

  function handleDrop(event: DragEvent) {
    dragDepth = 0;
    const files = extractImageFiles(event.dataTransfer?.files);
    if (files.length === 0) return;
    event.preventDefault();
    void uploadFiles(files);
  }
</script>

<div
  class="editor-wrap"
  class:dragging={isDragging}
  ondragenter={handleDragEnter}
  ondragover={handleDragOver}
  ondragleave={handleDragLeave}
  ondrop={handleDrop}
  role="group"
  aria-label="Markdown editor"
>
  <textarea
    {@attach captureTextarea}
    bind:value
    {id}
    {name}
    {rows}
    {placeholder}
    onpaste={handlePaste}></textarea>

  {#if isDragging}
    <div class="drop-overlay" aria-hidden="true">
      <ImagePlus size={20} strokeWidth={1.75} />
      <span>Drop image to upload</span>
    </div>
  {/if}
</div>

<div class="editor-footer">
  <span class="hint">
    <ImagePlus size={13} strokeWidth={1.75} aria-hidden="true" />
    <span>Paste or drop images to upload</span>
  </span>

  {#if uploadingCount > 0}
    <span class="status" role="status" aria-live="polite">
      <LoaderCircle size={13} strokeWidth={2} class="spin" aria-hidden="true" />
      <span>Uploading {uploadingCount === 1 ? 'image' : `${uploadingCount} images`}…</span>
    </span>
  {:else if uploadError}
    <span class="upload-error" role="alert">{uploadError}</span>
  {/if}
</div>

<style>
  .editor-wrap {
    position: relative;
    border-radius: 0.5rem;
  }

  textarea {
    display: block;
    width: 100%;
    box-sizing: border-box;
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-subtle);
    color: var(--text);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.875rem;
    line-height: 1.6;
    resize: vertical;
    transition:
      border-color 120ms ease,
      background-color 120ms ease,
      box-shadow 120ms ease;
  }

  textarea:focus {
    outline: none;
    border-color: var(--link);
    box-shadow: 0 0 0 2px var(--focus-ring);
    background: var(--bg);
  }

  .editor-wrap.dragging textarea {
    border-color: var(--link);
    background: var(--bg);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 25%, transparent);
  }

  .drop-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--bg) 82%, transparent);
    color: var(--link);
    font-size: 0.9rem;
    font-weight: 500;
    pointer-events: none;
  }

  .editor-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .hint,
  .status {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  .status {
    color: var(--text);
  }

  .upload-error {
    color: var(--danger);
  }

  :global(.editor-footer .spin) {
    animation: editor-spin 900ms linear infinite;
  }

  @keyframes editor-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
