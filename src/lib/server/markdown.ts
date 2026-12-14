import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import katex from 'katex';
import rehypeStringify from 'rehype-stringify';
import rehypeShikiFromHighlighter from '@shikijs/rehype/core';
import { render as renderPele } from 'pele';
import { createHighlighterCoreSync } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import githubDarkDefault from 'shiki/themes/github-dark-default.mjs';
import githubLightDefault from 'shiki/themes/github-light-default.mjs';
import bash from 'shiki/langs/bash.mjs';
import css from 'shiki/langs/css.mjs';
import diff from 'shiki/langs/diff.mjs';
import go from 'shiki/langs/go.mjs';
import html from 'shiki/langs/html.mjs';
import javascript from 'shiki/langs/javascript.mjs';
import json from 'shiki/langs/json.mjs';
import jsonc from 'shiki/langs/jsonc.mjs';
import jsx from 'shiki/langs/jsx.mjs';
import markdown from 'shiki/langs/markdown.mjs';
import python from 'shiki/langs/python.mjs';
import rust from 'shiki/langs/rust.mjs';
import sql from 'shiki/langs/sql.mjs';
import svelte from 'shiki/langs/svelte.mjs';
import toml from 'shiki/langs/toml.mjs';
import tsx from 'shiki/langs/tsx.mjs';
import typescript from 'shiki/langs/typescript.mjs';
import yaml from 'shiki/langs/yaml.mjs';

export interface TocItem {
  id: string;
  text: string;
  depth: number;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocItem[];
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

function rehypeMermaidPele() {
  return () => (tree: HastNode) => {
    let diagramIndex = 0;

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
              try {
                const { svg } = renderPele(source, { idPrefix: `pele-d${++diagramIndex}-` });
                node.children[i] = {
                  type: 'element',
                  tagName: 'div',
                  properties: {
                    className: ['mermaid-diagram'],
                    dataMermaidSource: source
                  },
                  children: [{ type: 'raw', value: svg }]
                };
                continue;
              } catch {
                // Fall back to regular code block if Mermaid syntax is invalid
              }
            }
          }
        }

        walk(child);
      }
    }

    walk(tree);
  };
}

let markdownProcessor: ReturnType<typeof createMarkdownProcessor> | null = null;

function createMarkdownProcessor() {
  const highlighter = createHighlighterCoreSync({
    themes: [githubLightDefault, githubDarkDefault],
    langs: [
      bash,
      css,
      diff,
      go,
      html,
      javascript,
      json,
      jsonc,
      jsx,
      markdown,
      python,
      rust,
      sql,
      svelte,
      toml,
      tsx,
      typescript,
      yaml
    ],
    engine: createJavaScriptRegexEngine({ forgiving: true })
  });

  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(rehypeSanitize)
    .use(rehypeExtractToc())
    .use(rehypeKatexDirect())
    .use(rehypeGithubCallouts())
    .use(rehypeMermaidPele())
    .use(rehypeShikiFromHighlighter, highlighter, {
      themes: {
        light: 'github-light-default',
        dark: 'github-dark-default'
      },
      fallbackLanguage: 'text'
    })
    .use(rehypeStringify, { allowDangerousHtml: true })
    .freeze();
}

export async function renderMarkdown(markdownContent: string): Promise<RenderedMarkdown> {
  markdownProcessor ??= createMarkdownProcessor();
  const file = await markdownProcessor.process(markdownContent);

  return {
    html: String(file),
    toc: (file.data.toc as TocItem[] | undefined) ?? []
  };
}
