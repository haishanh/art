<script lang="ts">
  import { Check, Copy } from '@lucide/svelte';
  import Tooltip from './Tooltip.svelte';

  interface Props {
    getCode: () => string;
  }

  let { getCode }: Props = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copyCode() {
    const text = getCode();
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      copied = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }
</script>

<Tooltip label={copied ? 'Copied!' : 'Copy code'}>
  {#snippet trigger({ props })}
    <button
      {...props}
      type="button"
      class={['copy-code-btn', copied && 'copied']}
      aria-label={copied ? 'Copied' : 'Copy code'}
      onclick={copyCode}
    >
      {#if copied}
        <Check size={15} strokeWidth={2.2} aria-hidden="true" />
      {:else}
        <Copy size={15} strokeWidth={2} aria-hidden="true" />
      {/if}
    </button>
  {/snippet}
</Tooltip>

<style>
  .copy-code-btn {
    position: absolute;
    top: 0.6rem;
    right: 0.6rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 9999px;
    background: transparent;
    color: var(--copy-text);
    cursor: pointer;
    opacity: 0.85;
    transition:
      opacity 120ms ease,
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .copy-code-btn:hover,
  .copy-code-btn:focus-visible {
    opacity: 1;
    color: var(--copy-text-hover);
    border-color: var(--copy-border-hover);
    background: var(--copy-bg-hover);
  }

  .copy-code-btn.copied {
    opacity: 1;
    color: var(--copy-success);
    border-color: var(--copy-success-border);
  }
</style>
