import { error, fail, redirect } from '@sveltejs/kit';
import {
  SESSION_COOKIE_NAME,
  deleteOtherSessions,
  deleteSessionByHash,
  listActiveOAuthTokens,
  listActiveSessions,
  revokeTokenByHash,
  sha256Hex
} from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const currentToken = cookies.get(SESSION_COOKIE_NAME);
  const [tokens, sessions] = await Promise.all([
    listActiveOAuthTokens(db),
    listActiveSessions(db, currentToken)
  ]);

  return { tokens, sessions };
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
  },

  revokeSession: async ({ request, cookies }) => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const formData = await request.formData();
    const tokenHash = String(formData.get('token_hash') ?? '').trim();
    if (!tokenHash) return fail(400, { error: 'Missing token_hash.' });

    const currentToken = cookies.get(SESSION_COOKIE_NAME);
    const currentHash = currentToken ? await sha256Hex(currentToken) : null;

    await deleteSessionByHash(db, tokenHash);

    if (currentHash && tokenHash === currentHash) {
      cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
      redirect(303, '/login');
    }

    return { revoked: 'session' };
  },

  revokeOtherSessions: async ({ cookies }) => {
    const db = getEnv().DB;
    if (!db) return fail(500, { error: 'Missing DB binding.' });

    const currentToken = cookies.get(SESSION_COOKIE_NAME);
    await deleteOtherSessions(db, currentToken);
    return { revoked: 'other-sessions' };
  }
};
