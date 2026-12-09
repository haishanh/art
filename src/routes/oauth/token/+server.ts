import { exchangeAuthorizationCode, exchangeRefreshToken } from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

const headers = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
  pragma: 'no-cache',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization'
};

async function parseTokenParams(request: Request): Promise<Record<string, string>> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const json = (await request.json()) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  }

  const text = await request.text();
  const params = new URLSearchParams(text);
  const out: Record<string, string> = {};
  for (const [k, v] of params.entries()) {
    out[k] = v;
  }
  return out;
}

function oauthError(error: string, description: string, status = 400) {
  return new Response(JSON.stringify({ error, error_description: description }), {
    status,
    headers
  });
}

export const POST: RequestHandler = async ({ request }) => {
  const db = getEnv().DB;
  if (!db) {
    return oauthError('server_error', 'Missing DB binding.', 500);
  }

  let params: Record<string, string>;
  try {
    params = await parseTokenParams(request);
  } catch {
    return oauthError('invalid_request', 'Malformed token request body.');
  }

  const grantType = params.grant_type;

  if (grantType === 'authorization_code') {
    const { code, client_id, redirect_uri, code_verifier, resource } = params;
    if (!code || !client_id || !redirect_uri || !code_verifier) {
      return oauthError(
        'invalid_request',
        'Missing required parameters: code, client_id, redirect_uri, code_verifier.'
      );
    }

    try {
      const token = await exchangeAuthorizationCode(db, {
        code,
        client_id,
        redirect_uri,
        code_verifier,
        resource
      });
      return new Response(JSON.stringify(token), { status: 200, headers });
    } catch (err) {
      return oauthError(
        'invalid_grant',
        err instanceof Error ? err.message : 'Authorization code exchange failed.'
      );
    }
  }

  if (grantType === 'refresh_token') {
    const { refresh_token, client_id, resource } = params;
    if (!refresh_token) {
      return oauthError('invalid_request', 'Missing required parameter: refresh_token.');
    }

    try {
      const token = await exchangeRefreshToken(db, {
        refresh_token,
        client_id,
        resource
      });
      return new Response(JSON.stringify(token), { status: 200, headers });
    } catch (err) {
      return oauthError(
        'invalid_grant',
        err instanceof Error ? err.message : 'Refresh token exchange failed.'
      );
    }
  }

  return oauthError('unsupported_grant_type', `Unsupported grant_type "${grantType ?? ''}".`);
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers });
