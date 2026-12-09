<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { TocItem } from '#lib/server/markdown.ts';

  interface Props {
    items: TocItem[];
  }

  let { items }: Props = $props();

  let minDepth = $derived(items.length > 0 ? Math.min(...items.map((item) => item.depth)) : 2);
  let activeId = $state<string>('');

  function trackActiveHeadings(tocItems: TocItem[]): Attachment<HTMLElement> {
    return () => {
      if (tocItems.length === 0) return;

      const headings = tocItems
        .map((item) => document.getElementById(item.id))
        .filter((el): el is HTMLElement => el !== null);

      if (headings.length === 0) return;

      activeId = headings[0].id;

      const visible: Record<string, boolean> = {};
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              visible[entry.target.id] = true;
            } else {
              delete visible[entry.target.id];
            }
          }

          const firstVisible = tocItems.find((item) => visible[item.id]);
          if (firstVisible) {
            activeId = firstVisible.id;
            return;
          }

          let current = headings[0].id;
          for (const heading of headings) {
            if (heading.getBoundingClientRect().top <= 120) {
              current = heading.id;
            }
          }
          activeId = current;
        },
        {
          rootMargin: '-64px 0px -70% 0px',
          threshold: 0
        }
      );

      for (const heading of headings) {
        observer.observe(heading);
      }

      return () => {
        observer.disconnect();
      };
    };
  }
</script>

{#if items.length > 0}
  <nav class="toc" aria-label="Table of contents" {@attach trackActiveHeadings(items)}>
    <p class="toc-title">On this page</p>
    <ul class="toc-list">
      {#each items as item (item.id)}
        <li class="toc-item" style:--level={item.depth - minDepth}>
          <a
            href="#{item.id}"
            class={['toc-link', activeId === item.id && 'active']}
            aria-current={activeId === item.id ? 'location' : undefined}
          >
            {item.text}
          </a>
        </li>
      {/each}
    </ul>
  </nav>
{/if}

<style>
  .toc {
    font-size: 0.85rem;
    line-height: 1.45;
  }

  .toc-title {
    margin: 0 0 0.65rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .toc-list {
    list-style: none;
    margin: 0;
    padding: 0;
    border-left: 1px solid var(--border);
  }

  .toc-item {
    margin: 0;
  }

  .toc-link {
    display: block;
    padding: 0.3rem 0 0.3rem calc(0.85rem + var(--level, 0) * 0.75rem);
    margin-left: -1px;
    border-left: 2px solid transparent;
    color: var(--text-muted);
    text-decoration: none;
    transition:
      color 120ms ease,
      border-color 120ms ease;
  }

  .toc-link:hover,
  .toc-link:focus-visible {
    color: var(--text);
  }

  .toc-link.active {
    color: var(--text);
    font-weight: 500;
    border-left-color: var(--text);
  }
</style>
