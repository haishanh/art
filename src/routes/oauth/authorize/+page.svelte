<script lang="ts">
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  let logoFailed = $state(false);

  let clientHost = $derived.by(() => {
    if (!data.clientUri) return null;
    try {
      return new URL(data.clientUri).hostname;
    } catch {
      return null;
    }
  });

  let isLoopbackRedirect = $derived.by(() => {
    try {
      const host = new URL(data.params.redirect_uri).hostname.toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    } catch {
      return false;
    }
  });
</script>

<svelte:head>
  <title>Authorize {data.clientName}</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="auth-shell">
  <section class="auth-card">
    <div class="client-header">
      {#if data.logoUri && !logoFailed}
        <img
          src={data.logoUri}
          alt=""
          class="client-logo"
          width="40"
          height="40"
          referrerpolicy="no-referrer"
          onerror={() => {
            logoFailed = true;
          }}
        />
      {/if}
      <div class="client-heading">
        <h1>Authorize {data.clientName}</h1>
        {#if data.clientUri && clientHost}
          <a href={data.clientUri} target="_blank" rel="noopener noreferrer" class="client-uri">
            {clientHost}
          </a>
        {/if}
      </div>
    </div>
    <p class="subtitle">
      <strong>{data.clientName}</strong> is requesting access to your markdown artifacts MCP server.
    </p>

    <div class="meta">
      <div>
        <span class="label">Redirect URI</span>
        <code>{data.params.redirect_uri}</code>
      </div>
      {#if data.scopes.length > 0}
        <div>
          <span class="label">Permissions</span>
          <ul class="scopes">
            {#each data.scopes as scope (scope)}
              <li><code>{scope}</code></li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>

    {#if isLoopbackRedirect}
      <p class="loopback-note">
        If your client runs on another machine or without a local browser, approving may show a
        connection error. Copy the resulting URL from the address bar and paste it into your client.
      </p>
    {/if}

    <form method="POST" class="actions">
      <input type="hidden" name="response_type" value="code" />
      <input type="hidden" name="client_id" value={data.params.client_id} />
      <input type="hidden" name="redirect_uri" value={data.params.redirect_uri} />
      <input type="hidden" name="code_challenge" value={data.params.code_challenge} />
      <input type="hidden" name="code_challenge_method" value={data.params.code_challenge_method} />
      <input type="hidden" name="state" value={data.params.state} />
      <input type="hidden" name="scope" value={data.params.scope} />
      <input type="hidden" name="resource" value={data.params.resource} />

      <button type="submit" name="decision" value="approve" class="primary-btn">Approve</button>
      <button type="submit" name="decision" value="deny" class="secondary-btn">Deny</button>
    </form>
  </section>
</main>

<style>
  .auth-shell {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 1.5rem;
  }

  .auth-card {
    width: 100%;
    max-width: 440px;
    padding: 2rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-subtle);
  }

  .client-header {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    margin-bottom: 0.65rem;
  }

  .client-logo {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    object-fit: contain;
    border: 1px solid var(--border);
    border-radius: 0.6rem;
    background: var(--bg);
    padding: 4px;
    box-sizing: border-box;
  }

  .client-heading {
    min-width: 0;
  }

  h1 {
    margin: 0;
    font-size: 1.35rem;
    line-height: 1.25;
  }

  .client-uri {
    display: inline-block;
    margin-top: 0.15rem;
    font-size: 0.8rem;
    color: var(--text-muted);
    text-decoration: none;
  }

  .client-uri:hover,
  .client-uri:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  .subtitle {
    margin: 0 0 1.25rem;
    font-size: 0.9rem;
    color: var(--text-muted);
    line-height: 1.5;
  }

  .meta {
    display: grid;
    gap: 0.9rem;
    margin-bottom: 1.5rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--bg);
    font-size: 0.85rem;
  }

  .label {
    display: block;
    margin-bottom: 0.25rem;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  .meta code {
    word-break: break-all;
    font-size: 0.82rem;
  }

  .scopes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .scopes li {
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    background: var(--surface);
  }

  .loopback-note {
    margin: 0 0 1.25rem;
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--text-muted);
  }

  .actions {
    display: flex;
    gap: 0.75rem;
  }

  .primary-btn,
  .secondary-btn {
    flex: 1;
    padding: 0.65rem 1.15rem;
    border-radius: 9999px;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }

  .primary-btn {
    border: 1px solid transparent;
    background: var(--text);
    color: var(--bg);
  }

  .primary-btn:hover {
    opacity: 0.9;
  }

  .secondary-btn {
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text-muted);
  }

  .secondary-btn:hover,
  .secondary-btn:focus-visible {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
  }
</style>
