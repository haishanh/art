import { error, fail } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { clearRenderCache, D1_CACHE_MAX_ROWS, RENDER_VERSION } from '#lib/server/markdown.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const row = await db
    .prepare('SELECT COUNT(*) AS count FROM render_cache')
    .first<{ count: number }>()
    .catch(() => null);

  return {
    renderCacheRows: Number(row?.count ?? 0),
    maxRows: D1_CACHE_MAX_ROWS,
    renderVersion: RENDER_VERSION
  };
};

export const actions: Actions = {
  clearRenderCache: async () => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const cleared = await clearRenderCache(db);
    return { clearedCache: cleared };
  }
};
