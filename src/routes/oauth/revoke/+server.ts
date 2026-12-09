import { revokeToken } from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type'
};

export const POST: RequestHandler = async ({ request }) => {
  const db = getEnv().DB;
  if (!db) {
    return new Response(null, { status: 500, headers: corsHeaders });
  }

  let token = '';
  const contentType = request.headers.get('content-type') ?? '';
  try {
    if (contentType.includes('application/json')) {
      const body = (await request.json()) as { token?: unknown };
      if (typeof body.token === 'string') token = body.token;
    } else {
      const params = new URLSearchParams(await request.text());
      token = params.get('token') ?? '';
    }
  } catch {
    return new Response(null, { status: 400, headers: corsHeaders });
  }

  if (token) {
    await revokeToken(db, token);
  }

  return new Response(null, { status: 200, headers: corsHeaders });
};

export const OPTIONS: RequestHandler = () =>
  new Response(null, { status: 204, headers: corsHeaders });
