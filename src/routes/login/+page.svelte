<script lang="ts">
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
</script>

<svelte:head>
  <title>Sign in</title>
</svelte:head>

<main class="auth-shell">
  <section class="auth-card">
    <h1>Sign in</h1>
    <p class="subtitle">Enter the owner password to continue.</p>

    <form method="POST" class="auth-form">
      <input type="hidden" name="next" value={form?.next ?? data.next} />

      <label class="field">
        <span>Password</span>
        <input type="password" name="password" autocomplete="current-password" required />
      </label>

      {#if form?.error}
        <p class="error" role="alert">{form.error}</p>
      {/if}

      <button type="submit" class="primary-btn">Sign in</button>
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
    max-width: 380px;
    padding: 2rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-subtle);
  }

  h1 {
    margin: 0 0 0.35rem;
    font-size: 1.5rem;
    line-height: 1.25;
  }

  .subtitle {
    margin: 0 0 1.5rem;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .auth-form {
    display: grid;
    gap: 1rem;
  }

  .field {
    display: grid;
    gap: 0.4rem;
    font-size: 0.875rem;
    font-weight: 500;
  }

  .field input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--bg);
    color: var(--text);
    font: inherit;
  }

  .field input:focus {
    outline: 2px solid var(--link);
    outline-offset: 1px;
  }

  .error {
    margin: 0;
    font-size: 0.85rem;
    color: #ef4444;
  }

  .primary-btn {
    padding: 0.65rem 1rem;
    border: 1px solid transparent;
    border-radius: 0.5rem;
    background: var(--text);
    color: var(--bg);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }

  .primary-btn:hover {
    opacity: 0.9;
  }
</style>
