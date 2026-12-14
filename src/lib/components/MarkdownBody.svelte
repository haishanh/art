<script lang="ts">
  import 'katex/dist/katex.min.css';
  import { Check, Copy, Minus, Plus, RotateCcw, X } from '@lucide/svelte';
  import { Dialog } from 'bits-ui';
  import { getAllContexts, mount, unmount } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import CopyCodeButton from './CopyCodeButton.svelte';
  import MermaidActions from './MermaidActions.svelte';
  import Tooltip from './Tooltip.svelte';

  type LightboxItem =
    | { kind: 'image'; src: string; alt: string }
    | { kind: 'svg'; html: string; alt: string; source: string };

  const MIN_SCALE = 0.5;
  const MAX_SCALE = 6;
  const ZOOM_STEP = 1.25;

  let { html }: { html: string } = $props();
  let lightbox = $state<LightboxItem | null>(null);
  let scale = $state(1);
  let tx = $state(0);
  let ty = $state(0);
  let dragging = $state(false);
  let dragStart = { x: 0, y: 0, tx: 0, ty: 0 };
  let copiedSource = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const context = getAllContexts();

  function clampScale(next: number): number {
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(next * 100) / 100));
  }

  function resetView() {
    scale = 1;
    tx = 0;
    ty = 0;
  }

  function openLightbox(item: LightboxItem) {
    resetView();
    copiedSource = false;
    lightbox = item;
  }

  function zoomBy(factor: number, originX?: number, originY?: number, targetEl?: HTMLElement) {
    const nextScale = clampScale(scale * factor);
    if (nextScale === scale) return;

    if (originX !== undefined && originY !== undefined && targetEl) {
      const rect = targetEl.getBoundingClientRect();
      const cx = originX - (rect.left + rect.width / 2);
      const cy = originY - (rect.top + rect.height / 2);
      const ratio = nextScale / scale;
      tx = cx - (cx - tx) * ratio;
      ty = cy - (cy - ty) * ratio;
    }

    scale = nextScale;
  }

  function handleWheel(event: WheelEvent) {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomBy(factor, event.clientX, event.clientY, event.currentTarget as HTMLElement);
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement | null)?.closest('button')) return;
    dragging = true;
    dragStart = { x: event.clientX, y: event.clientY, tx, ty };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragging) return;
    tx = dragStart.tx + (event.clientX - dragStart.x);
    ty = dragStart.ty + (event.clientY - dragStart.y);
  }

  function handlePointerUp(event: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture was already released
    }
  }

  function handleDoubleClick(event: MouseEvent) {
    if ((event.target as HTMLElement | null)?.closest('button')) return;
    if (scale === 1 && tx === 0 && ty === 0) {
      zoomBy(2, event.clientX, event.clientY, event.currentTarget as HTMLElement);
    } else {
      resetView();
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (!lightbox) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomBy(ZOOM_STEP);
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoomBy(1 / ZOOM_STEP);
    } else if (event.key === '0') {
      event.preventDefault();
      resetView();
    }
  }

  async function copyLightboxSource() {
    if (!lightbox || lightbox.kind !== 'svg' || !lightbox.source) return;
    try {
      await navigator.clipboard.writeText(lightbox.source);
      copiedSource = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedSource = false;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  let isTransformed = $derived(scale !== 1 || tx !== 0 || ty !== 0);
  let zoomPercent = $derived(`${Math.round(scale * 100)}%`);

  function enhanceContent(content: string): Attachment<HTMLElement> {
    void content;
    return (container) => {
      const cleanups: Array<() => void> = [];

      for (const pre of container.querySelectorAll('pre')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'code-block';
        pre.parentNode?.insertBefore(wrapper, pre);
        wrapper.appendChild(pre);

        const instance = mount(CopyCodeButton, {
          target: wrapper,
          context,
          props: {
            getCode: () => pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
          }
        });

        cleanups.push(() => {
          unmount(instance);
          if (wrapper.parentNode) {
            wrapper.parentNode.insertBefore(pre, wrapper);
            wrapper.remove();
          }
        });
      }

      const openTarget = (el: Element) => {
        if (el instanceof HTMLImageElement) {
          openLightbox({ kind: 'image', src: el.currentSrc || el.src, alt: el.alt || '' });
          return;
        }
        const svg = el.querySelector('svg');
        if (svg) {
          const source = el.getAttribute('data-mermaid-source') ?? '';
          openLightbox({ kind: 'svg', html: svg.outerHTML, alt: 'Mermaid diagram', source });
        }
      };

      for (const diagram of container.querySelectorAll('.mermaid-diagram')) {
        if (!(diagram instanceof HTMLElement)) continue;
        const source = diagram.getAttribute('data-mermaid-source') ?? '';
        const actionsInstance = mount(MermaidActions, {
          target: diagram,
          context,
          props: {
            source,
            onExpand: () => openTarget(diagram)
          }
        });
        cleanups.push(() => {
          unmount(actionsInstance);
        });
      }

      const zoomables = container.querySelectorAll('img:not(a img), .mermaid-diagram');
      for (const el of zoomables) {
        if (!(el instanceof HTMLElement)) continue;
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute(
          'aria-label',
          el instanceof HTMLImageElement && el.alt
            ? `Zoom image: ${el.alt}`
            : el.classList.contains('mermaid-diagram')
              ? 'Zoom diagram'
              : 'Zoom image'
        );

        const onClick = () => openTarget(el);
        const onKeydown = (event: KeyboardEvent) => {
          if (event.target !== el) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openTarget(el);
          }
        };

        el.addEventListener('click', onClick);
        el.addEventListener('keydown', onKeydown);
        cleanups.push(() => {
          el.removeEventListener('click', onClick);
          el.removeEventListener('keydown', onKeydown);
        });
      }

      return () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      };
    };
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="markdown-body" {@attach enhanceContent(html)}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html html}
</div>

