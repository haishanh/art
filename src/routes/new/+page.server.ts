import { fail, redirect } from '@sveltejs/kit';
import { createArtifact } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions } from './$types';

function parseTagInput(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

export const actions: Actions = {
  default: async ({ request }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, {
        error: 'Missing Cloudflare D1 binding (DB).',
        title: '',
        id: '',
        tags: '',
        content: ''
      });
    }

    const formData = await request.formData();
    const title = String(formData.get('title') ?? '').trim();
    const id = String(formData.get('id') ?? '').trim();
    const tagsRaw = String(formData.get('tags') ?? '');
    const content = String(formData.get('content') ?? '');

    if (!title) {
      return fail(400, {
        error: 'Title is required.',
        title,
        id,
        tags: tagsRaw,
        content
      });
    }

    let createdId: string;
    try {
      const artifact = await createArtifact(db, {
        id: id || undefined,
        title,
        content,
        tags: parseTagInput(tagsRaw)
      });
      createdId = artifact.id;
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Failed to create artifact.',
        title,
        id,
        tags: tagsRaw,
        content
      });
    }

    redirect(303, `/e/${encodeURIComponent(createdId)}`);
  }
};
