import { error, fail } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { clearRenderCache } from '#lib/server/markdown.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const statsBatch = await db
    .batch([
      db.prepare('SELECT COUNT(*) AS count FROM artifacts'),
      db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM images'),
      db.prepare('SELECT COUNT(*) AS count FROM render_cache')
    ])
    .catch(() => null);

  const artifactRow = statsBatch?.[0]?.results?.[0] as { count?: number } | undefined;
  const imageRow = statsBatch?.[1]?.results?.[0] as { count?: number; bytes?: number } | undefined;
  const cacheRow = statsBatch?.[2]?.results?.[0] as { count?: number } | undefined;

  return {
    stats: {
      artifacts: Number(artifactRow?.count ?? 0),
      images: Number(imageRow?.count ?? 0),
      imageBytes: Number(imageRow?.bytes ?? 0),
      renderCacheRows: Number(cacheRow?.count ?? 0)
    }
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
