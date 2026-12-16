<script lang="ts">
  import { ArrowLeft, ExternalLink } from '@lucide/svelte';

  interface DevLink {
    label: string;
    description: string;
    href: string;
    external?: boolean;
  }

  interface DevSection {
    title: string;
    links: DevLink[];
  }

  const SECTIONS: DevSection[] = [
    {
      title: 'OAuth Authorize Previews',
      links: [
        {
          label: 'OAuth Authorize · opencode',
          description:
            'Preview the consent page with opencode CIMD metadata (PNG logo, opencode.ai link, and loopback callback note).',
          href: '/oauth/authorize?response_type=code&client_id=https%3A%2F%2Fopencode.ai%2Foauth%2Fopencode%2Fclient.json&redirect_uri=http%3A%2F%2F127.0.0.1%3A4321%2Fcallback&code_challenge=test-challenge&code_challenge_method=S256&scope=artifacts%3Aread+artifacts%3Awrite&state=demo'
        },
        {
          label: 'OAuth Authorize · pi',
          description:
            'Preview the consent page with pi CIMD metadata (SVG logo, pi.dev link, and loopback callback note).',
          href: '/oauth/authorize?response_type=code&client_id=https%3A%2F%2Fpi.dev%2Foauth%2Fgre5TbT38o1f%2Fclient.json&redirect_uri=http%3A%2F%2F127.0.0.1%3A4321%2Fcallback%2Fgre5TbT38o1f&code_challenge=test-challenge&code_challenge_method=S256&scope=artifacts%3Aread+artifacts%3Awrite&state=demo'
        }
      ]
    },
    {
      title: 'Auth & Error Pages',
      links: [
        {
          label: 'Login Page',
          description: 'Single-owner password sign-in page (/login?preview=1).',
          href: '/login?preview=1'
        },
        {
          label: '404 Error Page',
          description: 'Preview the styled 404 error page for a missing route.',
          href: '/__dev-404-preview'
        },
        {
          label: 'Logo & Icon Variants',
          description: 'Inspect the header wordmark, favicon.svg, and PNG icons on dark & light.',
          href: '/__dev/logos'
        }
      ]
    },
    {
      title: 'Local Test Artifacts',
      links: [
        {
          label: 'Markdown Kitchen Sink',
          description:
            'All supported Markdown features: GFM, callouts, images, tables, Shiki, KaTeX, and Mermaid.',
          href: '/e/markdown-kitchen-sink'
        },
        {
          label: 'Headings & TOC Edge Cases',
          description:
            'Stress-test long multi-line headings, unbreakable identifiers, CJK, KaTeX in headings, and TOC scroll.',
          href: '/e/headings-edge-cases'
        },
        {
          label: 'Mermaid & Math Showcase',
          description: 'Mermaid diagrams (Pele SSR) and KaTeX inline/display math showcase.',
          href: '/e/mermaid-and-math-showcase'
        }
      ]
    }
  ];
</script>

<svelte:head>
  <title>Dev Tools · Artifacts</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="dev-page">
  <header class="dev-header">
    <a href="/" class="back-link">
      <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span>Artifacts</span>
    </a>
    <div class="title-row">
      <h1>Dev Preview Links</h1>
      <span class="dev-badge">dev only</span>
    </div>
    <p class="subtitle">
      Quick links for previewing auth flows, error pages, and rendering edge cases. Returns 404 in
      production builds.
    </p>
  </header>

  {#each SECTIONS as section (section.title)}
    <section class="dev-section">
      <h2>{section.title}</h2>
      <ul class="link-list">
        {#each section.links as item (item.href)}
          <li>
            <a
              href={item.href}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              class="link-card"
            >
              <div class="link-head">
                <span class="link-label">{item.label}</span>
                <ExternalLink size={14} strokeWidth={1.85} class="link-icon" aria-hidden="true" />
              </div>
              <p class="link-desc">{item.description}</p>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</main>

<style>
  .dev-page {
    max-width: 760px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem 4rem;
    color: var(--text);
  }

  .dev-header {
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
  }

  .back-link:hover,
  .back-link:focus-visible {
    color: var(--text);
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  h1 {
    margin: 0;
    font-size: 1.75rem;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .dev-badge {
    padding: 0.15rem 0.55rem;
    border: 1px solid var(--border);
    border-radius: 9999px;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-family:
      'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.72rem;
    font-weight: 500;
  }

  .subtitle {
    margin: 0.45rem 0 0;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .dev-section {
    margin-bottom: 2rem;
  }

  h2 {
    margin: 0 0 0.75rem;
    font-size: 0.85rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-muted);
  }

  .link-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.6rem;
  }

  .link-card {
    display: block;
    padding: 0.9rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    background: var(--surface-subtle);
    text-decoration: none;
    color: inherit;
    transition:
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .link-card:hover,
  .link-card:focus-visible {
    border-color: var(--border-quote);
    background: var(--surface);
  }

  .link-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .link-label {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
  }

  .link-head :global(.link-icon) {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .link-desc {
    margin: 0.3rem 0 0;
    font-size: 0.84rem;
    line-height: 1.45;
    color: var(--text-muted);
  }
</style>
