export type AppearanceMode = 'system' | 'light' | 'dark';
export type LightThemeId = 'paper' | 'warm' | 'alabaster' | 'sage';
export type DarkThemeId = 'slate' | 'obsidian' | 'dusk' | 'espresso';
export type ArticleWidth = 'standard' | 'wide' | 'full';
export type ArticleFont = 'ibm-plex-sans' | 'inter' | 'newsreader' | 'literata' | 'system' | 'mono';

export interface ArticleWidthOption {
  id: ArticleWidth;
  name: string;
  description: string;
}

export interface ArticleFontOption {
  id: ArticleFont;
  name: string;
  category: string;
  fontFamily: string;
}

export interface ThemeOption<T extends string = string> {
  id: T;
  name: string;
  preview: {
    bg: string;
    border: string;
    accent: string;
    text: string;
  };
}

export const APPEARANCE_COOKIE = 'theme';
export const LIGHT_THEME_COOKIE = 'theme_light';
export const DARK_THEME_COOKIE = 'theme_dark';
export const ARTICLE_WIDTH_COOKIE = 'article_width';
export const ARTICLE_FONT_COOKIE = 'article_font';

export const DEFAULT_APPEARANCE: AppearanceMode = 'system';
export const DEFAULT_LIGHT_THEME: LightThemeId = 'paper';
export const DEFAULT_DARK_THEME: DarkThemeId = 'obsidian';
export const DEFAULT_ARTICLE_WIDTH: ArticleWidth = 'standard';
export const DEFAULT_ARTICLE_FONT: ArticleFont = 'ibm-plex-sans';

export const ARTICLE_WIDTH_OPTIONS: readonly ArticleWidthOption[] = [
  { id: 'standard', name: 'Standard', description: '860px reading column' },
  { id: 'wide', name: 'Wide', description: '1100px for code & tables' },
  { id: 'full', name: 'Full', description: 'Stretches to screen edges' }
];

export const ARTICLE_FONT_OPTIONS: readonly ArticleFontOption[] = [
  {
    id: 'ibm-plex-sans',
    name: 'IBM Plex Sans',
    category: 'Sans',
    fontFamily: "'IBM Plex Sans Variable', system-ui, sans-serif"
  },
  {
    id: 'inter',
    name: 'Inter',
    category: 'Sans',
    fontFamily: "'Inter Variable', system-ui, sans-serif"
  },
  {
    id: 'newsreader',
    name: 'Newsreader',
    category: 'Serif',
    fontFamily: "'Newsreader Variable', Georgia, serif"
  },
  {
    id: 'literata',
    name: 'Literata',
    category: 'Serif',
    fontFamily: "'Literata Variable', Georgia, serif"
  },
  {
    id: 'system',
    name: 'System',
    category: 'Native',
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  },
  {
    id: 'mono',
    name: 'JetBrains Mono',
    category: 'Mono',
    fontFamily:
      "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  }
];

export const APPEARANCE_OPTIONS: readonly { value: AppearanceMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' }
];

export const LIGHT_THEMES: readonly ThemeOption<LightThemeId>[] = [
  {
    id: 'paper',
    name: 'Paper',
    preview: {
      bg: '#ffffff',
      border: '#e4e4e7',
      accent: '#2563eb',
      text: '#18181b'
    }
  },
  {
    id: 'warm',
    name: 'Warm',
    preview: {
      bg: '#f8f4ec',
      border: '#e2d8c5',
      accent: '#b45309',
      text: '#2c241b'
    }
  },
  {
    id: 'alabaster',
    name: 'Alabaster',
    preview: {
      bg: '#f4f6f8',
      border: '#d6dee6',
      accent: '#0284c7',
      text: '#1e242b'
    }
  },
  {
    id: 'sage',
    name: 'Sage',
    preview: {
      bg: '#f4f7f4',
      border: '#d2dfd4',
      accent: '#15803d',
      text: '#1c261f'
    }
  }
];

export const DARK_THEMES: readonly ThemeOption<DarkThemeId>[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    preview: {
      bg: '#0c0c0f',
      border: '#27272a',
      accent: '#60a5fa',
      text: '#f4f4f5'
    }
  },
  {
    id: 'slate',
    name: 'Slate',
    preview: {
      bg: '#191c1e',
      border: '#2f353a',
      accent: '#60a5fa',
      text: '#f4f4f5'
    }
  },
  {
    id: 'dusk',
    name: 'Dusk',
    preview: {
      bg: '#151926',
      border: '#2d354f',
      accent: '#818cf8',
      text: '#e6ebf5'
    }
  },
  {
    id: 'espresso',
    name: 'Espresso',
    preview: {
      bg: '#1c1917',
      border: '#3b3532',
      accent: '#f59e0b',
      text: '#f5f0eb'
    }
  }
];

