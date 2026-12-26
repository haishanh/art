<script lang="ts">
  import { enhance } from '$app/forms';
  import { AlertDialog } from 'bits-ui';
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    formAction: string;
    enhanced?: boolean;
    open?: boolean;
    onSubmit?: () => void;
    trigger?: Snippet<[{ props: Record<string, unknown> }]>;
    children?: Snippet;
  }

  let {
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    formAction,
    enhanced = false,
    open = $bindable(false),
    onSubmit,
    trigger,
    children
  }: Props = $props();
</script>

{#snippet formBody()}
  {#if children}
    <div class="art-alert-body">
      {@render children()}
    </div>
  {/if}

  <div class="art-alert-actions">
    <AlertDialog.Cancel type="button" class="art-alert-cancel">
      {cancelLabel}
    </AlertDialog.Cancel>
    <button type="submit" class="art-alert-confirm">{confirmLabel}</button>
  </div>
{/snippet}

<AlertDialog.Root bind:open>
  {#if trigger}
    <AlertDialog.Trigger>
      {#snippet child({ props })}
        {@render trigger({ props })}
      {/snippet}
    </AlertDialog.Trigger>
  {/if}

  <AlertDialog.Portal>
    <AlertDialog.Overlay class="art-alert-overlay" />
    <AlertDialog.Content class="art-alert-content">
      <AlertDialog.Title class="art-alert-title">{title}</AlertDialog.Title>
      <AlertDialog.Description class="art-alert-desc">{description}</AlertDialog.Description>

      {#if enhanced}
        <form
          method="POST"
          action={formAction}
          class="art-alert-form"
          onsubmit={() => onSubmit?.()}
          {@attach enhance(() => {
            return async ({ update }) => {
              open = false;
              await update();
            };
          })}
        >
          {@render formBody()}
        </form>
      {:else}
        <form
          method="POST"
          action={formAction}
          class="art-alert-form"
          onsubmit={() => onSubmit?.()}
        >
          {@render formBody()}
        </form>
      {/if}
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>

<style>
  :global(.art-alert-overlay) {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.48);
    backdrop-filter: blur(2px);
  }

  :global(.art-alert-content) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 101;
    width: min(440px, calc(100vw - 2rem));
    padding: 1.35rem 1.4rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--bg);
    color: var(--text);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
    outline: none;
  }

  :global(.art-alert-title) {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.3;
  }

  :global(.art-alert-desc) {
    margin: 0.45rem 0 0;
    font-size: 0.875rem;
    line-height: 1.5;
    color: var(--text-muted);
  }

  .art-alert-form {
    margin-top: 1.1rem;
    display: grid;
    gap: 1.1rem;
  }

  .art-alert-body {
    font-size: 0.875rem;
    color: var(--text);
  }

  .art-alert-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.6rem;
  }

  :global(.art-alert-cancel),
  .art-alert-confirm {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.48rem 1rem;
    border-radius: 9999px;
    font: inherit;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition:
      opacity 120ms ease,
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  :global(.art-alert-cancel) {
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text-muted);
  }

  :global(.art-alert-cancel:hover),
  :global(.art-alert-cancel:focus-visible) {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
  }

  .art-alert-confirm {
    border: 1px solid transparent;
    background: var(--danger);
    color: #ffffff;
  }

  .art-alert-confirm:hover {
    opacity: 0.9;
  }
</style>
