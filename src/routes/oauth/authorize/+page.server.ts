import { error, redirect } from '@sveltejs/kit';
import {
  SUPPORTED_SCOPES,
  createAuthorizationCode,
  isAllowedResource,
  isRedirectUriAllowedForClient,
  resolveOAuthClient
} from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions, PageServerLoad } from './$types';

interface AuthorizeParams {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  state: string;
  scope: string;
  resource: string;
}

async function validateAuthorizeParams(
  db: D1Database,
  origin: string,
  get: (name: string) => string | null
): Promise<{
  clientName: string;
  logoUri: string | null;
  clientUri: string | null;
  params: AuthorizeParams;
}> {
  const response_type = get('response_type') ?? '';
  const client_id = get('client_id') ?? '';
  const redirect_uri = get('redirect_uri') ?? '';
  const code_challenge = get('code_challenge') ?? '';
  const code_challenge_method = get('code_challenge_method') ?? '';
  const state = get('state') ?? '';
  const resource = get('resource') ?? '';
  const requestedScope = (get('scope') ?? '').trim();

  if (response_type !== 'code') {
    error(400, 'Unsupported response_type. Expected "code".');
  }

  if (!client_id || !redirect_uri) {
    error(400, 'Missing client_id or redirect_uri.');
  }

  const client = await resolveOAuthClient(db, client_id);
  if (!client) {
    error(400, 'Unknown OAuth client.');
  }

  if (!isRedirectUriAllowedForClient(redirect_uri, client.redirect_uris)) {
    error(400, 'redirect_uri is not registered for this client.');
  }

  if (!code_challenge || code_challenge_method !== 'S256') {
    error(400, 'PKCE with code_challenge_method=S256 is required.');
  }

  if (resource && !isAllowedResource(resource, origin)) {
    error(400, 'Invalid resource parameter.');
  }

  const scope = requestedScope || SUPPORTED_SCOPES.join(' ');

  return {
    clientName: client.client_name,
    logoUri: client.logo_uri ?? null,
    clientUri: client.client_uri ?? null,
    params: {
      client_id,
      redirect_uri,
      code_challenge,
      code_challenge_method,
      state,
      scope,
      resource
    }
  };
}

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing DB binding.');
  }

  const { clientName, logoUri, clientUri, params } = await validateAuthorizeParams(
    db,
    url.origin,
    (k) => url.searchParams.get(k)
  );

  return {
    clientName,
    logoUri,
    clientUri,
    params,
    scopes: params.scope.split(/\s+/).filter(Boolean)
  };
};

export const actions: Actions = {
  default: async ({ request, url }) => {
    const db = getEnv().DB;
    if (!db) {
      error(500, 'Missing DB binding.');
    }

    const formData = await request.formData();
    const decision = String(formData.get('decision') ?? 'deny');

    const { params } = await validateAuthorizeParams(db, url.origin, (k) => {
      const val = formData.get(k);
      return typeof val === 'string' ? val : null;
    });

    const target = new URL(params.redirect_uri);
    if (params.state) {
      target.searchParams.set('state', params.state);
    }

    if (decision !== 'approve') {
      target.searchParams.set('error', 'access_denied');
      target.searchParams.set('error_description', 'The user denied the authorization request.');
      redirect(302, target.toString(), { external: true });
    }

    const code = await createAuthorizationCode(db, {
      client_id: params.client_id,
      redirect_uri: params.redirect_uri,
      code_challenge: params.code_challenge,
      code_challenge_method: params.code_challenge_method,
      resource: params.resource || null,
      scope: params.scope
    });

    target.searchParams.set('code', code);
    redirect(302, target.toString(), { external: true });
  }
};
