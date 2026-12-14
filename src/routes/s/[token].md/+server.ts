import { getEnv } from '#lib/server/cf-env.ts';
import { getActiveShare, rewriteShareImagePaths } from '#lib/server/shares.ts';
import type { RequestHandler } from './$types';

function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'shared-artifact';
}

export const GET: RequestHandler = async ({ params, url }) => {
  const db = getEnv().DB;
  if (!db) {
    return new Response('Missing Cloudflare D1 binding (DB).', { status: 500 });
  }

  const share = await getActiveShare(db, params.token, url.origin);
  if (!share || share.kind !== 'markdown') {
    return new Response('Shared markdown snapshot not found or expired.', { status: 404 });
  }

  const rewritten = rewriteShareImagePaths(share.content, share.token, share.image_keys);

  const headers = new Headers({
    'content-type': 'text/markdown; charset=utf-8',
    'content-security-policy': "default-src 'none'; sandbox",
    'x-content-type-options': 'nosniff',
    'x-robots-tag': 'noindex, nofollow',
    'cache-control': 'private, no-store'
  });

  if (url.searchParams.get('download') === '1') {
    headers.set('content-disposition', `attachment; filename="${slugifyFilename(share.title)}.md"`);
  }

  return new Response(rewritten, { status: 200, headers });
};
