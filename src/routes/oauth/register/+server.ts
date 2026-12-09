import { registerOAuthClient } from '#lib/server/auth.ts';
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
    return new Response(
      JSON.stringify({ error: 'server_error', error_description: 'Missing DB' }),
      {
        status: 500,
        headers: { 'content-type': 'application/json', ...corsHeaders }
      }
    );
  }

  let body: { client_name?: string; redirect_uris?: unknown };
  try {
    body = (await request.json()) as { client_name?: string; redirect_uris?: unknown };
  } catch {
    return new Response(
      JSON.stringify({ error: 'invalid_client_metadata', error_description: 'Invalid JSON body.' }),
      {
        status: 400,
        headers: { 'content-type': 'application/json', ...corsHeaders }
      }
    );
  }

  try {
    const client = await registerOAuthClient(db, body);
    return new Response(
      JSON.stringify({
        client_id: client.client_id,
        client_name: client.client_name,
        redirect_uris: client.redirect_uris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none'
      }),
      {
        status: 201,
        headers: { 'content-type': 'application/json', ...corsHeaders }
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'invalid_redirect_uri',
        error_description: err instanceof Error ? err.message : 'Invalid client metadata.'
      }),
      {
        status: 400,
        headers: { 'content-type': 'application/json', ...corsHeaders }
      }
    );
  }
};

export const OPTIONS: RequestHandler = () =>
  new Response(null, { status: 204, headers: corsHeaders });
