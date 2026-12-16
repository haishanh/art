import type { HighlighterCore, LanguageInput } from 'shiki/core';

type LangLoader = () => Promise<{ default: LanguageInput }>;

const LANG_LOADERS: Record<string, LangLoader> = {
  bash: () => import('shiki/langs/bash.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  svelte: () => import('shiki/langs/svelte.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs')
};

const LANG_ALIASES: Record<string, string> = {
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  golang: 'go',
  htm: 'html',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  md: 'markdown',
  py: 'python',
  rs: 'rust',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  yml: 'yaml'
};

export function resolveLanguage(raw: string): string | null {
  const normalized = raw.trim().toLowerCase();
  const canonical = LANG_ALIASES[normalized] ?? normalized;
  return canonical in LANG_LOADERS ? canonical : null;
}

let highlighterPromise: Promise<HighlighterCore> | null = null;
const loadedLangs = new Set<string>();
const pendingLangs = new Map<string, Promise<void>>();

async function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, lightTheme, darkTheme] =
        await Promise.all([
          import('shiki/core'),
          import('shiki/engine/javascript'),
          import('shiki/themes/github-light-default.mjs'),
          import('shiki/themes/github-dark-default.mjs')
        ]);

      return createHighlighterCore({
        themes: [lightTheme.default, darkTheme.default],
        langs: [],
        engine: createJavaScriptRegexEngine({ forgiving: true })
      });
    })();
  }
  return highlighterPromise;
}

async function ensureLanguage(highlighter: HighlighterCore, lang: string): Promise<void> {
  if (loadedLangs.has(lang)) return;
  let pending = pendingLangs.get(lang);
  if (!pending) {
    const loader = LANG_LOADERS[lang];
    pending = loader()
      .then((mod) => highlighter.loadLanguage(mod.default))
      .then(() => {
        loadedLangs.add(lang);
      })
      .finally(() => {
        pendingLangs.delete(lang);
      });
    pendingLangs.set(lang, pending);
  }
  await pending;
}

export async function highlightCodeBlocks(
  container: HTMLElement,
  signal?: AbortSignal
): Promise<void> {
  const targets: Array<{ pre: HTMLPreElement; code: string; lang: string }> = [];

  for (const pre of container.querySelectorAll('pre')) {
    if (pre.classList.contains('shiki')) continue;
    const codeEl = pre.querySelector('code');
    if (!codeEl) continue;

    const match = /\blanguage-([\w-]+)\b/.exec(codeEl.className);
    if (!match) continue;

    const lang = resolveLanguage(match[1]);
    if (!lang) continue;

    const code = (codeEl.textContent ?? '').replace(/\n$/, '');
    targets.push({ pre, code, lang });
  }

  if (targets.length === 0) return;

  const highlighter = await getHighlighter();
  if (signal?.aborted) return;

  const uniqueLangs = [...new Set(targets.map((t) => t.lang))];
  await Promise.all(uniqueLangs.map((lang) => ensureLanguage(highlighter, lang)));
  if (signal?.aborted) return;

  const template = document.createElement('template');
  for (const { pre, code, lang } of targets) {
    if (!pre.isConnected) continue;
    const html = highlighter.codeToHtml(code, {
      lang,
      themes: {
        light: 'github-light-default',
        dark: 'github-dark-default'
      }
    });
    template.innerHTML = html;
    const highlightedPre = template.content.firstElementChild;
    if (!(highlightedPre instanceof HTMLPreElement)) continue;

    pre.className = highlightedPre.className;
    pre.style.cssText = highlightedPre.style.cssText;
    pre.innerHTML = highlightedPre.innerHTML;
  }
}
