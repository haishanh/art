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
