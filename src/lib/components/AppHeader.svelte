<script lang="ts">
  import { page } from '$app/state';
  import { Image, LogOut, Plus, Settings } from '@lucide/svelte';
  import Logo from './Logo.svelte';

  let pathname = $derived(page.url.pathname);
</script>

<header class="page-header">
  <a href="/" class="brand" aria-label="Artifacts">
    <Logo height={26} />
  </a>

  <nav class="header-nav" aria-label="Primary">
    <a href="/new" class="nav-item" aria-current={pathname === '/new' ? 'page' : undefined}>
      <Plus size={15} strokeWidth={2} aria-hidden="true" />
      <span>New</span>
    </a>
    <a href="/images" class="nav-item" aria-current={pathname === '/images' ? 'page' : undefined}>
      <Image size={15} strokeWidth={1.85} aria-hidden="true" />
      <span>Images</span>
    </a>
    <a
      href="/settings"
      class="nav-item"
      aria-current={pathname.startsWith('/settings') ? 'page' : undefined}
    >
      <Settings size={15} strokeWidth={1.85} aria-hidden="true" />
      <span>Settings</span>
    </a>
    <form method="POST" action="/logout" class="logout-form">
      <button type="submit" class="nav-item">
        <LogOut size={15} strokeWidth={1.85} aria-hidden="true" />
        <span>Sign out</span>
      </button>
    </form>
  </nav>
</header>

<style>
  .page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1.15rem 2rem;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--text);
    font-size: 0.975rem;
    font-weight: 600;
    letter-spacing: -0.015em;
    text-decoration: none;
  }

  .header-nav {
    display: inline-flex;
    align-items: center;
    gap: 1.25rem;
  }

  .logout-form {
    display: inline-flex;
    margin: 0;
  }

  .nav-item {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    padding: 0.25rem 0;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    font: inherit;
    font-size: 0.875rem;
    text-decoration: none;
    cursor: pointer;
    transition: color 120ms ease;
  }

  .nav-item:hover,
  .nav-item:focus-visible,
  .nav-item[aria-current='page'] {
    color: var(--text);
  }

  @media (max-width: 640px) {
    .page-header {
      padding: 1rem 1.25rem;
    }

    .header-nav {
      gap: 0.85rem;
    }

    .nav-item span {
      display: none;
    }
  }
</style>
