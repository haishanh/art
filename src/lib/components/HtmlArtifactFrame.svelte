<script lang="ts">
  import { page } from '$app/state';
  import {
    AlertTriangle,
    Check,
    Code,
    Copy,
    ExternalLink,
    Eye,
    Maximize2,
    RotateCcw,
    X
  } from '@lucide/svelte';
  import { Dialog } from 'bits-ui';
  import type { Attachment } from 'svelte/attachments';
  import { observeThemeChanges, readThemeTokens } from '#lib/theme-tokens.ts';
  import {
    DARK_THEME_TOKENS,
    LIGHT_THEME_TOKENS,
    parseAppearance,
    parseDarkTheme,
    parseLightTheme
  } from '#lib/themes.ts';

  interface Props {
    source: string;
    title?: string;
    showSourceToggle?: boolean;
    openHref?: string;
  }

  let { source, title = 'HTML artifact', showSourceToggle = true, openHref }: Props = $props();

  const frameId = $props.id();

  let mode = $state<'preview' | 'source'>('preview');
  let expanded = $state(false);
  let copied = $state(false);
  let height = $state(420);
  let resetKey = $state(0);
  let runtimeError = $state<string | null>(null);

  const OFFLINE_CSP =
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;";

  function formatTokens(tokens: Record<string, string>): string {
    return Object.entries(tokens)
      .map(([k, v]) => `${k}: ${v};`)
      .join(' ');
  }

  function buildInitialThemeCss(useLiveDom = false): string {
    if (useLiveDom && typeof document !== 'undefined') {
      const { colorScheme, tokens } = readThemeTokens();
      return `:root { color-scheme: ${colorScheme}; ${formatTokens(tokens)} }`;
    }
    const appearance = parseAppearance(page.data.theme as string | undefined);
    const lightId = parseLightTheme(page.data.lightTheme as string | undefined);
    const darkId = parseDarkTheme(page.data.darkTheme as string | undefined);
    const lightCss = formatTokens(LIGHT_THEME_TOKENS[lightId]);
    const darkCss = formatTokens(DARK_THEME_TOKENS[darkId]);

    if (appearance === 'dark') {
      return `:root { color-scheme: dark; ${darkCss} }`;
    }
    if (appearance === 'light') {
      return `:root { color-scheme: light; ${lightCss} }`;
    }
    return `:root { color-scheme: light dark; ${lightCss} }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; ${darkCss} }
  }`;
  }

  function buildSrcdoc(rawHtml: string, id: string, useLiveDom = false): string {
    const themeCss = buildInitialThemeCss(useLiveDom);

    const closeScript = '</' + 'script>';
    const errorHeadScript = `<script>
(() => {
  const ID = ${JSON.stringify(id)};
  const postError = (msg) => {
    parent.postMessage({ type: 'art-html-error', id: ID, message: String(msg || 'Runtime error') }, '*');
  };
  window.addEventListener('error', (e) => {
    postError(e.message || (e.error && e.error.message) || 'Script error');
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    postError(reason instanceof Error ? reason.message : reason);
  });
})();
${closeScript}`;

    const headInjection = `<meta http-equiv="Content-Security-Policy" content="${OFFLINE_CSP}" />
<style data-art-theme>
  ${themeCss}
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    line-height: 1.5;
  }
</style>
${errorHeadScript}`;

    const bridgeScript = `<script>
(() => {
  const ID = ${JSON.stringify(id)};
  const postHeight = () => {
    const h = document.body ? Math.ceil(document.body.offsetHeight) : Math.ceil(document.documentElement.scrollHeight);
    if (h > 0) parent.postMessage({ type: 'art-html-resize', id: ID, height: h }, '*');
  };
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'art-theme') {
      const root = document.documentElement;
      if (e.data.colorScheme) root.style.colorScheme = e.data.colorScheme;
      if (e.data.tokens) {
        for (const [k, v] of Object.entries(e.data.tokens)) {
          root.style.setProperty(k, v);
        }
      }
      postHeight();
    }
  });
  if (typeof ResizeObserver !== 'undefined' && document.body) {
    new ResizeObserver(postHeight).observe(document.body);
  }
  window.addEventListener('load', postHeight);
  setTimeout(postHeight, 0);
})();
${closeScript}`;

    const trimmed = rawHtml.trim();
    if (/<html[\s>]/i.test(trimmed)) {
      let doc = trimmed;
      if (/<head[\s>]/i.test(doc)) {
        doc = doc.replace(/<head([^>]*)>/i, `<head$1>\n${headInjection}`);
      } else {
        doc = doc.replace(/<html([^>]*)>/i, `<html$1>\n<head>${headInjection}</head>`);
      }
      if (/<\/body>/i.test(doc)) {
        doc = doc.replace(/<\/body>/i, `${bridgeScript}\n</body>`);
      } else {
        doc += `\n${bridgeScript}`;
      }
      return doc;
    }

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${headInjection}
<style>body { padding: 1.25rem; }</style>
</head>
<body>
${trimmed}
${bridgeScript}
</body>
</html>`;
  }

  let inlineSrcdoc = $derived(buildSrcdoc(source, frameId, resetKey > 0));
  let expandedSrcdoc = $derived(expanded ? buildSrcdoc(source, `${frameId}-expanded`, true) : '');

  function attachSandbox(listenResize: boolean): Attachment<HTMLIFrameElement> {
    return (iframe) => {
      let receivedResize = false;

      const syncTheme = () => {
        if (!iframe.contentWindow) return;
        const { colorScheme, tokens } = readThemeTokens();
        iframe.contentWindow.postMessage({ type: 'art-theme', colorScheme, tokens }, '*');
      };

      const onMessage = (event: MessageEvent) => {
        if (event.source !== iframe.contentWindow) return;
        const data = event.data as {
          type?: string;
          id?: string;
          height?: number;
          message?: string;
        } | null;
        if (
          listenResize &&
          data?.type === 'art-html-resize' &&
          data.id === frameId &&
          typeof data.height === 'number'
        ) {
          receivedResize = true;
          height = Math.max(200, Math.min(2400, Math.ceil(data.height)));
        } else if (
          data?.type === 'art-html-error' &&
          (data.id === frameId || data.id === `${frameId}-expanded`) &&
          typeof data.message === 'string'
        ) {
          runtimeError = data.message;
        }
      };

      iframe.addEventListener('load', syncTheme);
      window.addEventListener('message', onMessage);
      const stopTheme = observeThemeChanges(syncTheme);
      syncTheme();

      // Catch the hydration race where the SSR srcdoc iframe finishes parsing
      // right before or right after the parent listener attaches.
      const timers = [50, 200, 500].map((ms) =>
        setTimeout(() => {
          if (!receivedResize) syncTheme();
        }, ms)
      );

      return () => {
        for (const t of timers) clearTimeout(t);
        iframe.removeEventListener('load', syncTheme);
        window.removeEventListener('message', onMessage);
        stopTheme();
      };
    };
  }

  function resetPreview() {
    runtimeError = null;
    resetKey += 1;
  }

  async function copySource() {
    try {
      await navigator.clipboard.writeText(source);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  }
</script>

<div class="html-artifact">
  <div class="html-toolbar">
    {#if showSourceToggle}
      <div class="html-mode-group" role="tablist" aria-label="HTML artifact view">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'preview'}
          class={['html-mode-btn', mode === 'preview' && 'active']}
          onclick={() => (mode = 'preview')}
        >
          <Eye size={14} strokeWidth={2} aria-hidden="true" />
          <span>Preview</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'source'}
          class={['html-mode-btn', mode === 'source' && 'active']}
          onclick={() => (mode = 'source')}
        >
          <Code size={14} strokeWidth={2} aria-hidden="true" />
          <span>Source</span>
        </button>
      </div>
    {:else}
      <span class="html-toolbar-label">Live preview</span>
    {/if}

    <div class="html-toolbar-actions">
      {#if showSourceToggle}
        <button
          type="button"
          class="html-action-btn"
          onclick={copySource}
          aria-label={copied ? 'Copied HTML' : 'Copy HTML source'}
          title={copied ? 'Copied HTML' : 'Copy HTML'}
        >
          {#if copied}
            <Check size={14} strokeWidth={2.2} aria-hidden="true" />
            <span class="html-action-label">Copied</span>
          {:else}
            <Copy size={14} strokeWidth={2} aria-hidden="true" />
            <span class="html-action-label">Copy HTML</span>
          {/if}
        </button>
      {/if}
      {#if mode === 'preview'}
        <button
          type="button"
          class="html-action-btn"
          onclick={resetPreview}
          aria-label="Reset preview"
          title="Reset preview"
        >
          <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
          <span class="html-action-label">Reset</span>
        </button>
        <button
          type="button"
          class="html-action-btn"
          onclick={() => (expanded = true)}
          aria-label="Expand preview"
          title="Expand preview"
        >
          <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
          <span class="html-action-label">Expand</span>
        </button>
        {#if openHref}
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            data-sveltekit-reload
            data-sveltekit-preload-data="off"
            class="html-action-btn"
            aria-label="Open in new tab"
            title="Open in new tab"
          >
            <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
            <span class="html-action-label">Open</span>
          </a>
        {/if}
      {/if}
    </div>
  </div>

  {#if runtimeError && mode === 'preview'}
    <div class="html-runtime-error" role="alert">
      <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
      <span class="html-runtime-error-msg">{runtimeError}</span>
      <button
        type="button"
        class="html-runtime-error-close"
        aria-label="Dismiss error"
        onclick={() => (runtimeError = null)}
      >
        <X size={13} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  {/if}

  {#if mode === 'preview'}
    <div class="html-stage">
      {#key resetKey}
        <iframe
          {@attach attachSandbox(true)}
          class="html-iframe"
          sandbox="allow-scripts"
          referrerpolicy="no-referrer"
          {title}
          srcdoc={inlineSrcdoc}
          style:height="{height}px"
        ></iframe>
      {/key}
    </div>
  {:else}
    <pre class="html-source"><code>{source}</code></pre>
  {/if}
</div>

<Dialog.Root
  open={expanded}
  onOpenChange={(nextOpen) => {
    expanded = nextOpen;
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="art-html-modal-backdrop" />
    <Dialog.Content class="art-html-modal-content" aria-label={title}>
      <div class="art-html-modal-bar">
        <Dialog.Title class="art-html-modal-title">{title}</Dialog.Title>
        <Dialog.Close class="art-html-modal-close" aria-label="Close expanded preview">
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </Dialog.Close>
      </div>
      {#if expanded}
        <iframe
          {@attach attachSandbox(false)}
          class="art-html-modal-iframe"
          sandbox="allow-scripts"
          referrerpolicy="no-referrer"
          {title}
          srcdoc={expandedSrcdoc}
        ></iframe>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  .html-artifact {
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--bg);
    overflow: hidden;
    font-family: 'IBM Plex Sans Variable', system-ui, sans-serif;
  }

  .html-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-subtle);
  }

  .html-mode-group {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.15rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--bg);
  }

  .html-mode-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.28rem 0.65rem;
    border: none;
    border-radius: 0.35rem;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  .html-mode-btn:hover {
    color: var(--text);
  }

  .html-mode-btn.active {
    background: var(--surface);
    color: var(--text);
  }

  .html-toolbar-label {
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text-muted);
  }

  .html-toolbar-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .html-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.65rem;
    border: 1px solid var(--border);
    border-radius: 0.45rem;
    background: var(--bg);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.78rem;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .html-action-btn:hover,
  .html-action-btn:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
    outline: none;
  }

  .html-stage {
    background: var(--bg);
  }

  .html-runtime-error {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.75rem;
    border-bottom: 1px solid color-mix(in srgb, #ef4444 35%, var(--border));
    background: color-mix(in srgb, #ef4444 10%, var(--bg));
    color: #ef4444;
    font-size: 0.78rem;
  }

  .html-runtime-error-msg {
    flex: 1;
    min-width: 0;
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .html-runtime-error-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.15rem;
    border: none;
    border-radius: 0.25rem;
    background: transparent;
    color: inherit;
    cursor: pointer;
    opacity: 0.8;
  }

  .html-runtime-error-close:hover {
    opacity: 1;
  }

  .html-iframe {
    display: block;
    width: 100%;
    border: 0;
    background: transparent;
  }

  .html-source {
    margin: 0;
    padding: 1rem 1.15rem;
    max-height: 70vh;
    overflow: auto;
    background: var(--pre-bg);
    color: var(--pre-text);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.82rem;
    line-height: 1.55;
    tab-size: 2;
  }

  :global(.art-html-modal-backdrop) {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(2px);
  }

  :global(.art-html-modal-content) {
    position: fixed;
    inset: 1.5rem;
    z-index: 101;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 0.85rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    overflow: hidden;
    outline: none;
  }

  .art-html-modal-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.65rem 1rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-subtle);
  }

  :global(.art-html-modal-title) {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text);
  }

  :global(.art-html-modal-close) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border: none;
    border-radius: 0.45rem;
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
  }

  :global(.art-html-modal-close:hover),
  :global(.art-html-modal-close:focus-visible) {
    color: var(--text);
    background: var(--surface);
    outline: none;
  }

  .art-html-modal-iframe {
    flex: 1;
    width: 100%;
    border: 0;
    background: var(--bg);
  }

  @media (max-width: 520px) {
    .html-action-label {
      display: none;
    }

    .html-action-btn {
      padding: 0.35rem 0.45rem;
    }

    :global(.art-html-modal-content) {
      inset: 0;
      border-radius: 0;
      border: none;
    }
  }
</style>
