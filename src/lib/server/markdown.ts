import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import rehypeShikiFromHighlighter from '@shikijs/rehype/core';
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

function rehypeExtractToc(toc: TocItem[]) {
  return () => (tree: HastNode) => {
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
  };
}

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

export async function renderMarkdown(markdownContent: string): Promise<RenderedMarkdown> {
  const toc: TocItem[] = [];

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSanitize)
    .use(rehypeExtractToc(toc))
    .use(rehypeShikiFromHighlighter, highlighter, {
      themes: {
        light: 'github-light-default',
        dark: 'github-dark-default'
      },
      fallbackLanguage: 'text'
    })
    .use(rehypeStringify)
    .process(markdownContent);

  return {
    html: String(file),
    toc
  };
}
