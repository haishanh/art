<script lang="ts">
  import { enhance } from '$app/forms';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let otherSessionCount = $derived(data.sessions.filter((s) => !s.is_current).length);
</script>

<svelte:head>
  <title>Sessions · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>Browser Sessions</h2>
    <p class="panel-desc">Active signed-in browser sessions for this artifact store.</p>
  </div>
  {#if otherSessionCount > 0}
    <ConfirmDialog
      title="Revoke all other sessions?"
      description={`Sign out ${otherSessionCount} other active browser ${otherSessionCount === 1 ? 'session' : 'sessions'}. Your current session will stay signed in.`}
      confirmLabel="Revoke others"
      formAction="?/revokeOtherSessions"
      enhanced
    >
      {#snippet trigger({ props })}
        <button {...props} type="button" class="secondary-btn">Revoke other sessions</button>
      {/snippet}
    </ConfirmDialog>
  {/if}
</div>

{#if data.sessions.length === 0}
  <p class="empty">No active sessions.</p>
{:else}
  <ul class="item-list">
    {#each data.sessions as session (session.token_hash)}
      <li class="item">
        <div class="item-info">
          <div class="item-title">
            <code>{session.token_hash.slice(0, 12)}</code>
            {#if session.is_current}
              <span class="current-pill">Current</span>
            {/if}
          </div>
          <div class="item-meta">
            <LocalTime iso={session.created_at} prefix="Signed in " />
            <span>·</span>
            <LocalTime iso={session.expires_at} prefix="Expires " />
          </div>
        </div>
        {#if session.is_current}
          <form method="POST" action="?/revokeSession" {@attach enhance()}>
            <input type="hidden" name="token_hash" value={session.token_hash} />
            <button type="submit" class="revoke-btn">Sign out</button>
          </form>
        {:else}
          <ConfirmDialog
            title="Revoke browser session?"
            description={`Session ${session.token_hash.slice(0, 12)} will be signed out immediately.`}
            confirmLabel="Revoke session"
            formAction="?/revokeSession"
            enhanced
          >
            {#snippet trigger({ props })}
              <button {...props} type="button" class="revoke-btn">Revoke</button>
            {/snippet}
            <input type="hidden" name="token_hash" value={session.token_hash} />
          </ConfirmDialog>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .current-pill {
    padding: 0.1rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--copy-success);
    font-size: 0.72rem;
    font-weight: 600;
  }
</style>
