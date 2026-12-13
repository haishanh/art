export type ArtifactKind = 'markdown' | 'html';

export const ARTIFACT_KINDS = ['markdown', 'html'] as const;

export function parseArtifactKind(raw: string | undefined | null): ArtifactKind {
  return raw === 'html' ? 'html' : 'markdown';
}

const STYLE_OR_SCRIPT_RE = /<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const COMMENT_RE = /<!--[\s\S]*?-->/g;
const TAG_RE = /<[^>]+>/g;

export function extractHtmlSearchText(html: string): string {
  return html
    .replace(COMMENT_RE, ' ')
    .replace(STYLE_OR_SCRIPT_RE, ' ')
    .replace(TAG_RE, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
