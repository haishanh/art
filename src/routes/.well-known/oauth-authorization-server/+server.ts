import { buildAuthorizationServerMetadata } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
  'cache-control': 'public, max-age=300'
};

export const GET: RequestHandler = ({ url }) => {
  return new Response(JSON.stringify(buildAuthorizationServerMetadata(url.origin)), {
    headers: {
      'content-type': 'application/json',
      ...corsHeaders
    }
  });
};

export const OPTIONS: RequestHandler = () =>
  new Response(null, { status: 204, headers: corsHeaders });
