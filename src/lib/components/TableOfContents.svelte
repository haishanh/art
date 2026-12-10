<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { TocItem } from '#lib/server/markdown.ts';

  interface Props {
    items: TocItem[];
  }

  let { items }: Props = $props();

  let minDepth = $derived(items.length > 0 ? Math.min(...items.map((item) => item.depth)) : 2);
  let activeId = $state<string>('');

  function keepActiveVisible(nav: HTMLElement, id: string) {
    const container = nav.closest<HTMLElement>('.toc-sidebar');
    if (!container || container.scrollHeight <= container.clientHeight) return;

    const link = nav.querySelector<HTMLAnchorElement>(`a[href="#${CSS.escape(id)}"]`);
    if (!link) return;

    const containerRect = container.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const margin = 48;

    if (linkRect.top < containerRect.top + margin) {
      container.scrollTop -= containerRect.top + margin - linkRect.top;
    } else if (linkRect.bottom > containerRect.bottom - margin) {
      container.scrollTop += linkRect.bottom - (containerRect.bottom - margin);
    }
  }

  function trackActiveHeadings(tocItems: TocItem[]): Attachment<HTMLElement> {
    return (nav) => {
      if (tocItems.length === 0) return;

      const headings = tocItems
        .map((item) => document.getElementById(item.id))
        .filter((el): el is HTMLElement => el !== null);

      if (headings.length === 0) return;

      activeId = headings[0].id;

      const setActive = (nextId: string) => {
        if (nextId === activeId) return;
        activeId = nextId;
        keepActiveVisible(nav, nextId);
      };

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
            setActive(firstVisible.id);
            return;
          }

          let current = headings[0].id;
          for (const heading of headings) {
            if (heading.getBoundingClientRect().top <= 120) {
              current = heading.id;
            }
          }
          setActive(current);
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
    <ul class="toc-list">
      {#each items as item (item.id)}
        <li
          class="toc-item"
          data-top-level={item.depth === minDepth ? '' : undefined}
          style:--level={item.depth - minDepth}
        >
          <a
            href="#{item.id}"
            title={item.text}
            class={['toc-link', activeId === item.id && 'active']}
            aria-current={activeId === item.id ? 'location' : undefined}
          >
            <span class="toc-label">{item.text}</span>
          </a>
        </li>
      {/each}
    </ul>
  </nav>
{/if}

<style>
  .toc {
    font-size: 0.8rem;
    line-height: 1.4;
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

  .toc-item[data-top-level]:not(:first-child) {
    margin-top: 0.25rem;
  }

  .toc-link {
    display: block;
    padding: 0.26rem 0 0.26rem calc(0.85rem + var(--level, 0) * 0.7rem);
    margin-left: -1px;
    border-left: 2px solid transparent;
    color: var(--text-muted);
    opacity: 0.72;
    text-decoration: none;
    transition:
      color 120ms ease,
      border-color 120ms ease,
      opacity 160ms ease;
  }

  .toc:hover .toc-link,
  .toc:focus-within .toc-link {
    opacity: 1;
  }

  .toc-label {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  .toc-link:hover,
  .toc-link:focus-visible {
    color: var(--text);
  }

  .toc-link.active {
    color: var(--text);
    opacity: 1;
    font-weight: 500;
    border-left-color: var(--text);
  }
</style>
