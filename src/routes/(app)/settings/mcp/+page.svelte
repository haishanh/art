<script lang="ts">
  import { Check, ChevronDown, Copy } from '@lucide/svelte';
  import { Collapsible } from 'bits-ui';
  import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
  import LocalTime from '#lib/components/LocalTime.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  let mcpConfigSnippet = $derived(
    JSON.stringify(
      {
        mcpServers: {
          art: {
            url: data.mcpEndpoint
          }
        }
      },
      null,
      2
    )
  );

  let copiedKey = $state<string | null>(null);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let snippetOpen = $state(false);
  let failedLogos = $state<Record<string, boolean>>({});

  function clientInitial(name: string): string {
    const trimmed = name.trim();
    return (trimmed[0] ?? 'M').toUpperCase();
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copiedKey = key;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copiedKey = null;
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }
</script>

<svelte:head>
  <title>MCP Clients · Settings · Artifacts</title>
</svelte:head>

<div class="panel-header">
  <div>
    <h2>MCP</h2>
    <p class="panel-desc">
      Connect AI agents over Streamable HTTP and manage active OAuth 2.1 tokens.
    </p>
  </div>
</div>

<section class="sub-section">
  <h3 class="sub-title">Endpoint</h3>
  <div class="mcp-card">
    <div class="mcp-endpoint-row">
      <div class="mcp-endpoint-info">
        <span class="mcp-label">Streamable HTTP URL</span>
        <code class="mcp-url">{data.mcpEndpoint}</code>
      </div>
      <button
        type="button"
        class="action-btn"
        onclick={() => copyText('mcp-url', data.mcpEndpoint)}
      >
        {#if copiedKey === 'mcp-url'}
          <Check size={13} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
          <span>Copied</span>
        {:else}
          <Copy size={13} strokeWidth={2} aria-hidden="true" />
          <span>Copy URL</span>
        {/if}
      </button>
    </div>

    <Collapsible.Root bind:open={snippetOpen}>
      <Collapsible.Trigger class="snippet-toggle">
        <ChevronDown
          size={13}
          strokeWidth={2}
          class={snippetOpen ? 'chevron open' : 'chevron'}
          aria-hidden="true"
        />
        <span>mcp_config.json snippet</span>
      </Collapsible.Trigger>
      <Collapsible.Content>
        <div class="snippet-box">
          <pre><code>{mcpConfigSnippet}</code></pre>
          <button
            type="button"
            class="action-btn snippet-copy"
            onclick={() => copyText('mcp-json', mcpConfigSnippet)}
          >
            {#if copiedKey === 'mcp-json'}
              <Check size={13} strokeWidth={2.25} class="ok-icon" aria-hidden="true" />
              <span>Copied</span>
            {:else}
              <Copy size={13} strokeWidth={2} aria-hidden="true" />
              <span>Copy</span>
            {/if}
          </button>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  </div>
</section>

<section class="sub-section">
  <div class="sub-header">
    <h3 class="sub-title">Connected Clients</h3>
    <span class="sub-count">{data.tokens.length}</span>
  </div>

  {#if data.tokens.length === 0}
    <p class="empty">No active OAuth tokens.</p>
  {:else}
    <ul class="item-list">
      {#each data.tokens as token (token.token_hash)}
        <li class="item">
          <div class="client-row">
            {#if token.logo_uri && !failedLogos[token.token_hash]}
              <img
                src={token.logo_uri}
                alt=""
                class="client-logo"
                width="34"
                height="34"
                referrerpolicy="no-referrer"
                onerror={() => {
                  failedLogos[token.token_hash] = true;
                }}
              />
            {:else}
              <span class="client-avatar" aria-hidden="true">
                {clientInitial(token.client_name)}
              </span>
            {/if}

            <div class="item-info">
              <div class="item-title">
                {#if token.client_uri}
                  <a
                    href={token.client_uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="client-name-link"
                  >
                    {token.client_name}
                  </a>
                {:else}
                  <span>{token.client_name}</span>
                {/if}
                <code class="id-chip">{token.token_hash.slice(0, 8)}</code>
              </div>
              {#if token.client_id !== token.client_name}
                <code class="client-id-line" title={token.client_id}>{token.client_id}</code>
              {/if}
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
          </div>
          <ConfirmDialog
            title="Revoke MCP client?"
            description={`"${token.client_name}" will immediately lose access to your artifacts until re-authorized.`}
            confirmLabel="Revoke client"
            formAction="?/revokeToken"
            enhanced
          >
            {#snippet trigger({ props })}
              <button {...props} type="button" class="revoke-btn">Revoke</button>
            {/snippet}
            <input type="hidden" name="token_hash" value={token.token_hash} />
          </ConfirmDialog>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .sub-section + .sub-section {
    margin-top: 1.75rem;
  }

  .sub-header {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 0.7rem;
  }

  .sub-title {
    margin: 0 0 0.7rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .sub-header .sub-title {
    margin: 0;
  }

  .sub-count {
    padding: 0.08rem 0.45rem;
    border-radius: 9999px;
    background: var(--surface);
    color: var(--text-muted);
    font-size: 0.72rem;
    font-weight: 500;
  }

  .mcp-card {
    padding: 0.9rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--surface-subtle);
    display: grid;
    gap: 0.65rem;
  }

  .mcp-endpoint-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .mcp-endpoint-info {
    display: grid;
    gap: 0.2rem;
    min-width: 0;
  }

  .mcp-label {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .mcp-url {
    font-size: 0.85rem;
    color: var(--text);
    word-break: break-all;
  }

  :global(.snippet-toggle) {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
    transition: color 120ms ease;
  }

  :global(.snippet-toggle:hover),
  :global(.snippet-toggle:focus-visible) {
    color: var(--text);
  }

  :global(.chevron) {
    transition: transform 150ms ease;
  }

  :global(.chevron.open) {
    transform: rotate(180deg);
  }

  .snippet-box {
    position: relative;
    margin-top: 0.5rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--bg);
    overflow: hidden;
  }

  .snippet-box pre {
    margin: 0;
    padding: 0.75rem 1rem;
    overflow-x: auto;
    font-size: 0.78rem;
    line-height: 1.5;
    color: var(--text);
  }

  .snippet-copy {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
  }

  .client-row {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    min-width: 0;
  }

  .client-logo,
  .client-avatar {
    width: 34px;
    height: 34px;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-subtle);
    flex-shrink: 0;
    margin-top: 0.1rem;
  }

  .client-logo {
    object-fit: contain;
    padding: 0.2rem;
    box-sizing: border-box;
  }

  .client-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .client-name-link {
    color: var(--text);
    text-decoration: none;
  }

  .client-name-link:hover,
  .client-name-link:focus-visible {
    color: var(--link);
    text-decoration: underline;
  }

  .client-id-line {
    font-size: 0.76rem;
    color: var(--text-muted);
    word-break: break-all;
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
</style>
