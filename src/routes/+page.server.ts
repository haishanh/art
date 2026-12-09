import { error } from '@sveltejs/kit';
import { listArtifacts } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const query = url.searchParams.get('q')?.trim() ?? '';
  const tag = url.searchParams.get('tag')?.trim() ?? '';
  const artifacts = await listArtifacts(db, {
    query: query || undefined,
    tag: tag || undefined,
    limit: 200
  });
  return { artifacts, query, tag };
};
