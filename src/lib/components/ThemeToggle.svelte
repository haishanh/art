<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte';
  import type { ThemePreferences } from '#lib/theme.svelte.ts';
  import type { AppearanceMode } from '#lib/themes.ts';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    prefs: ThemePreferences;
  }

  let { prefs }: Props = $props();

  const labels: Record<AppearanceMode, string> = {
    system: 'Theme: System (click to switch to Light)',
    light: 'Theme: Light (click to switch to Dark)',
    dark: 'Theme: Dark (click to switch to System)'
  };
</script>

<Tooltip label={labels[prefs.appearance]} side="right">
  {#snippet trigger({ props })}
    <button
      {...props}
      type="button"
      class="theme-toggle"
      aria-label={labels[prefs.appearance]}
      onclick={() => prefs.cycleAppearance()}
    >
      {#if prefs.appearance === 'light'}
        <Sun size={14} strokeWidth={2} aria-hidden="true" />
      {:else if prefs.appearance === 'dark'}
        <Moon size={14} strokeWidth={2} aria-hidden="true" />
      {:else}
        <Monitor size={14} strokeWidth={2} aria-hidden="true" />
      {/if}
    </button>
  {/snippet}
</Tooltip>

<style>
  .theme-toggle {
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

  .theme-toggle:hover,
  .theme-toggle:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
    outline: none;
  }
</style>
