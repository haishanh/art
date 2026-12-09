import { getEnv } from '#lib/server/cf-env.ts';
import { getActiveShare } from '#lib/server/shares.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request }) => {
  const { DB: db, IMAGES: images } = getEnv();
  if (!db || !images) {
    return new Response('Missing storage bindings', { status: 500 });
  }

  const key = params.key;
  if (!key || key.includes('/') || key.includes('..')) {
    return new Response('Invalid image key', { status: 400 });
  }

  const share = await getActiveShare(db, params.token);
  if (!share || !share.image_keys.includes(key)) {
    return new Response('Image not found', { status: 404 });
  }

  const object = await images.get(key);
  if (!object) {
    return new Response('Image not found', { status: 404 });
  }

  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch && ifNoneMatch === object.httpEtag) {
    return new Response(null, {
      status: 304,
      headers: {
        etag: object.httpEtag,
        'cache-control': 'private, max-age=300'
      }
    });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has('content-type')) {
    headers.set('content-type', 'application/octet-stream');
  }
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, max-age=300');
  headers.set('x-content-type-options', 'nosniff');

  return new Response(object.body, { headers });
};
