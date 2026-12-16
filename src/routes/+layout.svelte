<script lang="ts">
  import '@fontsource-variable/ibm-plex-sans/index.css';
  import '@fontsource-variable/ibm-plex-sans/wght-italic.css';
  import '@fontsource-variable/inter/index.css';
  import '@fontsource-variable/inter/wght-italic.css';
  import '@fontsource-variable/newsreader/index.css';
  import '@fontsource-variable/newsreader/wght-italic.css';
  import '@fontsource-variable/literata/index.css';
  import '@fontsource-variable/literata/wght-italic.css';
  import '@fontsource-variable/jetbrains-mono/index.css';
  import '#lib/styles/theme.css';
  import { onMount } from 'svelte';
  import { Tooltip } from 'bits-ui';
  import CommandPalette from '#lib/components/CommandPalette.svelte';
  import SettingsDialog from '#lib/components/SettingsDialog.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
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

<svelte:head>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
  <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
  <link rel="apple-touch-icon" href="/icon-192.png" />
</svelte:head>

<Tooltip.Provider delayDuration={200}>
  <div class="floating-controls">
    <SettingsDialog {prefs} />
    <ThemeToggle {prefs} />
  </div>
  {#if data.authenticated}
    <CommandPalette />
  {/if}
  {@render children()}
</Tooltip.Provider>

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

  @media (max-width: 980px) {
    .floating-controls {
      left: auto;
      right: 0.85rem;
      bottom: 0.85rem;
    }
  }
</style>
