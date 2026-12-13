import { getArtifact } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

const FALLBACK_THEME_STYLE = `<style data-art-theme-fallback>
  :root {
    color-scheme: light dark;
    --bg: #ffffff;
    --text: #18181b;
    --text-muted: #71717a;
    --border: #e4e4e7;
    --border-subtle: #f4f4f5;
    --border-quote: #d4d4d8;
    --surface: #f4f4f5;
    --surface-subtle: #fafafa;
    --link: #2563eb;
    --code-bg: #f4f4f5;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #0c0c0f;
      --text: #f4f4f5;
      --text-muted: #a1a1aa;
      --border: #27272a;
      --border-subtle: #1f1f23;
      --border-quote: #3f3f46;
      --surface: #18181b;
      --surface-subtle: #141417;
      --link: #60a5fa;
      --code-bg: #27272a;
    }
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    line-height: 1.5;
  }
</style>`;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStandaloneHtml(rawHtml: string, title: string): string {
  const trimmed = rawHtml.trim();
  const titleTag = /<title[\s>]/i.test(trimmed) ? '' : `<title>${escapeHtml(title)}</title>\n`;
  if (/<html[\s>]/i.test(trimmed)) {
    if (/<head[\s>]/i.test(trimmed)) {
      return trimmed.replace(/<head([^>]*)>/i, `<head$1>\n${titleTag}${FALLBACK_THEME_STYLE}`);
    }
    return trimmed.replace(
      /<html([^>]*)>/i,
      `<html$1>\n<head>\n${titleTag}${FALLBACK_THEME_STYLE}</head>`
    );
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
${FALLBACK_THEME_STYLE}
<style>body { padding: 1.25rem; }</style>
</head>
<body>
${trimmed}
</body>
</html>`;
}

export const GET: RequestHandler = async ({ params, url }) => {
  const db = getEnv().DB;
  if (!db) {
    return new Response('Missing Cloudflare D1 binding (DB).', { status: 500 });
  }

  const artifact = await getArtifact(db, params.id);
  if (!artifact || artifact.kind !== 'html') {
    return new Response(`HTML artifact "${params.id}" not found.`, { status: 404 });
  }

  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy':
      "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;",
    'x-content-type-options': 'nosniff'
  });

  if (url.searchParams.get('download') === '1') {
    const safeFilename = artifact.id.replace(/[^a-zA-Z0-9._-]/g, '-') || 'artifact';
    headers.set('content-disposition', `attachment; filename="${safeFilename}.html"`);
  }

  return new Response(buildStandaloneHtml(artifact.content, artifact.title), {
    status: 200,
    headers
  });
};
