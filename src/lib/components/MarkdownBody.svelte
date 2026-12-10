<script lang="ts">
  import 'katex/dist/katex.min.css';
  import { X } from '@lucide/svelte';
  import { Dialog } from 'bits-ui';
  import { getAllContexts, mount, unmount } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import CopyCodeButton from './CopyCodeButton.svelte';

  type LightboxItem =
    | { kind: 'image'; src: string; alt: string }
    | { kind: 'svg'; html: string; alt: string };

  let { html }: { html: string } = $props();
  let lightbox = $state<LightboxItem | null>(null);
  const context = getAllContexts();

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
          lightbox = { kind: 'image', src: el.currentSrc || el.src, alt: el.alt || '' };
          return;
        }
        const svg = el.querySelector('svg');
        if (svg) {
          lightbox = { kind: 'svg', html: svg.outerHTML, alt: 'Mermaid diagram' };
        }
      };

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

<div class="markdown-body" {@attach enhanceContent(html)}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html html}
</div>

<Dialog.Root
  open={lightbox !== null}
  onOpenChange={(nextOpen) => {
    if (!nextOpen) lightbox = null;
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="art-lightbox-backdrop" />
    <Dialog.Content
      class="art-lightbox-dialog"
      aria-label={lightbox?.alt || 'Expanded media preview'}
    >
      <Dialog.Close class="art-lightbox-close" aria-label="Close preview">
        <X size={18} strokeWidth={2} aria-hidden="true" />
      </Dialog.Close>

      {#if lightbox?.kind === 'image'}
        <figure class="art-lightbox-figure">
          <img src={lightbox.src} alt={lightbox.alt} class="art-lightbox-img" />
          {#if lightbox.alt}
            <figcaption class="art-lightbox-caption">{lightbox.alt}</figcaption>
          {/if}
        </figure>
      {:else if lightbox?.kind === 'svg'}
        <div class="art-lightbox-svg">
          <!-- eslint-disable-next-line svelte/no-at-html-tags -->
          {@html lightbox.html}
        </div>
      {/if}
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
    }

    blockquote {
      margin-left: 0;
      padding: 0.2rem 1rem;
      border-left: 3px solid var(--border-quote);
      color: var(--text-blockquote);
    }

    blockquote > :first-child {
      margin-top: 0;
    }

    blockquote > :last-child {
      margin-bottom: 0;
    }

    .mermaid-diagram {
      margin: 1.5rem 0;
      padding: 1rem;
      border: 1px solid var(--border);
      border-radius: 0.625rem;
      background: var(--bg);
      overflow-x: auto;
      display: flex;
      justify-content: center;
    }

    .mermaid-diagram svg {
      max-width: 100%;
      height: auto;
    }

    .katex {
      font-size: 1.08em;
    }

    .katex-display {
      overflow-x: auto;
      overflow-y: hidden;
      padding: 0.4rem 0;
    }

    .katex-display .katex {
      font-size: 1.15em;
    }

    .callout {
      margin: 1.25rem 0;
      padding: 0.9rem 1.05rem;
      border: 1px solid color-mix(in srgb, var(--callout-accent, var(--link)) 25%, var(--border));
      border-radius: 0.625rem;
      background: color-mix(in srgb, var(--callout-accent, var(--link)) 9%, var(--bg));
    }

    .callout > :last-child {
      margin-bottom: 0;
    }

    .callout-title {
      margin: 0 0 0.4rem;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--callout-accent, var(--link));
    }

    .callout-note {
      --callout-accent: #3b82f6;
    }

    .callout-tip {
      --callout-accent: #22c55e;
    }

    .callout-important {
      --callout-accent: #a855f7;
    }

    .callout-warning {
      --callout-accent: #eab308;
    }

    .callout-caution {
      --callout-accent: #ef4444;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.925rem;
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
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(4px);
  }

  :global(.art-lightbox-dialog) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 91;
    max-width: 92vw;
    max-height: 90vh;
    outline: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  :global(.art-lightbox-close) {
    position: fixed;
    top: 1rem;
    right: 1rem;
    z-index: 92;
    width: 2.25rem;
    height: 2.25rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 9999px;
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  }

  :global(.art-lightbox-close:hover),
  :global(.art-lightbox-close:focus-visible) {
    background: var(--surface);
  }

  :global(.art-lightbox-figure) {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.65rem;
  }

  :global(.art-lightbox-img) {
    max-width: 90vw;
    max-height: 82vh;
    width: auto;
    height: auto;
    border-radius: 0.5rem;
    background: var(--bg);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  }

  :global(.art-lightbox-caption) {
    font-size: 0.85rem;
    color: #e4e4e7;
    text-align: center;
    max-width: 72ch;
  }

  :global(.art-lightbox-svg) {
    max-width: 90vw;
    max-height: 85vh;
    overflow: auto;
    padding: 1.5rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    background: var(--bg);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  }

  :global(.art-lightbox-svg svg) {
    display: block;
    width: auto;
    height: auto;
    min-width: min(760px, 80vw);
    max-width: 85vw;
    max-height: 78vh;
  }
</style>
