import { error } from '@sveltejs/kit';
import { listArtifacts } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const artifacts = await listArtifacts(db, { limit: 200 });
  return { artifacts };
};