const LIGHT_THEME_IDS = new Set<string>(LIGHT_THEMES.map((t) => t.id));
const DARK_THEME_IDS = new Set<string>(DARK_THEMES.map((t) => t.id));
const ARTICLE_WIDTH_IDS = new Set<string>(ARTICLE_WIDTH_OPTIONS.map((w) => w.id));
const ARTICLE_FONT_IDS = new Set<string>(ARTICLE_FONT_OPTIONS.map((f) => f.id));

export function parseAppearance(raw: string | undefined): AppearanceMode {
  return raw === 'light' || raw === 'dark' ? raw : DEFAULT_APPEARANCE;
}

export function parseLightTheme(raw: string | undefined): LightThemeId {
  return raw && LIGHT_THEME_IDS.has(raw) ? (raw as LightThemeId) : DEFAULT_LIGHT_THEME;
}

export function parseDarkTheme(raw: string | undefined): DarkThemeId {
  return raw && DARK_THEME_IDS.has(raw) ? (raw as DarkThemeId) : DEFAULT_DARK_THEME;
}

export function parseArticleWidth(raw: string | undefined): ArticleWidth {
  return raw && ARTICLE_WIDTH_IDS.has(raw) ? (raw as ArticleWidth) : DEFAULT_ARTICLE_WIDTH;
}

export function parseArticleFont(raw: string | undefined): ArticleFont {
  return raw && ARTICLE_FONT_IDS.has(raw) ? (raw as ArticleFont) : DEFAULT_ARTICLE_FONT;
}

export const LIGHT_THEME_TOKENS: Record<LightThemeId, Record<string, string>> = {
  paper: {
    '--bg': '#ffffff',
    '--text': '#18181b',
    '--text-muted': '#71717a',
    '--border': '#e4e4e7',
    '--border-subtle': '#f4f4f5',
    '--border-quote': '#d4d4d8',
    '--surface': '#f4f4f5',
    '--surface-subtle': '#fafafa',
    '--link': '#2563eb',
    '--code-bg': '#f4f4f5'
  },
  warm: {
    '--bg': '#f8f4ec',
    '--text': '#2c241b',
    '--text-muted': '#786a58',
    '--border': '#e2d8c5',
    '--border-subtle': '#efe8db',
    '--border-quote': '#cfc1a9',
    '--surface': '#efe8db',
    '--surface-subtle': '#f4efe4',
    '--link': '#b45309',
    '--code-bg': '#ede5d6'
  },
  alabaster: {
    '--bg': '#f4f6f8',
    '--text': '#1e242b',
    '--text-muted': '#5f6c7b',
    '--border': '#d6dee6',
    '--border-subtle': '#e8edf2',
    '--border-quote': '#bcc8d4',
    '--surface': '#e8edf2',
    '--surface-subtle': '#eef2f6',
    '--link': '#0284c7',
    '--code-bg': '#e5ebf1'
  },
  sage: {
    '--bg': '#f4f7f4',
    '--text': '#1c261f',
    '--text-muted': '#58695d',
    '--border': '#d2dfd4',
    '--border-subtle': '#e6efe7',
    '--border-quote': '#b7c9ba',
    '--surface': '#e7efe8',
    '--surface-subtle': '#eef4ef',
    '--link': '#15803d',
    '--code-bg': '#e4ede5'
  }
};

export const DARK_THEME_TOKENS: Record<DarkThemeId, Record<string, string>> = {
  obsidian: {
    '--bg': '#0c0c0f',
    '--text': '#f4f4f5',
    '--text-muted': '#a1a1aa',
    '--border': '#27272a',
    '--border-subtle': '#1f1f23',
    '--border-quote': '#3f3f46',
    '--surface': '#18181b',
    '--surface-subtle': '#141417',
    '--link': '#60a5fa',
    '--code-bg': '#27272a'
  },
  slate: {
    '--bg': '#191c1e',
    '--text': '#f4f4f5',
    '--text-muted': '#a1a1aa',
    '--border': '#2f353a',
    '--border-subtle': '#252a2e',
    '--border-quote': '#424a51',
    '--surface': '#262b2f',
    '--surface-subtle': '#202427',
    '--link': '#60a5fa',
    '--code-bg': '#262b2f'
  },
  dusk: {
    '--bg': '#151926',
    '--text': '#e6ebf5',
    '--text-muted': '#94a0b8',
    '--border': '#2d354f',
    '--border-subtle': '#232a40',
    '--border-quote': '#424d70',
    '--surface': '#1f2538',
    '--surface-subtle': '#1a2030',
    '--link': '#818cf8',
    '--code-bg': '#232a40'
  },
  espresso: {
    '--bg': '#1c1917',
    '--text': '#f5f0eb',
    '--text-muted': '#a89f96',
    '--border': '#3b3532',
    '--border-subtle': '#2e2926',
    '--border-quote': '#524a45',
    '--surface': '#292524',
    '--surface-subtle': '#231f1d',
    '--link': '#f59e0b',
    '--code-bg': '#2c2725'
  }
};
