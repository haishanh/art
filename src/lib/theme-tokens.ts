export interface ThemeTokenSnapshot {
  colorScheme: 'light' | 'dark';
  tokens: Record<string, string>;
}

const TOKEN_NAMES = [
  '--bg',
  '--text',
  '--text-muted',
  '--border',
  '--border-subtle',
  '--border-quote',
  '--surface',
  '--surface-subtle',
  '--link',
  '--code-bg'
] as const;

export function readThemeTokens(): ThemeTokenSnapshot {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const tokens: Record<string, string> = {};

  for (const name of TOKEN_NAMES) {
    const val = styles.getPropertyValue(name).trim();
    if (val) tokens[name] = val;
  }

  const explicit = root.dataset.theme;
  const isDark =
    explicit === 'dark' ||
    (explicit !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return {
    colorScheme: isDark ? 'dark' : 'light',
    tokens
  };
}

export function observeThemeChanges(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-light-theme', 'data-dark-theme']
  });

  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener('change', onChange);

  return () => {
    observer.disconnect();
    mql.removeEventListener('change', onChange);
  };
}
