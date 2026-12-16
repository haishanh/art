import { error, fail, redirect } from '@sveltejs/kit';
import {
  getArtifact,
  getArtifactRevision,
  listArtifactRevisions,
  restoreArtifactRevision
} from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import { computeLineDiff } from '#lib/server/diff.ts';
import { renderMarkdownCached } from '#lib/server/markdown.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, platform }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const artifact = await getArtifact(db, params.id);
  if (!artifact) {
    error(404, `Artifact "${params.id}" not found.`);
  }

  const revisions = await listArtifactRevisions(db, params.id);
  const requestedRev = Number(url.searchParams.get('rev') ?? '');
  const selectedId =
    Number.isInteger(requestedRev) && revisions.some((r) => r.id === requestedRev)
      ? requestedRev
      : revisions[0]?.id;

  const selected =
    selectedId !== undefined ? await getArtifactRevision(db, params.id, selectedId) : null;

  const diff = selected ? computeLineDiff(selected.content, artifact.content) : null;
  const previewHtml = selected
    ? (
        await renderMarkdownCached(
          db,
          selected.content,
          platform?.ctx?.waitUntil?.bind(platform.ctx)
        )
      ).html
    : null;

  return {
    artifact: {
      id: artifact.id,
      title: artifact.title,
      tags: artifact.tags,
      updated_at: artifact.updated_at,
      content_length: artifact.content.length
    },
    revisions,
    selected,
    diff,
    previewHtml
  };
};

export const actions: Actions = {
  restore: async ({ params, request }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { error: 'Missing Cloudflare D1 binding (DB).' });
    }

    const formData = await request.formData();
    const revisionId = Number(formData.get('revision_id') ?? '');
    if (!Number.isInteger(revisionId) || revisionId <= 0) {
      return fail(400, { error: 'Invalid revision ID.' });
    }

    const restored = await restoreArtifactRevision(db, params.id, revisionId);
    if (!restored) {
      return fail(404, { error: 'Revision not found.' });
    }

    redirect(303, `/e/${encodeURIComponent(params.id)}`);
  }
};
