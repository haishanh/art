<script lang="ts">
  import 'allo-font/allo.css';
  import '@fontsource-variable/jetbrains-mono/index.css';
  import '#lib/styles/theme.css';
  import { Tooltip } from 'bits-ui';
  import favicon from '#lib/assets/favicon.svg';
  import CommandPalette from '#lib/components/CommandPalette.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<Tooltip.Provider delayDuration={200}>
  <ThemeToggle initialTheme={data.theme} />
  {#if data.authenticated}
    <CommandPalette />
  {/if}
  {@render children()}
</Tooltip.Provider>
