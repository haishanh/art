import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import katex from 'katex';
import rehypeStringify from 'rehype-stringify';

export interface TocItem {
  id: string;
  text: string;
  depth: number;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocItem[];
}

export type RenderCacheStatus = 'mem' | 'd1' | 'miss';

export interface CachedRenderedMarkdown extends RenderedMarkdown {
  cache: RenderCacheStatus;
  durationMs: number;
}

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const HEADING_DEPTHS: Record<string, number> = {
  h1: 1,
  h2: 2,
  h3: 3,
  h4: 4
};

const CALLOUT_LABELS: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution'
};

// GitHub Octicon icons matching GitHub's markdown-alert rendering
const CALLOUT_ICONS: Record<string, string> = {
  note: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>',
  tip: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"/></svg>',
  important:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  warning:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  caution:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>'
};

function extractText(node: HastNode): string {
  if (node.type === 'text') return node.value ?? '';
  if (!node.children) return '';
  return node.children.map(extractText).join('');
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function rehypeExtractToc() {
  return () => (tree: HastNode, file: { data: Record<string, unknown> }) => {
    const toc: TocItem[] = [];
    const counts = new Map<string, number>();

    function walk(node: HastNode) {
      if (node.type === 'element' && node.tagName && node.tagName in HEADING_DEPTHS) {
        const text = extractText(node).trim();
        if (text) {
          const base = slugify(text) || 'section';
          const count = counts.get(base) ?? 0;
          counts.set(base, count + 1);
          const id = count === 0 ? base : `${base}-${count}`;

          node.properties ??= {};
          node.properties.id = id;
          node.children ??= [];
          node.children.push({
            type: 'element',
            tagName: 'a',
            properties: {
              href: `#${id}`,
              className: ['heading-anchor'],
              ariaLabel: `Link to ${text}`
            },
            children: [{ type: 'text', value: '#' }]
          });
          toc.push({ id, text, depth: HEADING_DEPTHS[node.tagName] });
        }
      }

      if (node.children) {
        for (const child of node.children) {
          walk(child);
        }
      }
    }

    walk(tree);
    file.data.toc = toc;
  };
}

function rehypeGithubCallouts() {
  return () => (tree: HastNode) => {
    function walk(node: HastNode) {
      if (node.type === 'element' && node.tagName === 'blockquote' && node.children) {
        const firstParagraph = node.children.find(
          (child) => child.type === 'element' && child.tagName === 'p'
        );
        const firstText = firstParagraph?.children?.[0];
        if (firstParagraph && firstText?.type === 'text' && firstText.value) {
          const match = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\r?\n|$)/i.exec(
            firstText.value
          );
          if (match) {
            const kind = match[1].toLowerCase();
            const label = CALLOUT_LABELS[kind];
            firstText.value = firstText.value.slice(match[0].length);

            if (firstText.value.length === 0) {
              firstParagraph.children?.shift();
            }

            const hasRemainingInFirst = (firstParagraph.children?.length ?? 0) > 0;
            const bodyChildren = hasRemainingInFirst
              ? node.children
              : node.children.filter((c) => c !== firstParagraph);

            const iconSvg = CALLOUT_ICONS[kind];
            node.tagName = 'div';
            node.properties = { className: ['callout', `callout-${kind}`] };
            node.children = [
              {
                type: 'element',
                tagName: 'p',
                properties: { className: ['callout-title'] },
                children: [
                  ...(iconSvg
                    ? [
                        {
                          type: 'element',
                          tagName: 'span',
                          properties: { className: ['callout-icon'] },
                          children: [{ type: 'raw', value: iconSvg }]
                        }
                      ]
                    : []),
                  { type: 'text', value: label }
                ]
              },
              ...bodyChildren
            ];
          }
        }
      }

      if (node.children) {
        for (const child of node.children) {
          walk(child);
        }
      }
    }

    walk(tree);
  };
}

function hasClassName(node: HastNode, className: string): boolean {
  const classes = node.properties?.className;
  return Array.isArray(classes) && classes.includes(className);
}

function rehypeKatexDirect() {
  return () => (tree: HastNode) => {
    function walk(node: HastNode) {
      if (!node.children) return;

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];

        // Display math: <pre><code class="language-math math-display">...</code></pre>
        if (child.type === 'element' && child.tagName === 'pre' && child.children?.length === 1) {
          const codeNode = child.children[0];
          if (
            codeNode.type === 'element' &&
            codeNode.tagName === 'code' &&
            hasClassName(codeNode, 'language-math')
          ) {
            const source = extractText(codeNode).trim();
            const rendered = katex.renderToString(source, {
              displayMode: true,
              throwOnError: false,
              strict: false
            });
            node.children[i] = {
              type: 'element',
              tagName: 'div',
              properties: { className: ['math-display'] },
              children: [{ type: 'raw', value: rendered }]
            };
            continue;
          }
        }

        // Inline math: <code class="language-math math-inline">...</code>
        if (
          child.type === 'element' &&
          child.tagName === 'code' &&
          hasClassName(child, 'language-math')
        ) {
          const source = extractText(child).trim();
          const displayMode = hasClassName(child, 'math-display');
          const rendered = katex.renderToString(source, {
            displayMode,
            throwOnError: false,
            strict: false
          });
          node.children[i] = { type: 'raw', value: rendered };
          continue;
        }

        walk(child);
      }
    }

    walk(tree);
  };
}

