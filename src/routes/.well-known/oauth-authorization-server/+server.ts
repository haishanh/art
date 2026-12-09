import { OAUTH_METADATA_CORS_HEADERS, buildAuthorizationServerMetadata } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
  Response.json(buildAuthorizationServerMetadata(url.origin), {
    headers: OAUTH_METADATA_CORS_HEADERS
  });

export const OPTIONS: RequestHandler = () =>
  new Response(null, { status: 204, headers: OAUTH_METADATA_CORS_HEADERS });
