import { error } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { getArtifact } from '#lib/server/artifacts.ts';
import { renderMarkdown } from '#lib/server/markdown.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const artifact = await getArtifact(db, params.id);
  if (!artifact) {
    error(404, `Artifact "${params.id}" not found.`);
  }

  const { html, toc } = await renderMarkdown(artifact.content);

  return {
    artifact: {
      id: artifact.id,
      title: artifact.title,
      tags: artifact.tags,
      created_at: artifact.created_at,
      updated_at: artifact.updated_at
    },
    html,
    toc
  };
};
