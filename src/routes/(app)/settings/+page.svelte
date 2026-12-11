<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let otherSessionCount = $derived(data.sessions.filter((s) => !s.is_current).length);
</script>

<svelte:head>
  <title>Settings · Artifacts</title>
</svelte:head>

<main class="settings">
  <header class="settings-header">
    <a href="/" class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Artifacts</span>
    </a>
    <h1>Settings</h1>
    <p class="subtitle">
      Manage connected MCP OAuth clients, browser sessions, and public snapshot shares.
    </p>
  </header>

  <section class="section">
    <div class="section-header">
      <h2>Connected MCP Clients</h2>
      <span class="badge">{data.tokens.length}</span>
    </div>

    {#if data.tokens.length === 0}
      <p class="empty">No active OAuth tokens.</p>
    {:else}
      <ul class="item-list">
        {#each data.tokens as token (token.token_hash)}
          <li class="item">
            <div class="item-info">
              <div class="item-title">
                <span>{token.client_name}</span>
                <code class="id-chip">{token.token_hash.slice(0, 8)}</code>
              </div>
              <div class="item-meta">
                <LocalTime iso={token.created_at} prefix="Issued " />
                <span>·</span>
                <LocalTime iso={token.refresh_expires_at ?? token.expires_at} prefix="Expires " />
              </div>
              {#if token.scope}
                <div class="scopes">
                  {#each token.scope.split(/\s+/).filter(Boolean) as scope (scope)}
                    <span class="scope">{scope}</span>
                  {/each}
                </div>
              {/if}
            </div>
            <form method="POST" action="?/revokeToken">
              <input type="hidden" name="token_hash" value={token.token_hash} />
              <button type="submit" class="revoke-btn">Revoke</button>
            </form>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="section">
    <div class="section-header">
      <div class="section-title-group">
        <h2>Browser Sessions</h2>
        <span class="badge">{data.sessions.length}</span>
      </div>
      {#if otherSessionCount > 0}
        <form method="POST" action="?/revokeOtherSessions">
          <button type="submit" class="secondary-btn">Revoke other sessions</button>
        </form>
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
            <form method="POST" action="?/revokeSession">
              <input type="hidden" name="token_hash" value={session.token_hash} />
              <button type="submit" class="revoke-btn">
                {session.is_current ? 'Sign out' : 'Revoke'}
              </button>
            </form>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="section">
    <div class="section-header">
      <h2>Public Snapshot Shares</h2>
      <span class="badge">{data.shares.length}</span>
    </div>

    {#if data.shares.length === 0}
      <p class="empty">No active public shares.</p>
    {:else}
      <ul class="item-list">
        {#each data.shares as share (share.token)}
          <li class="item">
            <div class="item-info">
              <div class="item-title">
                <a href={share.path} target="_blank" rel="noopener noreferrer" class="share-link">
                  {share.title}
                </a>
                <code class="id-chip">{share.token.slice(0, 8)}</code>
              </div>
              <div class="item-meta">
                <span>
                  {share.views.total}
                  {share.views.total === 1 ? 'view' : 'views'}
                  {#if share.views.total > 0}
                    ({share.views.last_7d} in 7d · {share.views.last_30d} in 30d)
                  {/if}
                </span>
                <span>·</span>
                <LocalTime iso={share.created_at} prefix="Captured " />
                {#if share.expires_at}
                  <span>·</span>
                  <LocalTime iso={share.expires_at} prefix="Expires " />
                {/if}
              </div>
            </div>
            <form method="POST" action="?/revokeShare">
              <input type="hidden" name="token" value={share.token} />
              <button type="submit" class="revoke-btn">Revoke</button>
            </form>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<style>
  .settings {
    max-width: 860px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
  }

  .settings-header {
    margin-bottom: 2rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--border);
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    margin-bottom: 0.85rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    transition: color 120ms ease;
  }

  .back-link:hover,
  .back-link:focus-visible {
    color: var(--text);
  }

  h1 {
    margin: 0;
    font-size: 2rem;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .subtitle {
    margin: 0.4rem 0 0;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .section {
    margin-bottom: 2.5rem;
  }

  .section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .section-title-group {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  h2 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 600;
  }

  .badge {
    padding: 0.1rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 0.75rem;
    font-weight: 500;
  }

  .empty {
    margin: 0;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .item-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.95rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
  }

  .item-info {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .item-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.975rem;
    font-weight: 500;
  }

  .share-link {
    color: var(--text);
    text-decoration: none;
  }

  .share-link:hover,
  .share-link:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  .id-chip {
    padding: 0.1rem 0.4rem;
    border-radius: 0.25rem;
    background: var(--code-bg);
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  .current-pill {
    padding: 0.1rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--copy-success);
    font-size: 0.72rem;
    font-weight: 600;
  }

  .item-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .scopes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.15rem;
  }

  .scope {
    padding: 0.1rem 0.45rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--tag-text);
    font-size: 0.72rem;
  }

  .revoke-btn,
  .secondary-btn {
    padding: 0.38rem 0.8rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .revoke-btn:hover,
  .revoke-btn:focus-visible {
    color: #ef4444;
    border-color: rgba(239, 68, 68, 0.45);
    background: var(--surface-subtle);
  }

  .secondary-btn:hover,
  .secondary-btn:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
  }
</style>
