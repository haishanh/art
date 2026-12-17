import { error } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { renderMarkdownCached } from '#lib/server/markdown.ts';
import {
  getActiveShare,
  isLikelyBotUserAgent,
  recordShareView,
  rewriteShareImagePaths
} from '#lib/server/shares.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({
  params,
  url,
  request,
  locals,
  platform,
  setHeaders
}) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const share = await getActiveShare(db, params.token, url.origin);
  if (!share) {
    error(404, 'Shared snapshot not found or expired.');
  }

  if (!locals.authenticated && !isLikelyBotUserAgent(request.headers.get('user-agent'))) {
    const trackPromise = recordShareView(db, share.token).catch(() => {});
    if (platform?.ctx?.waitUntil) {
      platform.ctx.waitUntil(trackPromise);
    } else {
      await trackPromise;
    }
  }

  const rewritten = rewriteShareImagePaths(share.content, share.token, share.image_keys);
  const rendered =
    share.kind === 'html'
      ? {
          html: undefined,
          htmlArtifact: {
            source: rewritten,
            title: share.title,
            openHref: `/s/${encodeURIComponent(share.token)}.html`
          },
          toc: [],
          timing: undefined as string | undefined
        }
      : await renderMarkdownCached(
          db,
          rewritten,
          platform?.ctx?.waitUntil?.bind(platform.ctx)
        ).then((r) => ({
          html: r.html,
          htmlArtifact: undefined,
          toc: r.toc,
          timing: `render;desc="${r.cache}";dur=${r.durationMs.toFixed(1)}`
        }));

  if (locals?.authenticated && rendered.timing) {
    setHeaders({ 'Server-Timing': rendered.timing });
  }

  return {
    share: {
      token: share.token,
      title: share.title,
      kind: share.kind,
      created_at: share.created_at,
      expires_at: share.expires_at
    },
    sourceHref:
      locals.authenticated && share.artifact_id
        ? `/e/${encodeURIComponent(share.artifact_id)}`
        : undefined,
    html: rendered.html,
    htmlArtifact: rendered.htmlArtifact,
    toc: rendered.toc
  };
};
