<script module lang="ts">
  import type { ArticleFont } from '#lib/themes.ts';

  const loadedFonts: Partial<Record<ArticleFont, true>> = {};

  function loadArticleFontCss(font: ArticleFont) {
    if (loadedFonts[font]) return;
    loadedFonts[font] = true;
    if (font === 'ibm-plex-sans') {
      void import('@fontsource-variable/ibm-plex-sans/wght-italic.css');
    } else if (font === 'inter') {
      void import('@fontsource-variable/inter/index.css');
      void import('@fontsource-variable/inter/wght-italic.css');
    } else if (font === 'newsreader') {
      void import('@fontsource-variable/newsreader/index.css');
      void import('@fontsource-variable/newsreader/wght-italic.css');
    } else if (font === 'literata') {
      void import('@fontsource-variable/literata/index.css');
      void import('@fontsource-variable/literata/wght-italic.css');
    }
  }
</script>

<script lang="ts">
  import '@fontsource-variable/ibm-plex-sans/index.css';
  import '@fontsource-variable/jetbrains-mono/index.css';
  import '#lib/styles/theme.css';
  import { SlidersHorizontal } from '@lucide/svelte';
  import { Tooltip as BitsTooltip } from 'bits-ui';
  import { onMount, type Component } from 'svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
  import Tooltip from '#lib/components/Tooltip.svelte';
  import { ThemePreferences } from '#lib/theme.svelte.ts';
  import { parseTimeZone, TIMEZONE_COOKIE } from '#lib/timezone.ts';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();

  const prefs = new ThemePreferences(() => ({
    appearance: data.theme,
    lightTheme: data.lightTheme,
    darkTheme: data.darkTheme,
    articleWidth: data.articleWidth,
    articleFont: data.articleFont
  }));

  let SettingsDialogComponent = $state<Component<{
    prefs: ThemePreferences;
    initialOpen?: boolean;
  }> | null>(null);
  let loadingSettings = $state(false);

  let CommandPaletteComponent = $state<Component<{ initialOpen?: boolean }> | null>(null);
  let loadingPalette = $state(false);

  $effect(() => {
    loadArticleFontCss(prefs.articleFont);
  });

  async function openSettingsDialog() {
    if (SettingsDialogComponent || loadingSettings) return;
    loadingSettings = true;
    // Preload all font families so the font picker preview cards render accurately
    loadArticleFontCss('ibm-plex-sans');
    loadArticleFontCss('inter');
    loadArticleFontCss('newsreader');
    loadArticleFontCss('literata');
    try {
      const mod = await import('#lib/components/SettingsDialog.svelte');
      SettingsDialogComponent = mod.default;
    } finally {
      loadingSettings = false;
    }
  }

  async function handleGlobalKeydown(event: KeyboardEvent) {
    if (!data.authenticated || CommandPaletteComponent || loadingPalette) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      loadingPalette = true;
      try {
        const mod = await import('#lib/components/CommandPalette.svelte');
        CommandPaletteComponent = mod.default;
      } finally {
        loadingPalette = false;
      }
    }
  }

  onMount(() => {
    const browserTz = parseTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!browserTz) return;
    const cookiePrefix = `${TIMEZONE_COOKIE}=`;
    const currentCookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith(cookiePrefix))
      ?.slice(cookiePrefix.length);
    if (currentCookie !== encodeURIComponent(browserTz)) {
      const secure = location.protocol === 'https:' ? '; secure' : '';
      document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(browserTz)}; path=/; max-age=31536000; samesite=lax${secure}`;
    }
  });
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<svelte:head>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
  <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
  <link rel="apple-touch-icon" href="/icon-192.png" />
</svelte:head>

<BitsTooltip.Provider delayDuration={200}>
  <div class="floating-controls">
    {#if SettingsDialogComponent}
      <SettingsDialogComponent {prefs} initialOpen={true} />
    {:else}
      <Tooltip label="Preferences" side="right">
        {#snippet trigger({ props: tooltipProps })}
          <button
            {...tooltipProps}
            type="button"
            class="floating-btn"
            aria-label="Open preferences"
            onclick={openSettingsDialog}
          >
            <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        {/snippet}
      </Tooltip>
    {/if}
    <ThemeToggle {prefs} />
  </div>
  {#if data.authenticated && CommandPaletteComponent}
    <CommandPaletteComponent initialOpen={true} />
  {/if}
  {@render children()}
</BitsTooltip.Provider>

<style>
  .floating-controls {
    position: fixed;
    bottom: 1rem;
    left: 1rem;
    z-index: 50;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .floating-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 1.9rem;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text-muted);
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .floating-btn:hover,
  .floating-btn:focus-visible {
    color: var(--text);
    border-color: var(--text-muted);
    background: var(--surface-subtle);
  }

  @media (max-width: 980px) {
    .floating-controls {
      left: auto;
      right: 0.85rem;
      bottom: 0.85rem;
    }
  }
</style>
