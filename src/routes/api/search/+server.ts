import { json } from '@sveltejs/kit';
import { listArtifacts } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    return json({ error: 'Missing Cloudflare D1 binding (DB).' }, { status: 500 });
  }

  const query = url.searchParams.get('q')?.trim() || undefined;
  const artifacts = await listArtifacts(db, { query, limit: 10 });

  return json({ artifacts });
};