<Dialog.Root
  open={lightbox !== null}
  onOpenChange={(nextOpen) => {
    if (!nextOpen) {
      lightbox = null;
      resetView();
    }
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="art-lightbox-backdrop" />
    <Dialog.Content
      class="art-lightbox-dialog"
      aria-label={lightbox?.alt || 'Expanded media preview'}
    >
      <div class="art-lightbox-top-actions">
        {#if lightbox?.kind === 'svg' && lightbox.source}
          <Tooltip label={copiedSource ? 'Copied!' : 'Copy Mermaid source'}>
            {#snippet trigger({ props })}
              <button
                {...props}
                type="button"
                class={['art-lightbox-icon-btn', copiedSource && 'copied']}
                aria-label={copiedSource ? 'Copied' : 'Copy Mermaid source'}
                onclick={copyLightboxSource}
              >
                {#if copiedSource}
                  <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                {:else}
                  <Copy size={16} strokeWidth={2} aria-hidden="true" />
                {/if}
              </button>
            {/snippet}
          </Tooltip>
        {/if}

        <Dialog.Close class="art-lightbox-icon-btn" aria-label="Close preview">
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </Dialog.Close>
      </div>

      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class={['art-lightbox-stage', dragging && 'dragging']}
        onwheel={handleWheel}
        onpointerdown={handlePointerDown}
        onpointermove={handlePointerMove}
        onpointerup={handlePointerUp}
        onpointercancel={handlePointerUp}
        ondblclick={handleDoubleClick}
      >
        <div
          class="art-lightbox-viewport"
          style="transform: translate3d({tx}px, {ty}px, 0) scale({scale});"
        >
          {#if lightbox?.kind === 'image'}
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              class="art-lightbox-img"
              draggable="false"
            />
          {:else if lightbox?.kind === 'svg'}
            <div class="art-lightbox-svg">
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html lightbox.html}
            </div>
          {/if}
        </div>
      </div>

      {#if lightbox?.kind === 'image' && lightbox.alt}
        <p class="art-lightbox-caption">{lightbox.alt}</p>
      {/if}

      <div class="art-lightbox-zoom-bar" role="toolbar" aria-label="Zoom controls">
        <button
          type="button"
          class="art-lightbox-zoom-btn"
          aria-label="Zoom out (-)"
          title="Zoom out (-)"
          disabled={scale <= MIN_SCALE}
          onclick={() => zoomBy(1 / ZOOM_STEP)}
        >
          <Minus size={15} strokeWidth={2} aria-hidden="true" />
        </button>

        <button
          type="button"
          class="art-lightbox-zoom-level"
          aria-label="Reset view (0)"
          title="Reset view (0)"
          disabled={!isTransformed}
          onclick={resetView}
        >
          {#if isTransformed}
            <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
          {/if}
          <span>{zoomPercent}</span>
        </button>

        <button
          type="button"
          class="art-lightbox-zoom-btn"
          aria-label="Zoom in (+)"
          title="Zoom in (+)"
          disabled={scale >= MAX_SCALE}
          onclick={() => zoomBy(ZOOM_STEP)}
        >
          <Plus size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  .markdown-body :global {
    > :first-child {
      margin-top: 0;
    }

    h1,
    h2,
    h3,
    h4 {
      margin-top: 1.8em;
      margin-bottom: 0.6em;
      line-height: 1.3;
      letter-spacing: -0.015em;
      scroll-margin-top: 2rem;
      overflow-wrap: anywhere;
    }

    h1 .heading-anchor,
    h2 .heading-anchor,
    h3 .heading-anchor,
    h4 .heading-anchor {
      margin-left: 0.4em;
      color: var(--text-muted);
      text-decoration: none;
      font-weight: 400;
      opacity: 0;
      transition:
        opacity 120ms ease,
        color 120ms ease;
    }

    h1:hover .heading-anchor,
    h2:hover .heading-anchor,
    h3:hover .heading-anchor,
    h4:hover .heading-anchor {
      opacity: 0.65;
    }

    .heading-anchor:hover,
    .heading-anchor:focus-visible {
      opacity: 1 !important;
      color: var(--link);
    }

    p,
    ul,
    ol,
    blockquote,
    pre,
    table {
      margin: 1em 0;
    }

    li + li {
      margin-top: 0.5em;
    }

    li > ul,
    li > ol {
      margin: 0.4em 0;
    }

    a {
      color: var(--link);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    img {
      max-width: 100%;
      height: auto;
      border-radius: 0.5rem;
      display: block;
      margin: 1.25rem 0;
    }

    img:not(a img),
    .mermaid-diagram {
      cursor: zoom-in;
    }

    code {
      font-family:
        'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em;
      background: var(--code-bg);
      padding: 0.15em 0.35em;
      border-radius: 0.25rem;
    }

    :not(pre) > code {
      overflow-wrap: anywhere;
    }

    .code-block {
      position: relative;
      margin: 1em 0;
    }

    .code-block pre {
      margin: 0;
      padding-right: 3.25rem;
    }

    pre {
      background: var(--pre-bg);
      color: var(--pre-text);
      border: 1px solid var(--pre-border);
      padding: 1rem 1.25rem;
      border-radius: 0.5rem;
      overflow-x: auto;
      line-height: 1.55;
    }

    pre code {
      background: transparent;
      padding: 0;
      font-size: 0.875rem;
      color: inherit;
    }

    pre.shiki,
    pre.shiki code {
      background: var(--pre-bg);
    }

    .katex-display {
      overflow-x: auto;
      overflow-y: hidden;
      padding: 0.35rem 0;
    }

    .mermaid-diagram {
      position: relative;
      margin: 1.5rem 0;
      padding: 1rem;
      border-radius: 0.5rem;
      border: 1px solid var(--border);
      background: var(--bg);
      overflow-x: auto;
      display: flex;
      justify-content: center;
    }

    .mermaid-diagram svg {
      max-width: 100%;
      height: auto;
    }

    blockquote {
      border-left: 3px solid var(--border-quote);
      margin-left: 0;
      padding: 0.15rem 1rem;
      color: var(--text-muted);
    }

    .callout {
      margin: 1.25rem 0;
      padding: 0.85rem 1rem;
      border: 1px solid var(--border);
      border-left: 4px solid var(--callout-accent);
      border-radius: 0.5rem;
      background: var(--callout-bg);
    }

    .callout-title {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      margin: 0 0 0.4rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--callout-accent);
      letter-spacing: 0.01em;
    }

    .callout-icon {
      display: inline-flex;
      flex-shrink: 0;
    }

    .callout > :last-child {
      margin-bottom: 0;
    }

    .callout-note {
      --callout-accent: var(--callout-note-accent);
      --callout-bg: var(--callout-note-bg);
    }

    .callout-tip {
      --callout-accent: var(--callout-tip-accent);
      --callout-bg: var(--callout-tip-bg);
    }

    .callout-important {
      --callout-accent: var(--callout-important-accent);
      --callout-bg: var(--callout-important-bg);
    }

    .callout-warning {
      --callout-accent: var(--callout-warning-accent);
      --callout-bg: var(--callout-warning-bg);
    }

    .callout-caution {
      --callout-accent: var(--callout-caution-accent);
      --callout-bg: var(--callout-caution-bg);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      display: block;
      overflow-x: auto;
    }

    th,
    td {
      border: 1px solid var(--border);
      padding: 0.5rem 0.75rem;
      text-align: left;
    }

    th {
      background: var(--surface-subtle);
      font-weight: 600;
    }

    hr {
      border: 0;
      border-top: 1px solid var(--border);
      margin: 2rem 0;
    }
  }

  :global(.art-lightbox-backdrop) {
    position: fixed;
    inset: 0;
    z-index: 90;
    background: rgba(0, 0, 0, 0.76);
    backdrop-filter: blur(6px);
  }

  :global(.art-lightbox-dialog) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 91;
    width: min(95vw, 1600px);
    height: 92vh;
    outline: none;
    display: flex;
    flex-direction: column;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    background: var(--bg);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
    overflow: hidden;
  }

  :global(.art-lightbox-top-actions) {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    z-index: 4;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  :global(.art-lightbox-icon-btn) {
    width: 2.15rem;
    height: 2.15rem;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(8px);
    color: var(--text);
    cursor: pointer;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  :global(.art-lightbox-icon-btn:hover),
  :global(.art-lightbox-icon-btn:focus-visible) {
    background: var(--surface);
  }

  :global(.art-lightbox-icon-btn.copied) {
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }

  :global(.art-lightbox-stage) {
    position: relative;
    flex: 1;
    width: 100%;
    height: 100%;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  :global(.art-lightbox-stage.dragging) {
    cursor: grabbing;
  }

  :global(.art-lightbox-viewport) {
    width: 100%;
    height: 100%;
    padding: 3rem 2.5rem 3.5rem;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    transform-origin: center center;
    will-change: transform;
  }

  :global(.art-lightbox-img) {
    max-width: 100%;
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
    border-radius: 0.5rem;
    pointer-events: none;
    user-select: none;
  }

  :global(.art-lightbox-svg) {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  :global(.art-lightbox-svg svg) {
    display: block;
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    max-height: 100% !important;
  }

  :global(.art-lightbox-caption) {
    margin: 0;
    padding: 0.55rem 1rem;
    border-top: 1px solid var(--border);
    font-size: 0.85rem;
    color: var(--text-muted);
    text-align: center;
    background: var(--surface-subtle);
  }

  :global(.art-lightbox-zoom-bar) {
    position: absolute;
    right: 0.85rem;
    bottom: 0.85rem;
    z-index: 4;
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    padding: 0.2rem;
    border-radius: 0.55rem;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 90%, transparent);
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  }

  :global(.art-lightbox-zoom-btn),
  :global(.art-lightbox-zoom-level) {
    height: 1.9rem;
    border: 0;
    border-radius: 0.4rem;
    background: transparent;
    color: var(--text);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition:
      background-color 120ms ease,
      color 120ms ease,
      opacity 120ms ease;
  }

  :global(.art-lightbox-zoom-btn) {
    width: 1.9rem;
    padding: 0;
  }

  :global(.art-lightbox-zoom-level) {
    min-width: 3.6rem;
    padding: 0 0.45rem;
    gap: 0.3rem;
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    font-weight: 500;
  }

  :global(.art-lightbox-zoom-btn:hover:not(:disabled)),
  :global(.art-lightbox-zoom-btn:focus-visible:not(:disabled)),
  :global(.art-lightbox-zoom-level:hover:not(:disabled)),
  :global(.art-lightbox-zoom-level:focus-visible:not(:disabled)) {
    background: var(--surface);
  }

  :global(.art-lightbox-zoom-btn:disabled),
  :global(.art-lightbox-zoom-level:disabled) {
    opacity: 0.45;
    cursor: default;
  }

  @media (max-width: 640px) {
    :global(.art-lightbox-dialog) {
      width: 96vw;
      height: 92vh;
    }

    :global(.art-lightbox-viewport) {
      padding: 3rem 1rem 3.5rem;
    }
  }
</style>
