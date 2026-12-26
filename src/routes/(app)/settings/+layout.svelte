<script lang="ts">
  import { page } from '$app/state';
  import { BarChart3, Database, Image, Monitor, Share2 } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import AppHeader from '#lib/components/AppHeader.svelte';

  let { children }: { children: Snippet } = $props();

  let pathname = $derived(page.url.pathname);
</script>

<AppHeader />

<main class="settings-shell">
  <div class="settings-layout">
    <aside class="settings-sidebar">
      <h1 class="sidebar-title">Settings</h1>
      <nav class="settings-nav" aria-label="Settings sections">
        <a
          href="/settings/mcp"
          class="settings-nav-item"
          aria-current={pathname === '/settings/mcp' ? 'page' : undefined}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 180 180"
            fill="none"
            stroke="currentColor"
            stroke-width="14"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path
              d="M18 84.8528L85.8822 16.9706C95.2548 7.59798 110.451 7.59798 119.823 16.9706C129.196 26.3431 129.196 41.5391 119.823 50.9117L68.5581 102.177"
            />
            <path
              d="M69.2652 101.47L119.823 50.9117C129.196 41.5391 144.392 41.5391 153.765 50.9117L154.118 51.2652C163.491 60.6378 163.491 75.8338 154.118 85.2063L92.7248 146.6C89.6006 149.724 89.6006 154.789 92.7248 157.913L105.331 170.52"
            />
            <path
              d="M102.853 33.9411L52.6482 84.1457C43.2756 93.5183 43.2756 108.714 52.6482 118.087C62.0208 127.459 77.2167 127.459 86.5893 118.087L136.794 67.8822"
            />
          </svg>
          <span>MCP Clients</span>
        </a>
        <a
          href="/settings/shares"
          class="settings-nav-item"
          aria-current={pathname === '/settings/shares' ? 'page' : undefined}
        >
          <Share2 size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Public Shares</span>
        </a>
        <a
          href="/settings/sessions"
          class="settings-nav-item"
          aria-current={pathname === '/settings/sessions' ? 'page' : undefined}
        >
          <Monitor size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Sessions</span>
        </a>
        <a
          href="/settings/images"
          class="settings-nav-item"
          aria-current={pathname === '/settings/images' ? 'page' : undefined}
        >
          <Image size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Images</span>
        </a>
        <a
          href="/settings/stats"
          class="settings-nav-item"
          aria-current={pathname === '/settings/stats' ? 'page' : undefined}
        >
          <BarChart3 size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Stats</span>
        </a>
        <a
          href="/settings/cache"
          class="settings-nav-item"
          aria-current={pathname === '/settings/cache' ? 'page' : undefined}
        >
          <Database size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Cache</span>
        </a>
      </nav>
    </aside>

    <div class="settings-main">
      {@render children()}
    </div>
  </div>
</main>

<style>
  .settings-shell {
    max-width: 960px;
    margin: 0 auto;
    padding: 1.5rem 2rem 4rem;
  }

  .settings-layout {
    display: flex;
    align-items: flex-start;
    gap: 2.25rem;
  }

  .settings-sidebar {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: max-content;
    flex-shrink: 0;
  }

  .sidebar-title {
    margin: 0;
    padding: 0 0.8rem;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-muted);
    letter-spacing: 0.01em;
  }

  .settings-nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .settings-nav-item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.5rem 0.85rem;
    box-sizing: border-box;
    border-radius: 9999px;
    color: var(--text-muted);
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
    transition:
      color 120ms ease,
      background-color 120ms ease;
  }

  .settings-nav-item:hover,
  .settings-nav-item:focus-visible {
    color: var(--text);
    background: var(--surface-subtle);
  }

  .settings-nav-item[aria-current='page'] {
    background: color-mix(in srgb, var(--link) 14%, transparent);
    color: var(--link);
  }

  .settings-main {
    flex: 1;
    min-width: 0;
  }

  .settings-main :global(.panel-header) {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding-bottom: 1rem;
    margin-bottom: 1.25rem;
    border-bottom: 1px solid var(--border-subtle);
  }

  .settings-main :global(.panel-header h2) {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 600;
    letter-spacing: -0.015em;
  }

  .settings-main :global(.panel-desc) {
    margin: 0.3rem 0 0;
    font-size: 0.86rem;
    color: var(--text-muted);
  }

  .settings-main :global(.empty) {
    margin: 0;
    font-size: 0.88rem;
    color: var(--text-muted);
  }

  .settings-main :global(.item-list) {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  .settings-main :global(.item) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.9rem 1.1rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--bg);
  }

  .settings-main :global(.item-info) {
    display: grid;
    gap: 0.35rem;
    min-width: 0;
  }

  .settings-main :global(.item-title) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.95rem;
    font-weight: 500;
  }

  .settings-main :global(.item-meta) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .settings-main :global(.item-actions) {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .settings-main :global(.id-chip) {
    display: inline-block;
    max-width: min(100%, 32ch);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
    padding: 0.1rem 0.4rem;
    border-radius: 0.25rem;
    background: var(--code-bg);
    color: var(--text-muted);
    font-size: 0.74rem;
  }

  .settings-main :global(.action-btn),
  .settings-main :global(.revoke-btn),
  .settings-main :global(.secondary-btn) {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.72rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text-muted);
    font: inherit;
    font-size: 0.78rem;
    cursor: pointer;
    white-space: nowrap;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .settings-main :global(.action-btn:hover:not(:disabled)),
  .settings-main :global(.action-btn:focus-visible:not(:disabled)),
  .settings-main :global(.secondary-btn:hover),
  .settings-main :global(.secondary-btn:focus-visible) {
    color: var(--text);
    border-color: var(--border-quote);
    background: var(--surface);
  }

  .settings-main :global(.action-btn:disabled) {
    opacity: 0.55;
    cursor: default;
  }

  .settings-main :global(.revoke-btn:hover),
  .settings-main :global(.revoke-btn:focus-visible) {
    color: var(--danger);
    border-color: var(--danger-border);
    background: var(--surface-subtle);
  }

  .settings-main :global(.ok-icon) {
    color: var(--copy-success);
  }

  .settings-main :global(.spin) {
    animation: art-spin 650ms linear infinite;
  }

  @keyframes art-spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 760px) {
    .settings-shell {
      padding: 1rem 1.25rem 3.5rem;
    }

    .settings-layout {
      flex-direction: column;
      gap: 1.25rem;
    }

    .settings-sidebar {
      width: 100%;
    }

    .sidebar-title {
      padding: 0;
    }

    .settings-nav {
      flex-direction: row;
      overflow-x: auto;
      padding-bottom: 0.25rem;
    }

    .settings-nav-item {
      width: auto;
      flex-shrink: 0;
    }

    .settings-main {
      width: 100%;
    }

    .settings-main :global(.item) {
      flex-direction: column;
      align-items: flex-start;
    }

    .settings-main :global(.item-actions) {
      width: 100%;
      flex-wrap: wrap;
    }
  }
</style>
