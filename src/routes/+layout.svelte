<script lang="ts">
  import '@fontsource-variable/ibm-plex-sans/index.css';
  import '@fontsource-variable/ibm-plex-sans/wght-italic.css';
  import '@fontsource-variable/jetbrains-mono/index.css';
  import '#lib/styles/theme.css';
  import { Tooltip } from 'bits-ui';
  import CommandPalette from '#lib/components/CommandPalette.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
  <link rel="icon" type="image/png" sizes="192x192" href="https://haishan.me/favicon-192.png" />
  <link rel="icon" type="image/png" sizes="512x512" href="https://haishan.me/favicon-512.png" />
  <link rel="apple-touch-icon" href="https://haishan.me/favicon-192.png" />
</svelte:head>

<Tooltip.Provider delayDuration={200}>
  <ThemeToggle initialTheme={data.theme} />
  {#if data.authenticated}
    <CommandPalette />
  {/if}
  {@render children()}
</Tooltip.Provider>
