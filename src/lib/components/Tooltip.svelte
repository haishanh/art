<script lang="ts">
  import { Tooltip as BitsTooltip } from 'bits-ui';
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    side?: 'top' | 'bottom' | 'left' | 'right';
    sideOffset?: number;
    trigger: Snippet<[{ props: Record<string, unknown> }]>;
  }

  let { label, side = 'top', sideOffset = 6, trigger }: Props = $props();
</script>

<BitsTooltip.Root>
  <BitsTooltip.Trigger>
    {#snippet child({ props })}
      {@render trigger({ props })}
    {/snippet}
  </BitsTooltip.Trigger>
  <BitsTooltip.Portal>
    <BitsTooltip.Content {side} {sideOffset} class="art-tooltip">
      {label}
    </BitsTooltip.Content>
  </BitsTooltip.Portal>
</BitsTooltip.Root>

<style>
  :global(.art-tooltip) {
    z-index: 140;
    padding: 0.28rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 0.4rem;
    background: var(--bg);
    color: var(--text);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.2;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
    pointer-events: none;
  }
</style>
