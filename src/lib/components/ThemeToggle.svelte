<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte';
  import Tooltip from './Tooltip.svelte';

  type ThemePreference = 'system' | 'light' | 'dark';

  interface Props {
    initialTheme?: ThemePreference;
  }

  let { initialTheme = 'system' }: Props = $props();
  let theme = $derived<ThemePreference>(initialTheme);

  const labels: Record<ThemePreference, string> = {
    system: 'Theme: System (click to switch to Light)',
    light: 'Theme: Light (click to switch to Dark)',
    dark: 'Theme: Dark (click to switch to System)'
  };

  function cycleTheme() {
    const next: ThemePreference =
      theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
    theme = next;

    if (next === 'system') {
      delete document.documentElement.dataset.theme;
      document.cookie = 'theme=; path=/; max-age=0; samesite=lax';
    } else {
      document.documentElement.dataset.theme = next;
      document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    }
  }
</script>

<Tooltip label={labels[theme]} side="right">
  {#snippet trigger({ props })}
    <button
      {...props}
      type="button"
      class="theme-toggle"
      aria-label={labels[theme]}
      onclick={cycleTheme}
    >
      {#if theme === 'light'}
        <Sun size={16} strokeWidth={2} aria-hidden="true" />
      {:else if theme === 'dark'}
        <Moon size={16} strokeWidth={2} aria-hidden="true" />
      {:else}
        <Monitor size={16} strokeWidth={2} aria-hidden="true" />
      {/if}
    </button>
  {/snippet}
</Tooltip>

<style>
  .theme-toggle {
    position: fixed;
    bottom: 1rem;
    left: 1rem;
    z-index: 50;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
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
  }
</style>
