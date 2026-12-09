import { error } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { renderMarkdown } from '#lib/server/markdown.ts';
import { getActiveShare, rewriteShareImagePaths } from '#lib/server/shares.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const share = await getActiveShare(db, params.token, url.origin);
  if (!share) {
    error(404, 'Shared snapshot not found or expired.');
  }

  const rewritten = rewriteShareImagePaths(share.content, share.token, share.image_keys);
  const { html, toc } = await renderMarkdown(rewritten);

  return {
    share: {
      title: share.title,
      tags: share.tags,
      created_at: share.created_at,
      expires_at: share.expires_at
    },
    html,
    toc
  };
};
