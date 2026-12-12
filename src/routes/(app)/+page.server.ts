import { error } from '@sveltejs/kit';
import { countArtifacts, listArtifacts } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

export const _PAGE_SIZE = 25;

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const query = url.searchParams.get('q')?.trim() ?? '';
  const tag = url.searchParams.get('tag')?.trim() ?? '';
  const rawPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const filter = {
    query: query || undefined,
    tag: tag || undefined
  };

  const [total, initialArtifacts] = await Promise.all([
    countArtifacts(db, filter),
    listArtifacts(db, {
      ...filter,
      limit: _PAGE_SIZE,
      offset: (requestedPage - 1) * _PAGE_SIZE
    })
  ]);
  const totalPages = Math.max(1, Math.ceil(total / _PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const artifacts =
    page === requestedPage
      ? initialArtifacts
      : await listArtifacts(db, {
          ...filter,
          limit: _PAGE_SIZE,
          offset: (page - 1) * _PAGE_SIZE
        });

  return { artifacts, query, tag, page, pageSize: _PAGE_SIZE, total, totalPages };
};
