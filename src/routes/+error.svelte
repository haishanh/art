<script lang="ts">
  import { page } from '$app/state';
  import { ArrowLeft } from '@lucide/svelte';

  let status = $derived(page.status);
  let message = $derived(page.error?.message || 'Something went wrong.');
  let isPublicShare = $derived(page.url.pathname.startsWith('/s/'));
</script>

<svelte:head>
  <title>{status} · Artifacts</title>
  {#if isPublicShare}
    <meta name="robots" content="noindex, nofollow" />
  {/if}
</svelte:head>

<main class="error-page">
  <div class="error-card">
    <p class="status">{status}</p>
    <h1>{status === 404 ? 'Not found' : 'Error'}</h1>
    <p class="message">{message}</p>

    {#if !isPublicShare && page.data?.authenticated}
      <a href="/" class="home-link">
        <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
        <span>Back to Artifacts</span>
      </a>
    {/if}
  </div>
</main>

<style>
  .error-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem 1.5rem;
    box-sizing: border-box;
  }

  .error-card {
    width: 100%;
    max-width: 440px;
    padding: 2rem 1.75rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-subtle);
    text-align: center;
  }

  .status {
    margin: 0;
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  h1 {
    margin: 0.4rem 0 0;
    font-size: 1.6rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .message {
    margin: 0.65rem 0 0;
    font-size: 0.925rem;
    line-height: 1.5;
    color: var(--text-muted);
  }

  .home-link {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 1.5rem;
    padding: 0.48rem 1rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--bg);
    color: var(--text);
    font-size: 0.85rem;
    font-weight: 500;
    text-decoration: none;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .home-link:hover,
  .home-link:focus-visible {
    border-color: var(--border-quote);
    background: var(--surface);
  }
</style>