function rehypeMermaidPlaceholder() {
  return () => (tree: HastNode) => {
    function walk(node: HastNode) {
      if (!node.children) return;

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child.type === 'element' && child.tagName === 'pre' && child.children?.length === 1) {
          const codeNode = child.children[0];
          const classNames = Array.isArray(codeNode.properties?.className)
            ? (codeNode.properties.className as string[])
            : [];
          if (
            codeNode.type === 'element' &&
            codeNode.tagName === 'code' &&
            classNames.includes('language-mermaid')
          ) {
            const source = extractText(codeNode).trim();
            if (source) {
              child.properties ??= {};
              child.properties.className = ['mermaid-fallback'];
              node.children[i] = {
                type: 'element',
                tagName: 'div',
                properties: {
                  className: ['mermaid-diagram'],
                  dataMermaidSource: source
                },
                children: [child]
              };
              continue;
            }
          }
        }

        walk(child);
      }
    }

    walk(tree);
  };
}

const markdownProcessorWithMath = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeSanitize)
  .use(rehypeExtractToc())
  .use(rehypeKatexDirect())
  .use(rehypeGithubCallouts())
  .use(rehypeMermaidPlaceholder())
  .use(rehypeStringify, { allowDangerousHtml: true })
  .freeze();

const markdownProcessorPlain = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize)
  .use(rehypeExtractToc())
  .use(rehypeGithubCallouts())
  .use(rehypeMermaidPlaceholder())
  .use(rehypeStringify, { allowDangerousHtml: true })
  .freeze();

export const RENDER_VERSION = 'v2-client-shiki-pele';
export const D1_CACHE_MAX_ROWS = 500;

const MEMORY_CACHE_LIMIT = 64;
const memoryCache = new Map<string, RenderedMarkdown>();
const textEncoder = new TextEncoder();

function setMemoryCache(key: string, value: RenderedMarkdown) {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MEMORY_CACHE_LIMIT) {
    const oldest = memoryCache.keys().next().value;
    if (oldest !== undefined) memoryCache.delete(oldest);
  }
  memoryCache.set(key, value);
}

export async function computeRenderCacheKey(markdownContent: string): Promise<string> {
  const bytes = textEncoder.encode(`${RENDER_VERSION}\0${markdownContent}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${RENDER_VERSION}:${hex}`;
}

export async function renderMarkdown(markdownContent: string): Promise<RenderedMarkdown> {
  const processor = markdownContent.includes('$')
    ? markdownProcessorWithMath
    : markdownProcessorPlain;
  const file = await processor.process(markdownContent);

  return {
    html: String(file),
    toc: (file.data.toc as TocItem[] | undefined) ?? []
  };
}

export async function renderMarkdownCached(
  db: D1Database,
  markdownContent: string,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<CachedRenderedMarkdown> {
  const start = performance.now();
  const cacheKey = await computeRenderCacheKey(markdownContent);

  const memHit = memoryCache.get(cacheKey);
  if (memHit) {
    setMemoryCache(cacheKey, memHit);
    return { ...memHit, cache: 'mem', durationMs: performance.now() - start };
  }

  try {
    const cached = await db
      .prepare('SELECT html, toc FROM render_cache WHERE cache_key = ?')
      .bind(cacheKey)
      .first<{ html: string; toc: string }>();

    if (cached) {
      const parsed: RenderedMarkdown = {
        html: cached.html,
        toc: JSON.parse(cached.toc) as TocItem[]
      };
      setMemoryCache(cacheKey, parsed);
      return { ...parsed, cache: 'd1', durationMs: performance.now() - start };
    }
  } catch {
    // Fall through to live render if cache lookup fails
  }

  const rendered = await renderMarkdown(markdownContent);
  setMemoryCache(cacheKey, rendered);

  const persistPromise = db
    .batch([
      db
        .prepare(
          'INSERT OR REPLACE INTO render_cache (cache_key, html, toc, created_at) VALUES (?, ?, ?, ?)'
        )
        .bind(cacheKey, rendered.html, JSON.stringify(rendered.toc), new Date().toISOString()),
      db
        .prepare(
          `DELETE FROM render_cache
           WHERE cache_key NOT LIKE ?
              OR cache_key NOT IN (
                SELECT cache_key FROM render_cache ORDER BY created_at DESC LIMIT ?
              )`
        )
        .bind(`${RENDER_VERSION}:%`, D1_CACHE_MAX_ROWS)
    ])
    .catch(() => {});

  if (waitUntil) {
    waitUntil(persistPromise);
  } else {
    await persistPromise;
  }

  return { ...rendered, cache: 'miss', durationMs: performance.now() - start };
}

export async function clearRenderCache(db: D1Database): Promise<number> {
  memoryCache.clear();
  try {
    const res = await db.prepare('DELETE FROM render_cache').run();
    return Number(res.meta?.changes ?? 0);
  } catch {
    return 0;
  }
}
