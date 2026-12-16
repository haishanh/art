import { serveR2Image } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request }) => {
  const images = getEnv().IMAGES;
  if (!images) {
    return new Response('Missing IMAGES R2 binding', { status: 500 });
  }

  return serveR2Image(images, params.key, request, 'private, max-age=31536000, immutable');
};
