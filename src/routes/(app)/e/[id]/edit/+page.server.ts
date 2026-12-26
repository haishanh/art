import { error, fail, redirect } from '@sveltejs/kit';
import {
  deleteArtifact,
  getArtifact,
  parseTagInput,
  updateArtifact
} from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import { countActiveSharesForArtifact } from '#lib/server/shares.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const artifact = await getArtifact(db, params.id);
  if (!artifact) {
    error(404, `Artifact "${params.id}" not found.`);
  }

  const activeShareCount = await countActiveSharesForArtifact(db, artifact.id);

  return { artifact, activeShareCount };
};

export const actions: Actions = {
  save: async ({ params, request }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { error: 'Missing Cloudflare D1 binding (DB).' });
    }

    const formData = await request.formData();
    const title = String(formData.get('title') ?? '').trim();
    const tagsRaw = String(formData.get('tags') ?? '');
    const content = String(formData.get('content') ?? '');

    if (!title) {
      return fail(400, {
        error: 'Title is required.',
        title,
        tags: tagsRaw,
        content
      });
    }

    const updated = await updateArtifact(db, params.id, {
      title,
      content,
      tags: parseTagInput(tagsRaw)
    });

    if (!updated) {
      error(404, `Artifact "${params.id}" not found.`);
    }

    redirect(303, `/e/${encodeURIComponent(params.id)}`);
  },

  delete: async ({ params, request }) => {
    const { DB: db, IMAGES: images } = getEnv();
    if (!db || !images) {
      return fail(500, { error: 'Missing Cloudflare bindings (DB or IMAGES).' });
    }

    const formData = await request.formData();
    const deleteImages = formData.get('delete_images') === 'on';
    const revokeShares = formData.get('revoke_shares') === 'on';

    const result = await deleteArtifact(db, images, params.id, { deleteImages, revokeShares });
    if (!result.deleted) {
      error(404, `Artifact "${params.id}" not found.`);
    }

    redirect(303, '/');
  }
};
