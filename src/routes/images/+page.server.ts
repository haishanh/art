import { error, fail } from '@sveltejs/kit';
import {
  cleanupOrphanImages,
  deleteImage,
  findOrphanImages,
  listImages
} from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const [images, orphans] = await Promise.all([
    listImages(db, url.origin, { limit: 200 }),
    findOrphanImages(db, url.origin)
  ]);

  const orphanKeys = new Set(orphans.map((o) => o.key));

  return {
    images: images.map((img) => ({
      ...img,
      is_orphan: orphanKeys.has(img.key)
    })),
    orphanCount: orphans.length
  };
};

export const actions: Actions = {
  deleteImage: async ({ request }) => {
    const { DB: db, IMAGES: images } = getEnv();
    if (!db || !images) {
      return fail(500, { error: 'Missing Cloudflare bindings (DB or IMAGES).' });
    }

    const formData = await request.formData();
    const key = String(formData.get('key') ?? '').trim();
    if (!key) {
      return fail(400, { error: 'Missing image key.' });
    }

    await deleteImage(db, images, key);
    return { deleted: key };
  },

  cleanupOrphans: async ({ url }) => {
    const { DB: db, IMAGES: images } = getEnv();
    if (!db || !images) {
      return fail(500, { error: 'Missing Cloudflare bindings (DB or IMAGES).' });
    }

    const result = await cleanupOrphanImages(db, images, url.origin, { dryRun: false });
    return { cleanedCount: result.count };
  }
};
