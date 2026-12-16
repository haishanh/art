import { error, fail } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { listShares, refreshArtifactShare, revokeShare } from '#lib/server/shares.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const shares = await listShares(db, url.origin);
  return { shares };
};

export const actions: Actions = {
  refreshShare: async ({ request, url }) => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const formData = await request.formData();
    const token = String(formData.get('token') ?? '').trim();
    const artifactId = String(formData.get('artifact_id') ?? '').trim();
    if (!token || !artifactId) {
      return fail(400, { error: 'Missing token or artifact_id.' });
    }

    try {
      await refreshArtifactShare(db, artifactId, token, url.origin);
      return { refreshed: token };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Failed to update share.' });
    }
  },

  revokeShare: async ({ request }) => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const formData = await request.formData();
    const token = String(formData.get('token') ?? '').trim();
    if (!token) return fail(400, { error: 'Missing token.' });

    await revokeShare(db, token);
    return { revoked: 'share' };
  }
};
