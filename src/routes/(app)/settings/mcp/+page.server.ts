import { error, fail } from '@sveltejs/kit';
import { listActiveOAuthTokens, revokeTokenByHash } from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const tokens = await listActiveOAuthTokens(db);
  return {
    mcpEndpoint: `${url.origin}/mcp`,
    tokens
  };
};

export const actions: Actions = {
  revokeToken: async ({ request }) => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const formData = await request.formData();
    const tokenHash = String(formData.get('token_hash') ?? '').trim();
    if (!tokenHash) return fail(400, { error: 'Missing token_hash.' });

    await revokeTokenByHash(db, tokenHash);
    return { revoked: 'token' };
  }
};
