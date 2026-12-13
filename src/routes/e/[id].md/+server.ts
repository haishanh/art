import { getArtifact } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
  const db = getEnv().DB;
  if (!db) {
    return new Response('Missing Cloudflare D1 binding (DB).', { status: 500 });
  }

  const artifact = await getArtifact(db, params.id);
  if (!artifact || artifact.kind !== 'markdown') {
    return new Response(`Markdown artifact "${params.id}" not found.`, { status: 404 });
  }

  const headers = new Headers({
    'content-type': 'text/markdown; charset=utf-8',
    'x-content-type-options': 'nosniff'
  });

  if (url.searchParams.get('download') === '1') {
    const safeFilename = artifact.id.replace(/[^a-zA-Z0-9._-]/g, '-') || 'artifact';
    headers.set('content-disposition', `attachment; filename="${safeFilename}.md"`);
  }

  return new Response(artifact.content, { status: 200, headers });
};
