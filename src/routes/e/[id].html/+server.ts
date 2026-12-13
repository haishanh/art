import { getArtifact } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import { STANDALONE_HTML_CSP, buildStandaloneHtml } from '#lib/server/html-artifact.ts';
import { DEFAULT_APPEARANCE, DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME } from '#lib/themes.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url, locals }) => {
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
    'content-security-policy': STANDALONE_HTML_CSP,
    'x-content-type-options': 'nosniff'
  });

  if (url.searchParams.get('download') === '1') {
    const safeFilename = artifact.id.replace(/[^a-zA-Z0-9._-]/g, '-') || 'artifact';
    headers.set('content-disposition', `attachment; filename="${safeFilename}.html"`);
  }

  const html = buildStandaloneHtml(artifact.content, artifact.title, {
    theme: locals?.theme ?? DEFAULT_APPEARANCE,
    lightTheme: locals?.lightTheme ?? DEFAULT_LIGHT_THEME,
    darkTheme: locals?.darkTheme ?? DEFAULT_DARK_THEME
  });

  return new Response(html, { status: 200, headers });
};
