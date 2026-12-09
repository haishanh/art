import { isValidImageKey, serveR2Image } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import { getActiveShare } from '#lib/server/shares.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request }) => {
  const { DB: db, IMAGES: images } = getEnv();
  if (!db || !images) {
    return new Response('Missing storage bindings', { status: 500 });
  }

  const key = params.key;
  if (!isValidImageKey(key)) {
    return new Response('Invalid image key', { status: 400 });
  }

  const share = await getActiveShare(db, params.token);
  if (!share || !share.image_keys.includes(key)) {
    return new Response('Image not found', { status: 404 });
  }

  return serveR2Image(images, key, request, 'private, max-age=300');
};
