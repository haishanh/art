import { MediaQuery } from 'svelte/reactivity';
import {
  APPEARANCE_COOKIE,
  ARTICLE_FONT_COOKIE,
  ARTICLE_WIDTH_COOKIE,
  DARK_THEME_COOKIE,
  DEFAULT_APPEARANCE,
  DEFAULT_ARTICLE_FONT,
  DEFAULT_ARTICLE_WIDTH,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEME_COOKIE,
  type AppearanceMode,
  type ArticleFont,
  type ArticleWidth,
  type DarkThemeId,
  type LightThemeId
} from './themes.ts';

export interface InitialThemePreferences {
  appearance: AppearanceMode;
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
  articleWidth: ArticleWidth;
  articleFont: ArticleFont;
}

const COOKIE_MAX_AGE = 31536000;

function writeCookie(name: string, value: string | null) {
  if (typeof document === 'undefined') return;
  if (value === null) {
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
  } else {
    document.cookie = `${name}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
  }
}

export class ThemePreferences {
  #getInitial: () => InitialThemePreferences;
  #darkMedia = new MediaQuery('(prefers-color-scheme: dark)');

  appearance: AppearanceMode;
  lightTheme: LightThemeId;
  darkTheme: DarkThemeId;
  articleWidth: ArticleWidth;
  articleFont: ArticleFont;
  effectiveMode: 'light' | 'dark';

  constructor(getInitial: () => InitialThemePreferences) {
    this.#getInitial = getInitial;
    this.appearance = $derived<AppearanceMode>(this.#getInitial().appearance);
    this.lightTheme = $derived<LightThemeId>(this.#getInitial().lightTheme);
    this.darkTheme = $derived<DarkThemeId>(this.#getInitial().darkTheme);
    this.articleWidth = $derived<ArticleWidth>(this.#getInitial().articleWidth);
    this.articleFont = $derived<ArticleFont>(this.#getInitial().articleFont);
    this.effectiveMode = $derived<'light' | 'dark'>(
      this.appearance === 'system' ? (this.#darkMedia.current ? 'dark' : 'light') : this.appearance
    );
  }

  setAppearance(next: AppearanceMode) {
    this.appearance = next;
    if (typeof document !== 'undefined') {
      if (next === DEFAULT_APPEARANCE) {
        delete document.documentElement.dataset.theme;
        writeCookie(APPEARANCE_COOKIE, null);
      } else {
        document.documentElement.dataset.theme = next;
        writeCookie(APPEARANCE_COOKIE, next);
      }
    }
  }

  cycleAppearance() {
    const next: AppearanceMode =
      this.appearance === 'system' ? 'light' : this.appearance === 'light' ? 'dark' : 'system';
    this.setAppearance(next);
  }

  setLightTheme(next: LightThemeId) {
    this.lightTheme = next;
    if (typeof document !== 'undefined') {
      if (next === DEFAULT_LIGHT_THEME) {
        delete document.documentElement.dataset.lightTheme;
        writeCookie(LIGHT_THEME_COOKIE, null);
      } else {
        document.documentElement.dataset.lightTheme = next;
        writeCookie(LIGHT_THEME_COOKIE, next);
      }
    }
  }

  setDarkTheme(next: DarkThemeId) {
    this.darkTheme = next;
    if (typeof document !== 'undefined') {
      if (next === DEFAULT_DARK_THEME) {
        delete document.documentElement.dataset.darkTheme;
        writeCookie(DARK_THEME_COOKIE, null);
      } else {
        document.documentElement.dataset.darkTheme = next;
        writeCookie(DARK_THEME_COOKIE, next);
      }
    }
  }

  setArticleWidth(next: ArticleWidth) {
    this.articleWidth = next;
    if (typeof document !== 'undefined') {
      if (next === DEFAULT_ARTICLE_WIDTH) {
        delete document.documentElement.dataset.articleWidth;
        writeCookie(ARTICLE_WIDTH_COOKIE, null);
      } else {
        document.documentElement.dataset.articleWidth = next;
        writeCookie(ARTICLE_WIDTH_COOKIE, next);
      }
    }
  }

  setArticleFont(next: ArticleFont) {
    this.articleFont = next;
    if (typeof document !== 'undefined') {
      if (next === DEFAULT_ARTICLE_FONT) {
        delete document.documentElement.dataset.articleFont;
        writeCookie(ARTICLE_FONT_COOKIE, null);
      } else {
        document.documentElement.dataset.articleFont = next;
        writeCookie(ARTICLE_FONT_COOKIE, next);
      }
    }
  }
}
