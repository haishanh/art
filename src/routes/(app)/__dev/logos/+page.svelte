<script lang="ts">
  import { ArrowLeft } from '@lucide/svelte';
  import Logo from '#lib/components/Logo.svelte';
</script>

<svelte:head>
  <title>Logo Variants · Dev Tools</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="logo-page">
  <header class="page-head">
    <a href="/__dev" class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Dev Tools</span>
    </a>
    <h1>Logo &amp; Icon Variants</h1>
    <p class="subtitle">
      Live inspection of every logo asset used in <code>art</code> across Obsidian (dark) and Paper
      (light) surfaces.
    </p>
  </header>

  <section class="section">
    <div class="section-head">
      <h2>Header Wordmark (<code>Logo.svelte</code>)</h2>
      <p>Inline SVG wordmark — <code>rtifacts</code> adapts via <code>var(--text)</code>.</p>
    </div>
    <div class="surfaces">
      <div class="surface surface-dark">
        <span class="surface-label">Obsidian (Dark)</span>
        <div class="stack">
          <div class="row"><span class="size-tag">20px</span><Logo height={20} /></div>
          <div class="row"><span class="size-tag">26px</span><Logo height={26} /></div>
          <div class="row"><span class="size-tag">36px</span><Logo height={36} /></div>
          <div class="row"><span class="size-tag">48px</span><Logo height={48} /></div>
        </div>
      </div>

      <div class="surface surface-light">
        <span class="surface-label">Paper (Light)</span>
        <div class="stack">
          <div class="row"><span class="size-tag">20px</span><Logo height={20} /></div>
          <div class="row"><span class="size-tag">26px</span><Logo height={26} /></div>
          <div class="row"><span class="size-tag">36px</span><Logo height={36} /></div>
          <div class="row"><span class="size-tag">48px</span><Logo height={48} /></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>Favicon (<code>/favicon.svg</code>)</h2>
      <p>Standalone vector mark used in browser tabs.</p>
    </div>
    <div class="surfaces">
      <div class="surface surface-dark">
        <span class="surface-label">Obsidian (Dark)</span>
        <div class="tab-mock">
          <img src="/favicon.svg" alt="Favicon 16px" width="16" height="16" />
          <span>Pele &amp; Mermaid Kitchen Sink · Artifacts</span>
        </div>
        <div class="icon-scales">
          <img src="/favicon.svg" alt="Favicon 96px" width="96" height="96" />
          <img src="/favicon.svg" alt="Favicon 48px" width="48" height="48" />
          <img src="/favicon.svg" alt="Favicon 24px" width="24" height="24" />
          <img src="/favicon.svg" alt="Favicon 16px" width="16" height="16" />
        </div>
      </div>

      <div class="surface surface-light">
        <span class="surface-label">Paper (Light)</span>
        <div class="tab-mock">
          <img src="/favicon.svg" alt="Favicon 16px" width="16" height="16" />
          <span>Pele &amp; Mermaid Kitchen Sink · Artifacts</span>
        </div>
        <div class="icon-scales">
          <img src="/favicon.svg" alt="Favicon 96px" width="96" height="96" />
          <img src="/favicon.svg" alt="Favicon 48px" width="48" height="48" />
          <img src="/favicon.svg" alt="Favicon 24px" width="24" height="24" />
          <img src="/favicon.svg" alt="Favicon 16px" width="16" height="16" />
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>PNG App Icons (<code>/icon-192.png</code> &amp; <code>/icon-512.png</code>)</h2>
      <p>Rasterized PNGs for iOS <code>apple-touch-icon</code>, bookmarks, and PWA fallbacks.</p>
    </div>
    <div class="surfaces">
      <div class="surface surface-dark">
        <span class="surface-label">Obsidian (Dark)</span>
        <div class="png-grid">
          <figure class="png-card">
            <img src="/icon-192.png" alt="icon-192.png" width="96" height="96" />
            <figcaption><code>/icon-192.png</code> (192×192)</figcaption>
          </figure>
          <figure class="png-card">
            <img src="/icon-512.png" alt="icon-512.png" width="96" height="96" />
            <figcaption><code>/icon-512.png</code> (512×512)</figcaption>
          </figure>
        </div>
      </div>

      <div class="surface surface-light">
        <span class="surface-label">Paper (Light)</span>
        <div class="png-grid">
          <figure class="png-card">
            <img src="/icon-192.png" alt="icon-192.png" width="96" height="96" />
            <figcaption><code>/icon-192.png</code> (192×192)</figcaption>
          </figure>
          <figure class="png-card">
            <img src="/icon-512.png" alt="icon-512.png" width="96" height="96" />
            <figcaption><code>/icon-512.png</code> (512×512)</figcaption>
          </figure>
        </div>
      </div>
    </div>
  </section>
</main>

<style>
  .logo-page {
    max-width: 980px;
    margin: 0 auto;
    padding: 2rem 1.5rem 4rem;
  }

  .page-head {
    margin-bottom: 2rem;
  }

  .back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-muted);
    text-decoration: none;
    margin-bottom: 0.75rem;
  }

  .back-link:hover {
    color: var(--text);
  }

  .page-head h1 {
    margin: 0 0 0.4rem;
    font-size: 1.65rem;
    letter-spacing: -0.02em;
  }

  .subtitle {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.92rem;
  }

  .section {
    margin-bottom: 2rem;
  }

  .section-head {
    margin-bottom: 0.75rem;
  }

  .section-head h2 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
  }

  .section-head p {
    margin: 0.25rem 0 0;
    font-size: 0.84rem;
    color: var(--text-muted);
  }

  .surfaces {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 1rem;
  }

  .surface {
    border-radius: 0.75rem;
    padding: 1.1rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .surface-dark {
    --text: #e4e4e7;
    background: #0d0d0d;
    color: #e4e4e7;
    border: 1px solid #27272a;
  }

  .surface-light {
    --text: #18181b;
    background: #ffffff;
    color: #18181b;
    border: 1px solid #e4e4e7;
  }

  .surface-label {
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    opacity: 0.55;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
  }

  .size-tag {
    width: 2.6rem;
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.72rem;
    opacity: 0.55;
  }

  .tab-mock {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.65rem;
    border-radius: 0.5rem;
    background: color-mix(in srgb, currentColor 7%, transparent);
    font-size: 0.76rem;
  }

  .icon-scales {
    display: flex;
    align-items: flex-end;
    gap: 1rem;
  }

  .png-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 1.5rem;
  }

  .png-card {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }

  .png-card img {
    display: block;
    border-radius: 0.5rem;
  }

  .png-card figcaption {
    font-size: 0.74rem;
    opacity: 0.75;
  }
</style>
