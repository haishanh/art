import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createTestEnv } from '../../routes/mcp/test-env';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket; ADMIN_PASSWORD?: string } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import {
  SESSION_COOKIE_NAME,
  buildAuthorizationServerMetadata,
  buildProtectedResourceMetadata,
  createAuthorizationCode,
  createSession,
  deleteOtherSessions,
  deleteSession,
  deleteSessionByHash,
  exchangeAuthorizationCode,
  exchangeRefreshToken,
  isRedirectUriAllowedForClient,
  listActiveOAuthTokens,
  listActiveSessions,
  pruneExpiredAuthRows,
  registerOAuthClient,
  resolveOAuthClient,
  revokeToken,
  revokeTokenByHash,
  sanitizeNextPath,
  sha256Base64Url,
  validateAccessToken,
  validateSession,
  verifyOwnerPassword
} from './auth';
import { handle } from '../../hooks.server';
import { load as appLayoutLoad } from '../../routes/(app)/+layout.server';
import { checkLoginRateLimit, clearLoginFailures, recordLoginFailure } from './rate-limit';

let env: ReturnType<typeof createTestEnv>;

beforeEach(() => {
  env = createTestEnv();
  mockEnv.DB = env.db;
  mockEnv.IMAGES = env.images;
  mockEnv.ADMIN_PASSWORD = 'super-secret-password';
});

