import { getEnv } from '#lib/server/cf-env.ts';
import { STANDALONE_HTML_CSP, buildStandaloneHtml } from '#lib/server/html-artifact.ts';
import { getActiveShare, rewriteShareImagePaths } from '#lib/server/shares.ts';
import { DEFAULT_APPEARANCE, DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME } from '#lib/themes.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url, locals }) => {
  const db = getEnv().DB;
  if (!db) {
    return new Response('Missing Cloudflare D1 binding (DB).', { status: 500 });
  }

  const share = await getActiveShare(db, params.token, url.origin);
  if (!share || share.kind !== 'html') {
    return new Response('Shared HTML snapshot not found or expired.', { status: 404 });
  }

  const rewritten = rewriteShareImagePaths(share.content, share.token, share.image_keys);
  const html = buildStandaloneHtml(rewritten, share.title, {
    theme: locals?.theme ?? DEFAULT_APPEARANCE,
    lightTheme: locals?.lightTheme ?? DEFAULT_LIGHT_THEME,
    darkTheme: locals?.darkTheme ?? DEFAULT_DARK_THEME
  });

  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': STANDALONE_HTML_CSP,
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex, nofollow',
    'cache-control': 'private, no-store'
  });

  if (url.searchParams.get('download') === '1') {
    const slug =
      share.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64) || 'shared-artifact';
    headers.set('content-disposition', `attachment; filename="${slug}.html"`);
  }

  return new Response(html, { status: 200, headers });
};
