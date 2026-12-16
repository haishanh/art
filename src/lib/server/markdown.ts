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

// Crisp 16x16 Lucide-style stroke icons matching GitHub callout semantics
const CALLOUT_ICONS: Record<string, string> = {
  note: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
  tip: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>',
  important:
    '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v2"/><path d="M12 13h.01"/></svg>',
  warning:
    '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
  caution:
    '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16h.01"/><path d="M12 8v4"/><path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z"/></svg>'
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