describe('auth & OAuth 2.1', () => {
  it('verifies owner password and sanitizes next paths', async () => {
    expect(await verifyOwnerPassword('super-secret-password', 'super-secret-password')).toBe(true);
    expect(await verifyOwnerPassword('wrong', 'super-secret-password')).toBe(false);
    expect(await verifyOwnerPassword('', 'super-secret-password')).toBe(false);

    expect(sanitizeNextPath('/e/hello?tab=1')).toBe('/e/hello?tab=1');
    expect(sanitizeNextPath('https://evil.com')).toBe('/');
    expect(sanitizeNextPath('//evil.com')).toBe('/');
  });

  it('creates, validates, and deletes browser sessions', async () => {
    const { token } = await createSession(env.db);
    expect(await validateSession(env.db, token)).toBe(true);
    expect(await validateSession(env.db, 'invalid-token')).toBe(false);

    await deleteSession(env.db, token);
    expect(await validateSession(env.db, token)).toBe(false);
  });

  it('completes OAuth 2.1 DCR, PKCE S256 exchange, refresh rotation, and revocation', async () => {
    const origin = 'https://art.hs.workers.dev';
    const prm = buildProtectedResourceMetadata(origin);
    expect(prm.resource).toBe(`${origin}/mcp`);
    expect(prm.authorization_servers).toEqual([origin]);

    const asm = buildAuthorizationServerMetadata(origin);
    expect(asm.code_challenge_methods_supported).toEqual(['S256']);
    expect(asm.registration_endpoint).toBe(`${origin}/oauth/register`);

    const client = await registerOAuthClient(env.db, {
      client_name: 'Claude Code',
      redirect_uris: ['http://127.0.0.1:4321/callback']
    });
    expect(client.client_id).toMatch(/^art_/);

    await expect(
      registerOAuthClient(env.db, {
        redirect_uris: ['http://evil.example.com/callback']
      })
    ).rejects.toThrow();

    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    const challenge = await sha256Base64Url(verifier);

    const code = await createAuthorizationCode(env.db, {
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:4321/callback',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: `${origin}/mcp`,
      scope: 'artifacts:read artifacts:write'
    });

    // Wrong verifier fails and consumes code (single-use)
    await expect(
      exchangeAuthorizationCode(env.db, {
        code,
        client_id: client.client_id,
        redirect_uri: 'http://127.0.0.1:4321/callback',
        code_verifier: 'wrong-verifier',
        resource: `${origin}/mcp`
      })
    ).rejects.toThrow(/PKCE/);

    // Replaying consumed code fails
    await expect(
      exchangeAuthorizationCode(env.db, {
        code,
        client_id: client.client_id,
        redirect_uri: 'http://127.0.0.1:4321/callback',
        code_verifier: verifier,
        resource: `${origin}/mcp`
      })
    ).rejects.toThrow();

    // Fresh code succeeds
    const code2 = await createAuthorizationCode(env.db, {
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:4321/callback',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: `${origin}/mcp`,
      scope: 'artifacts:read artifacts:write'
    });

    const tokens = await exchangeAuthorizationCode(env.db, {
      code: code2,
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:4321/callback',
      code_verifier: verifier,
      resource: `${origin}/mcp`
    });

    expect(tokens.token_type).toBe('Bearer');
    expect(await validateAccessToken(env.db, tokens.access_token, `${origin}/mcp`)).not.toBeNull();
    expect(
      await validateAccessToken(env.db, tokens.access_token, 'https://other.example.com/mcp')
    ).toBeNull();

    // Refresh token rotation
    const rotated = await exchangeRefreshToken(env.db, {
      refresh_token: tokens.refresh_token,
      client_id: client.client_id,
      resource: `${origin}/mcp`
    });
    expect(rotated.access_token).not.toBe(tokens.access_token);
    expect(await validateAccessToken(env.db, tokens.access_token, `${origin}/mcp`)).toBeNull();
    expect(await validateAccessToken(env.db, rotated.access_token, `${origin}/mcp`)).not.toBeNull();

    // Revocation
    await revokeToken(env.db, rotated.access_token);
    expect(await validateAccessToken(env.db, rotated.access_token, `${origin}/mcp`)).toBeNull();
  });

  it('enforces auth in hooks.server.ts for /mcp, /images, and pages', async () => {
    const resolve = vi.fn(async () => new Response('ok', { status: 200 }));

    function makeEvent(
      urlStr: string,
      opts: { cookie?: string; bearer?: string; method?: string; routeId?: string | null } = {}
    ) {
      const headers = new Headers();
      if (opts.bearer) headers.set('authorization', `Bearer ${opts.bearer}`);
      return {
        url: new URL(urlStr),
        request: new Request(urlStr, { method: opts.method ?? 'GET', headers }),
        cookies: {
          get: (name: string) => (name === SESSION_COOKIE_NAME ? opts.cookie : undefined)
        },
        route: { id: opts.routeId === undefined ? null : opts.routeId },
        locals: {} as App.Locals
      } as unknown as Parameters<typeof handle>[0]['event'];
    }

    const mcpPreflight = await handle({
      event: makeEvent('https://art.hs.workers.dev/mcp', { method: 'OPTIONS' }),
      resolve
    });
    expect(mcpPreflight.status).toBe(204);
    expect(mcpPreflight.headers.get('access-control-allow-headers')?.split(', ')).toEqual(
      expect.arrayContaining(['authorization', 'mcp-protocol-version', 'mcp-method', 'mcp-name'])
    );

    // 1. Unauthenticated /mcp -> 401 with WWW-Authenticate resource_metadata
    const mcpUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/mcp', { routeId: '/mcp' }),
      resolve
    });
    expect(mcpUnauth.status).toBe(401);
    expect(mcpUnauth.headers.get('access-control-expose-headers')).toBe('www-authenticate');
    expect(mcpUnauth.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://art.hs.workers.dev/.well-known/oauth-protected-resource/mcp"'
    );

    // 2. Unauthenticated page GET -> does not redirect to /login; delegates to SvelteKit (+layout.server throws 404)
    const pageUnauthEvent = makeEvent('https://art.hs.workers.dev/e/doc-1', {
      routeId: '/(app)/e/[id]'
    });
    const pageUnauth = await handle({
      event: pageUnauthEvent,
      resolve
    });
    expect(pageUnauth.status).toBe(200);
    expect(pageUnauth.headers.get('location')).toBeNull();
    expect(pageUnauthEvent.locals.authenticated).toBe(false);
    await expect(async () =>
      appLayoutLoad({
        locals: pageUnauthEvent.locals
      } as unknown as Parameters<typeof appLayoutLoad>[0])
    ).rejects.toMatchObject({ status: 404 });

    // 2b. Unauthenticated page POST & non-page .md endpoint -> 404 directly
    const postUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/new', {
        method: 'POST',
        routeId: '/(app)/new'
      }),
      resolve
    });
    expect(postUnauth.status).toBe(404);

    const mdUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/e/doc-1.md', {
        routeId: '/e/[id].md'
      }),
      resolve
    });
    expect(mdUnauth.status).toBe(404);

    // 2c. Unauthenticated /oauth/authorize -> still 303 redirect to /login?next=... for MCP OAuth flow
    const oauthUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/oauth/authorize?client_id=abc', {
        routeId: '/oauth/authorize'
      }),
      resolve
    });
    expect(oauthUnauth.status).toBe(303);
    expect(oauthUnauth.headers.get('location')).toBe(
      '/login?next=%2Foauth%2Fauthorize%3Fclient_id%3Dabc'
    );

    // 2d. Unauthenticated /api/* -> 401 JSON
    const apiUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/api/search', {
        routeId: '/api/search'
      }),
      resolve
    });
    expect(apiUnauth.status).toBe(401);

    // 3. Unauthenticated /images -> 401
    const imgUnauth = await handle({
      event: makeEvent('https://art.hs.workers.dev/images/test.png'),
      resolve
    });
    expect(imgUnauth.status).toBe(401);

    // 4. Authenticated page & image with session cookie -> 200
    const { token: sessionToken } = await createSession(env.db);
    const pageAuth = await handle({
      event: makeEvent('https://art.hs.workers.dev/e/doc-1', { cookie: sessionToken }),
      resolve
    });
    expect(pageAuth.status).toBe(200);

    const imgAuth = await handle({
      event: makeEvent('https://art.hs.workers.dev/images/test.png', { cookie: sessionToken }),
      resolve
    });
    expect(imgAuth.status).toBe(200);

    // 5. Authenticated /mcp with OAuth Bearer token -> 200
    const client = await registerOAuthClient(env.db, {
      client_name: 'Test',
      redirect_uris: ['http://127.0.0.1:9999/cb']
    });
    const verifier = 'verifier-1234567890-abcdefghijklmnopqrstuvwxyz';
    const code = await createAuthorizationCode(env.db, {
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:9999/cb',
      code_challenge: await sha256Base64Url(verifier),
      code_challenge_method: 'S256',
      resource: 'https://art.hs.workers.dev/mcp',
      scope: 'artifacts:read artifacts:write'
    });
    const { access_token } = await exchangeAuthorizationCode(env.db, {
      code,
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:9999/cb',
      code_verifier: verifier,
      resource: 'https://art.hs.workers.dev/mcp'
    });

    const mcpAuth = await handle({
      event: makeEvent('https://art.hs.workers.dev/mcp', { bearer: access_token }),
      resolve
    });
    expect(mcpAuth.status).toBe(200);
    expect(mcpAuth.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('rate limits repeated login failures with exponential backoff and resets on success', async () => {
    const ip = '203.0.113.42';
    const t0 = Date.UTC(2026, 11, 9, 12, 0, 0);

    // First 4 failures are allowed
    for (let i = 0; i < 4; i++) {
      const status = await recordLoginFailure(env.db, ip, t0 + i * 1000);
      expect(status.allowed).toBe(true);
    }

    // 5th failure triggers 60s lockout
    const fifth = await recordLoginFailure(env.db, ip, t0 + 5000);
    expect(fifth.allowed).toBe(false);
    expect(fifth.retryAfterSeconds).toBe(60);

    const duringLock = await checkLoginRateLimit(env.db, ip, t0 + 30_000);
    expect(duringLock.allowed).toBe(false);
    expect(duringLock.retryAfterSeconds).toBe(35);

    // After lockout expires, allowed again; 6th failure triggers 300s lockout
    const afterLock = await checkLoginRateLimit(env.db, ip, t0 + 66_000);
    expect(afterLock.allowed).toBe(true);

    const sixth = await recordLoginFailure(env.db, ip, t0 + 66_000);
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterSeconds).toBe(300);

    // Clearing on success resets lockout
    await clearLoginFailures(env.db, ip);
    expect((await checkLoginRateLimit(env.db, ip, t0 + 67_000)).allowed).toBe(true);
  });

  it('lists and revokes active OAuth tokens and browser sessions', async () => {
    const s1 = await createSession(env.db);
    const s2 = await createSession(env.db);

    const sessions = await listActiveSessions(env.db, s1.token);
    expect(sessions).toHaveLength(2);
    expect(sessions.find((s) => s.is_current)).toBeDefined();

    await deleteOtherSessions(env.db, s1.token);
    const afterOther = await listActiveSessions(env.db, s1.token);
    expect(afterOther).toHaveLength(1);
    expect(afterOther[0].is_current).toBe(true);
    expect(await validateSession(env.db, s2.token)).toBe(false);

    await deleteSessionByHash(env.db, afterOther[0].token_hash);
    expect(await listActiveSessions(env.db, s1.token)).toHaveLength(0);

    const client = await registerOAuthClient(env.db, {
      client_name: 'Antigravity',
      redirect_uris: ['http://127.0.0.1:4321/cb']
    });
    const verifier = 'verifier-abcdef0123456789-abcdef0123456789';
    const code = await createAuthorizationCode(env.db, {
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:4321/cb',
      code_challenge: await sha256Base64Url(verifier),
      code_challenge_method: 'S256',
      resource: 'https://art.hs.workers.dev/mcp',
      scope: 'artifacts:read artifacts:write'
    });
    const { access_token } = await exchangeAuthorizationCode(env.db, {
      code,
      client_id: client.client_id,
      redirect_uri: 'http://127.0.0.1:4321/cb',
      code_verifier: verifier,
      resource: 'https://art.hs.workers.dev/mcp'
    });

    const activeTokens = await listActiveOAuthTokens(env.db);
    expect(activeTokens).toHaveLength(1);
    expect(activeTokens[0].client_name).toBe('Antigravity');

    await revokeTokenByHash(env.db, activeTokens[0].token_hash);
    expect(await listActiveOAuthTokens(env.db)).toHaveLength(0);
    expect(
      await validateAccessToken(env.db, access_token, 'https://art.hs.workers.dev/mcp')
    ).toBeNull();
  });

  it('prunes expired sessions, codes, tokens, and stale login attempts while keeping valid rows', async () => {
    const nowMs = Date.UTC(2026, 11, 9, 12, 0, 0);
    const past = new Date(nowMs - 60_000).toISOString();
    const oldRevoked = new Date(nowMs - 31 * 24 * 60 * 60 * 1000).toISOString();
    const staleAttempt = new Date(nowMs - 25 * 60 * 60 * 1000).toISOString();
    const future = new Date(nowMs + 60 * 60 * 1000).toISOString();

    await env.db
      .prepare('INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)')
      .bind('expired-session', past, past)
      .run();
    await env.db
      .prepare('INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)')
      .bind('valid-session', past, future)
      .run();

    await env.db
      .prepare(
        'INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, code_challenge_method, resource, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind('expired-code', 'c1', 'http://127.0.0.1/cb', 'ch', 'S256', null, 'read', past)
      .run();
    await env.db
      .prepare(
        'INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, code_challenge_method, resource, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind('valid-code', 'c1', 'http://127.0.0.1/cb', 'ch', 'S256', null, 'read', future)
      .run();

    await env.db
      .prepare(
        'INSERT INTO oauth_tokens (token_hash, refresh_token_hash, client_id, resource, scope, created_at, expires_at, refresh_expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind('expired-tok', 'r1', 'c1', null, 'read', past, past, past, null)
      .run();
    await env.db
      .prepare(
        'INSERT INTO oauth_tokens (token_hash, refresh_token_hash, client_id, resource, scope, created_at, expires_at, refresh_expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind('old-revoked-tok', 'r2', 'c1', null, 'read', oldRevoked, future, future, oldRevoked)
      .run();
    await env.db
      .prepare(
        'INSERT INTO oauth_tokens (token_hash, refresh_token_hash, client_id, resource, scope, created_at, expires_at, refresh_expires_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind('valid-tok', 'r3', 'c1', null, 'read', past, future, future, null)
      .run();

    await env.db
      .prepare(
        'INSERT INTO login_attempts (ip_hash, failures, locked_until, updated_at) VALUES (?, ?, ?, ?)'
      )
      .bind('stale-ip', 2, null, staleAttempt)
      .run();
    await env.db
      .prepare(
        'INSERT INTO login_attempts (ip_hash, failures, locked_until, updated_at) VALUES (?, ?, ?, ?)'
      )
      .bind('recent-ip', 3, null, past)
      .run();

    await pruneExpiredAuthRows(env.db, nowMs);

    const sessions = await env.db
      .prepare('SELECT token_hash FROM sessions')
      .all<{ token_hash: string }>();
    expect(sessions.results.map((r) => r.token_hash)).toEqual(['valid-session']);

    const codes = await env.db
      .prepare('SELECT code_hash FROM oauth_codes')
      .all<{ code_hash: string }>();
    expect(codes.results.map((r) => r.code_hash)).toEqual(['valid-code']);

    const tokens = await env.db
      .prepare('SELECT token_hash FROM oauth_tokens')
      .all<{ token_hash: string }>();
    expect(tokens.results.map((r) => r.token_hash)).toEqual(['valid-tok']);

    const attempts = await env.db
      .prepare('SELECT ip_hash FROM login_attempts')
      .all<{ ip_hash: string }>();
    expect(attempts.results.map((r) => r.ip_hash)).toEqual(['recent-ip']);
  });

  it('matches loopback redirect URIs with ephemeral ports per RFC 8252 Section 7.3', () => {
    const registered = [
      'http://127.0.0.1/callback',
      'http://localhost:3000/cb',
      'https://app.example/cb'
    ];

    expect(isRedirectUriAllowedForClient('http://127.0.0.1:54321/callback', registered)).toBe(true);
    expect(isRedirectUriAllowedForClient('http://localhost:49152/cb', registered)).toBe(true);
    expect(isRedirectUriAllowedForClient('https://app.example/cb', registered)).toBe(true);

    // Must still reject wrong path, wrong host, or port changes on non-loopback HTTPS URIs
    expect(isRedirectUriAllowedForClient('http://127.0.0.1:54321/other', registered)).toBe(false);
    expect(isRedirectUriAllowedForClient('http://localhost:54321/callback', registered)).toBe(
      false
    );
    expect(isRedirectUriAllowedForClient('https://app.example:8443/cb', registered)).toBe(false);
    expect(isRedirectUriAllowedForClient('https://evil.example/cb', registered)).toBe(false);
  });

  it('resolves client_name, logo_uri, and client_uri from CIMD metadata and ignores non-HTTPS URIs', async () => {
    const clientId = 'https://opencode.ai/oauth/opencode/client.json';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: clientId,
          client_name: 'opencode',
          client_uri: 'https://opencode.ai',
          logo_uri: 'https://opencode.ai/web-app-manifest-512x512.png',
          redirect_uris: ['http://127.0.0.1/callback']
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    try {
      const client = await resolveOAuthClient(env.db, clientId);
      expect(client).toEqual({
        client_id: clientId,
        client_name: 'opencode',
        client_uri: 'https://opencode.ai/',
        logo_uri: 'https://opencode.ai/web-app-manifest-512x512.png',
        redirect_uris: ['http://127.0.0.1/callback']
      });
    } finally {
      fetchSpy.mockRestore();
    }

    const unsafeClientId = 'https://pi.dev/oauth/test/client.json';
    const unsafeSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: unsafeClientId,
          client_name: 'pi',
          client_uri: 'http://pi.dev',
          logo_uri: 'javascript:alert(1)',
          redirect_uris: ['http://127.0.0.1/callback']
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    try {
      const client = await resolveOAuthClient(env.db, unsafeClientId);
      expect(client?.client_name).toBe('pi');
      expect(client?.logo_uri).toBeUndefined();
      expect(client?.client_uri).toBeUndefined();
    } finally {
      unsafeSpy.mockRestore();
    }
  });
});
