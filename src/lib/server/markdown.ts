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

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize)
  .use(rehypeShikiFromHighlighter, highlighter, {
    themes: {
      light: 'github-light-default',
      dark: 'github-dark-default'
    },
    fallbackLanguage: 'text'
  })
  .use(rehypeStringify);

export async function renderMarkdown(markdownContent: string): Promise<string> {
  const file = await processor.process(markdownContent);
  return String(file);
}
