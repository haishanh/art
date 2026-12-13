import {
  DARK_THEME_TOKENS,
  LIGHT_THEME_TOKENS,
  type AppearanceMode,
  type DarkThemeId,
  type LightThemeId
} from '#lib/themes.ts';

export const STANDALONE_HTML_CSP =
  "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTokens(tokens: Record<string, string>): string {
  return Object.entries(tokens)
    .map(([k, v]) => `${k}: ${v};`)
    .join(' ');
}

function buildThemeStyle(prefs: {
  theme: AppearanceMode;
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
}): string {
  const lightCss = formatTokens(LIGHT_THEME_TOKENS[prefs.lightTheme]);
  const darkCss = formatTokens(DARK_THEME_TOKENS[prefs.darkTheme]);

  const themeRules =
    prefs.theme === 'dark'
      ? `:root { color-scheme: dark; ${darkCss} }`
      : prefs.theme === 'light'
        ? `:root { color-scheme: light; ${lightCss} }`
        : `:root { color-scheme: light dark; ${lightCss} }
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: dark; ${darkCss} }
  }`;

  return `<style data-art-theme-fallback>
  ${themeRules}
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    line-height: 1.5;
  }
</style>`;
}

export function buildStandaloneHtml(
  rawHtml: string,
  title: string,
  prefs: {
    theme: AppearanceMode;
    lightTheme: LightThemeId;
    darkTheme: DarkThemeId;
  }
): string {
  const trimmed = rawHtml.trim();
  const titleTag = /<title[\s>]/i.test(trimmed) ? '' : `<title>${escapeHtml(title)}</title>\n`;
  const themeStyle = buildThemeStyle(prefs);

  if (/<html[\s>]/i.test(trimmed)) {
    if (/<head[\s>]/i.test(trimmed)) {
      return trimmed.replace(/<head([^>]*)>/i, `<head$1>\n${titleTag}${themeStyle}`);
    }
    return trimmed.replace(/<html([^>]*)>/i, `<html$1>\n<head>\n${titleTag}${themeStyle}</head>`);
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${titleTag}${themeStyle}
<style>body { padding: 1.25rem; }</style>
</head>
<body>
${trimmed}
</body>
</html>`;
}
