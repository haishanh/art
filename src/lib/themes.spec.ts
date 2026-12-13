import { describe, expect, it } from 'vitest';
import {
  ARTICLE_FONT_OPTIONS,
  ARTICLE_WIDTH_OPTIONS,
  DARK_THEMES,
  DEFAULT_APPEARANCE,
  DEFAULT_ARTICLE_FONT,
  DEFAULT_ARTICLE_WIDTH,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEMES,
  parseAppearance,
  parseArticleFont,
  parseArticleWidth,
  parseDarkTheme,
  parseLightTheme
} from './themes.ts';

describe('theme parsers', () => {
  it('parses valid appearance modes and falls back to system', () => {
    expect(parseAppearance('light')).toBe('light');
    expect(parseAppearance('dark')).toBe('dark');
    expect(parseAppearance('system')).toBe('system');
    expect(parseAppearance(undefined)).toBe(DEFAULT_APPEARANCE);
    expect(parseAppearance('invalid')).toBe(DEFAULT_APPEARANCE);
  });

  it('parses valid light themes and falls back to paper', () => {
    for (const theme of LIGHT_THEMES) {
      expect(parseLightTheme(theme.id)).toBe(theme.id);
    }
    expect(parseLightTheme(undefined)).toBe(DEFAULT_LIGHT_THEME);
    expect(parseLightTheme('unknown')).toBe(DEFAULT_LIGHT_THEME);
  });

  it('parses valid dark themes including obsidian and slate and falls back to obsidian', () => {
    for (const theme of DARK_THEMES) {
      expect(parseDarkTheme(theme.id)).toBe(theme.id);
    }
    expect(DEFAULT_DARK_THEME).toBe('obsidian');
    expect(parseDarkTheme('slate')).toBe('slate');
    expect(parseDarkTheme('obsidian')).toBe('obsidian');
    expect(parseDarkTheme(undefined)).toBe(DEFAULT_DARK_THEME);
    expect(parseDarkTheme('unknown')).toBe(DEFAULT_DARK_THEME);
  });

  it('parses valid article widths and falls back to standard', () => {
    for (const option of ARTICLE_WIDTH_OPTIONS) {
      expect(parseArticleWidth(option.id)).toBe(option.id);
    }
    expect(DEFAULT_ARTICLE_WIDTH).toBe('standard');
    expect(parseArticleWidth(undefined)).toBe(DEFAULT_ARTICLE_WIDTH);
    expect(parseArticleWidth('huge')).toBe(DEFAULT_ARTICLE_WIDTH);
  });

  it('parses valid article fonts and falls back to ibm-plex-sans', () => {
    for (const option of ARTICLE_FONT_OPTIONS) {
      expect(parseArticleFont(option.id)).toBe(option.id);
    }
    expect(DEFAULT_ARTICLE_FONT).toBe('ibm-plex-sans');
    expect(parseArticleFont(undefined)).toBe(DEFAULT_ARTICLE_FONT);
    expect(parseArticleFont('comic-sans')).toBe(DEFAULT_ARTICLE_FONT);
  });
});
