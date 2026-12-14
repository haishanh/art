<script lang="ts">
  import { Check, Copy, Maximize2 } from '@lucide/svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    source?: string;
    onExpand: () => void;
  }

  let { source = '', onExpand }: Props = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copySource(event: MouseEvent) {
    event.stopPropagation();
    if (!source) return;

    try {
      await navigator.clipboard.writeText(source);
      copied = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function handleExpand(event: MouseEvent) {
    event.stopPropagation();
    onExpand();
  }
</script>

<div class="mermaid-actions">
  <Tooltip label="Expand diagram">
    {#snippet trigger({ props })}
      <button
        {...props}
        type="button"
        class="mermaid-action-btn"
        aria-label="Expand diagram"
        onclick={handleExpand}
      >
        <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
      </button>
    {/snippet}
  </Tooltip>

  {#if source}
    <Tooltip label={copied ? 'Copied!' : 'Copy Mermaid source'}>
      {#snippet trigger({ props })}
        <button
          {...props}
          type="button"
          class={['mermaid-action-btn', copied && 'copied']}
          aria-label={copied ? 'Copied' : 'Copy Mermaid source'}
          onclick={copySource}
        >
          {#if copied}
            <Check size={14} strokeWidth={2.2} aria-hidden="true" />
          {:else}
            <Copy size={14} strokeWidth={2} aria-hidden="true" />
          {/if}
        </button>
      {/snippet}
    </Tooltip>
  {/if}
</div>

<style>
  .mermaid-actions {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.2rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(6px);
    opacity: 0;
    transition: opacity 140ms ease;
  }

  :global(.mermaid-diagram:hover) .mermaid-actions,
  :global(.mermaid-diagram:focus-within) .mermaid-actions,
  .mermaid-actions:focus-within {
    opacity: 1;
  }

  @media (hover: none) {
    .mermaid-actions {
      opacity: 0.9;
    }
  }

  .mermaid-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 0.35rem;
    background: transparent;
    color: var(--copy-text);
    cursor: pointer;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .mermaid-action-btn:hover,
  .mermaid-action-btn:focus-visible {
    color: var(--copy-text-hover);
    border-color: var(--copy-border-hover);
    background: var(--copy-bg-hover);
  }

  .mermaid-action-btn.copied {
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }
</style>
