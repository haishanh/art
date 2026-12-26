export const SESSION_COOKIE_NAME = 'session';
export const SUPPORTED_SCOPES = ['artifacts:read', 'artifacts:write'] as const;

export function corsHeaders(
  methods: string,
  allowHeaders = 'content-type, authorization',
  extra: Record<string, string> = {}
): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': methods,
    'access-control-allow-headers': allowHeaders,
    ...extra
  };
}

export const OAUTH_METADATA_CORS_HEADERS = corsHeaders(
  'GET, OPTIONS',
  'content-type, authorization',
  { 'cache-control': 'public, max-age=300' }
);

export const OAUTH_POST_CORS_HEADERS = corsHeaders('POST, OPTIONS');

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const AUTH_CODE_TTL_SECONDS = 60 * 5; // 5 minutes
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface OAuthClient {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  logo_uri?: string;
  client_uri?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export interface ValidatedToken {
  client_id: string;
  scope: string;
  resource: string | null;
}

export interface ActiveOAuthToken {
  token_hash: string;
  client_id: string;
  client_name: string;
  logo_uri: string | null;
  client_uri: string | null;
  scope: string;
  created_at: string;
  expires_at: string;
  refresh_expires_at: string | null;
}

export interface ActiveSession {
  token_hash: string;
  created_at: string;
  expires_at: string;
  is_current: boolean;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

export async function sha256Hex(value: string): Promise<string> {
  return bytesToHex(await sha256Bytes(value));
}

export async function sha256Base64Url(value: string): Promise<string> {
  return bytesToBase64Url(await sha256Bytes(value));
}

export async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

export async function verifyOwnerPassword(
  candidate: string,
  expected: string | undefined
): Promise<boolean> {
  if (!expected || !candidate) return false;
  return constantTimeEqual(candidate, expected);
}

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return '/';
  }
  return next;
}

export function normalizeResourceUri(uri: string): string {
  return uri.replace(/\/+$/, '');
}

export function isAllowedRedirectUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.hash) return false;
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '[::1]')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isAllowedResource(resource: string, origin: string): boolean {
  const normalized = normalizeResourceUri(resource);
  const normalizedOrigin = normalizeResourceUri(origin);
  return normalized === normalizedOrigin || normalized === `${normalizedOrigin}/mcp`;
}

export function buildProtectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    scopes_supported: [...SUPPORTED_SCOPES],
    bearer_methods_supported: ['header']
  };
}

export function buildAuthorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [...SUPPORTED_SCOPES],
    client_id_metadata_document_supported: true
  };
}

export function buildWwwAuthenticateHeader(origin: string): string {
  return `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`;
}

export async function pruneExpiredAuthRows(db: D1Database, nowMs = Date.now()): Promise<void> {
  const now = new Date(nowMs).toISOString();
  const thirtyDaysAgo = new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();

  await Promise.all([
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run(),
    db.prepare('DELETE FROM oauth_codes WHERE expires_at <= ?').bind(now).run(),
    db
      .prepare(
        `DELETE FROM oauth_tokens
         WHERE (revoked_at IS NOT NULL AND revoked_at <= ?)
            OR (refresh_expires_at IS NOT NULL AND refresh_expires_at <= ?)
            OR (refresh_expires_at IS NULL AND expires_at <= ?)`
      )
      .bind(thirtyDaysAgo, now, now)
      .run(),
    db
      .prepare(
        'DELETE FROM login_attempts WHERE updated_at <= ? AND (locked_until IS NULL OR locked_until <= ?)'
      )
      .bind(oneDayAgo, now)
      .run()
  ]);
}

export async function createSession(db: D1Database): Promise<{ token: string; maxAge: number }> {
  try {
    await pruneExpiredAuthRows(db);
  } catch {
    // Never block login on opportunistic cleanup
  }

  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000);

  await db
    .prepare('INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, now.toISOString(), expiresAt.toISOString())
    .run();

  return { token, maxAge: SESSION_TTL_SECONDS };
}

const SESSION_CACHE_TTL_MS = 60_000;
const sessionCache = new WeakMap<
  D1Database,
  Map<string, { cachedUntil: number; expiresAt: number }>
>();

function getDbSessionCache(db: D1Database) {
  let cache = sessionCache.get(db);
  if (!cache) {
    cache = new Map();
    sessionCache.set(db, cache);
  }
  return cache;
}

export async function validateSession(db: D1Database, token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const cache = getDbSessionCache(db);
  const hit = cache.get(tokenHash);
  if (hit && hit.cachedUntil > now && hit.expiresAt > now) {
    return true;
  }

  const row = await db
    .prepare('SELECT expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ expires_at: string }>();

  if (!row) {
    cache.delete(tokenHash);
    return false;
  }
  const expiresAt = new Date(row.expires_at).getTime();
  if (expiresAt <= now) {
    cache.delete(tokenHash);
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return false;
  }

  cache.set(tokenHash, {
    cachedUntil: Math.min(now + SESSION_CACHE_TTL_MS, expiresAt),
    expiresAt
  });
  return true;
}

export async function deleteSession(db: D1Database, token: string | undefined): Promise<void> {
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  getDbSessionCache(db).delete(tokenHash);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function isRedirectUriAllowedForClient(
  redirectUri: string,
  registeredUris: string[]
): boolean {
  if (registeredUris.includes(redirectUri)) {
    return true;
  }

  // RFC 8252 Section 7.3: allow any ephemeral port on loopback redirect URIs
  // when scheme, hostname, pathname, and query match a registered loopback URI.
  let requested: URL;
  try {
    requested = new URL(redirectUri);
  } catch {
    return false;
  }

  if (requested.protocol !== 'http:' || !LOOPBACK_HOSTS.has(requested.hostname)) {
    return false;
  }

  for (const reg of registeredUris) {
    try {
      const registered = new URL(reg);
      if (
        registered.protocol === 'http:' &&
        registered.hostname === requested.hostname &&
        registered.pathname === requested.pathname &&
        registered.search === requested.search
      ) {
        return true;
      }
    } catch {
      continue;
    }
  }

  return false;
}

export async function registerOAuthClient(
  db: D1Database,
  input: { client_name?: string; redirect_uris?: unknown }
): Promise<OAuthClient> {
  if (!Array.isArray(input.redirect_uris) || input.redirect_uris.length === 0) {
    throw new Error('redirect_uris must be a non-empty array of valid URIs.');
  }

  const redirect_uris: string[] = [];
  for (const uri of input.redirect_uris) {
    if (typeof uri !== 'string' || !isAllowedRedirectUri(uri)) {
      throw new Error(`Invalid redirect_uri: "${String(uri)}".`);
    }
    redirect_uris.push(uri);
  }

  const client_id = `art_${randomToken(18)}`;
  const client_name =
    typeof input.client_name === 'string' && input.client_name.trim()
      ? input.client_name.trim().slice(0, 120)
      : 'MCP Client';
  const created_at = new Date().toISOString();

  await db
    .prepare(
      'INSERT INTO oauth_clients (client_id, client_name, redirect_uris, created_at) VALUES (?, ?, ?, ?)'
    )
    .bind(client_id, client_name, JSON.stringify(redirect_uris), created_at)
    .run();

  return { client_id, client_name, redirect_uris };
}

function sanitizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export async function resolveOAuthClient(
  db: D1Database,
  clientId: string
): Promise<OAuthClient | null> {
  const row = await db
    .prepare('SELECT client_id, client_name, redirect_uris FROM oauth_clients WHERE client_id = ?')
    .bind(clientId)
    .first<{ client_id: string; client_name: string; redirect_uris: string }>();

  if (row) {
    return {
      client_id: row.client_id,
      client_name: row.client_name,
      redirect_uris: JSON.parse(row.redirect_uris) as string[]
    };
  }

  // Support Client ID Metadata Documents (CIMD): HTTPS URL client_id
  try {
    const url = new URL(clientId);
    if (url.protocol !== 'https:' || !url.pathname || url.pathname === '/') {
      return null;
    }

    const response = await fetch(url.toString(), {
      headers: { accept: 'application/json' }
    });
    if (!response.ok) return null;

    const doc = (await response.json()) as {
      client_id?: unknown;
      client_name?: unknown;
      logo_uri?: unknown;
      client_uri?: unknown;
      redirect_uris?: unknown;
    };

    if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) {
      return null;
    }

    const redirect_uris = doc.redirect_uris.filter(
      (u): u is string => typeof u === 'string' && isAllowedRedirectUri(u)
    );
    if (redirect_uris.length === 0) return null;

    const logo_uri = sanitizeHttpsUrl(doc.logo_uri);
    const client_uri = sanitizeHttpsUrl(doc.client_uri);

    return {
      client_id: clientId,
      client_name:
        typeof doc.client_name === 'string' && doc.client_name.trim()
          ? doc.client_name.trim().slice(0, 120)
          : url.hostname,
      redirect_uris,
      ...(logo_uri ? { logo_uri } : {}),
      ...(client_uri ? { client_uri } : {})
    };
  } catch {
    return null;
  }
}

export async function createAuthorizationCode(
  db: D1Database,
  input: {
    client_id: string;
    redirect_uri: string;
    code_challenge: string;
    code_challenge_method: string;
    resource?: string | null;
    scope: string;
  }
): Promise<string> {
  const code = randomToken(32);
  const codeHash = await sha256Hex(code);
  const expiresAt = new Date(Date.now() + AUTH_CODE_TTL_SECONDS * 1000).toISOString();

  await db
    .prepare(
      'INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, code_challenge_method, resource, scope, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      codeHash,
      input.client_id,
      input.redirect_uri,
      input.code_challenge,
      input.code_challenge_method,
      input.resource ? normalizeResourceUri(input.resource) : null,
      input.scope,
      expiresAt
    )
    .run();

  return code;
}

async function issueTokenPair(
  db: D1Database,
  input: { client_id: string; resource: string | null; scope: string }
): Promise<TokenResponse> {
  try {
    await pruneExpiredAuthRows(db);
  } catch {
    // Never block token issuance on opportunistic cleanup
  }

  const access_token = randomToken(32);
  const refresh_token = randomToken(32);
  const [tokenHash, refreshHash] = await Promise.all([
    sha256Hex(access_token),
    sha256Hex(refresh_token)
  ]);

  const now = Date.now();
  const created_at = new Date(now).toISOString();
  const expires_at = new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString();
  const refresh_expires_at = new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString();

  await db
    .prepare(
      'INSERT INTO oauth_tokens (token_hash, refresh_token_hash, client_id, resource, scope, created_at, expires_at, refresh_expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      tokenHash,
      refreshHash,
      input.client_id,
      input.resource,
      input.scope,
      created_at,
      expires_at,
      refresh_expires_at
    )
    .run();

  return {
    access_token,
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token,
    scope: input.scope
  };
}

export async function exchangeAuthorizationCode(
  db: D1Database,
  input: {
    code: string;
    client_id: string;
    redirect_uri: string;
    code_verifier: string;
    resource?: string | null;
  }
): Promise<TokenResponse> {
  const codeHash = await sha256Hex(input.code);
  const row = await db
    .prepare(
      'SELECT code_hash, client_id, redirect_uri, code_challenge, code_challenge_method, resource, scope, expires_at FROM oauth_codes WHERE code_hash = ?'
    )
    .bind(codeHash)
    .first<{
      code_hash: string;
      client_id: string;
      redirect_uri: string;
      code_challenge: string;
      code_challenge_method: string;
      resource: string | null;
      scope: string;
      expires_at: string;
    }>();

  if (!row) {
    throw new Error('Invalid or expired authorization code.');
  }

  // Strictly single-use: consume the code immediately
  const deleted = await db
    .prepare('DELETE FROM oauth_codes WHERE code_hash = ?')
    .bind(codeHash)
    .run();

  if ((deleted.meta?.changes ?? 0) === 0) {
    throw new Error('Authorization code has already been used.');
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    throw new Error('Authorization code has expired.');
  }

  if (row.client_id !== input.client_id || row.redirect_uri !== input.redirect_uri) {
    throw new Error('Authorization code does not match client_id or redirect_uri.');
  }

  if (row.code_challenge_method !== 'S256') {
    throw new Error('Unsupported PKCE code_challenge_method.');
  }

  const computedChallenge = await sha256Base64Url(input.code_verifier);
  if (!(await constantTimeEqual(computedChallenge, row.code_challenge))) {
    throw new Error('Invalid PKCE code_verifier.');
  }

  const requestedResource = input.resource ? normalizeResourceUri(input.resource) : null;
  if (row.resource && requestedResource && row.resource !== requestedResource) {
    throw new Error('Resource parameter mismatch.');
  }

  return issueTokenPair(db, {
    client_id: row.client_id,
    resource: row.resource ?? requestedResource,
    scope: row.scope
  });
}

export async function exchangeRefreshToken(
  db: D1Database,
  input: {
    refresh_token: string;
    client_id?: string | null;
    resource?: string | null;
  }
): Promise<TokenResponse> {
  const refreshHash = await sha256Hex(input.refresh_token);
  const row = await db
    .prepare(
      'SELECT token_hash, client_id, resource, scope, refresh_expires_at, revoked_at FROM oauth_tokens WHERE refresh_token_hash = ?'
    )
    .bind(refreshHash)
    .first<{
      token_hash: string;
      client_id: string;
      resource: string | null;
      scope: string;
      refresh_expires_at: string | null;
      revoked_at: string | null;
    }>();

  if (!row || row.revoked_at) {
    throw new Error('Invalid or revoked refresh token.');
  }

  if (!row.refresh_expires_at || new Date(row.refresh_expires_at).getTime() <= Date.now()) {
    throw new Error('Refresh token has expired.');
  }

  if (input.client_id && row.client_id !== input.client_id) {
    throw new Error('Refresh token does not match client_id.');
  }

  const requestedResource = input.resource ? normalizeResourceUri(input.resource) : null;
  if (row.resource && requestedResource && row.resource !== requestedResource) {
    throw new Error('Resource parameter mismatch.');
  }

  // Rotate: revoke the previous token row atomically. If another request already rotated it,
  // this compare-and-set affects no rows and must fail rather than issue a second token pair.
  const revoked = await db
    .prepare('UPDATE oauth_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(new Date().toISOString(), row.token_hash)
    .run();

  if ((revoked.meta?.changes ?? 0) === 0) {
    throw new Error('Invalid or revoked refresh token.');
  }

  return issueTokenPair(db, {
    client_id: row.client_id,
    resource: row.resource ?? requestedResource,
    scope: row.scope
  });
}

export async function validateAccessToken(
  db: D1Database,
  token: string | undefined,
  expectedResource?: string
): Promise<ValidatedToken | null> {
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      'SELECT client_id, resource, scope, expires_at, revoked_at FROM oauth_tokens WHERE token_hash = ?'
    )
    .bind(tokenHash)
    .first<{
      client_id: string;
      resource: string | null;
      scope: string;
      expires_at: string;
      revoked_at: string | null;
    }>();

  if (!row || row.revoked_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;

  if (expectedResource && row.resource) {
    const normalizedExpected = normalizeResourceUri(expectedResource);
    const expectedOrigin = normalizeResourceUri(new URL(normalizedExpected).origin);
    if (row.resource !== normalizedExpected && row.resource !== expectedOrigin) {
      return null;
    }
  }

  return {
    client_id: row.client_id,
    scope: row.scope,
    resource: row.resource
  };
}

export async function revokeToken(db: D1Database, token: string): Promise<void> {
  const hash = await sha256Hex(token);
  await db
    .prepare(
      'UPDATE oauth_tokens SET revoked_at = ? WHERE (token_hash = ? OR refresh_token_hash = ?) AND revoked_at IS NULL'
    )
    .bind(new Date().toISOString(), hash, hash)
    .run();
}

const CIMD_CACHE_TTL_MS = 10 * 60_000;
const cimdClientCache = new Map<
  string,
  {
    cachedUntil: number;
    client: Pick<OAuthClient, 'client_name' | 'logo_uri' | 'client_uri'> | null;
  }
>();

async function resolveCimdClientDisplay(
  db: D1Database,
  clientId: string
): Promise<Pick<OAuthClient, 'client_name' | 'logo_uri' | 'client_uri'> | null> {
  if (!clientId.startsWith('https://')) return null;
  const now = Date.now();
  const cached = cimdClientCache.get(clientId);
  if (cached && cached.cachedUntil > now) {
    return cached.client;
  }

  const resolved = await Promise.race([
    resolveOAuthClient(db, clientId),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000))
  ]);

  const display = resolved
    ? {
        client_name: resolved.client_name,
        logo_uri: resolved.logo_uri,
        client_uri: resolved.client_uri
      }
    : null;

  cimdClientCache.set(clientId, { cachedUntil: now + CIMD_CACHE_TTL_MS, client: display });
  return display;
}

export async function listActiveOAuthTokens(db: D1Database): Promise<ActiveOAuthToken[]> {
  const now = new Date().toISOString();
  const { results } = await db
    .prepare(
      `SELECT
        t.token_hash,
        t.client_id,
        c.client_name AS db_client_name,
        t.scope,
        t.created_at,
        t.expires_at,
        t.refresh_expires_at
      FROM oauth_tokens t
      LEFT JOIN oauth_clients c ON c.client_id = t.client_id
      WHERE t.revoked_at IS NULL
        AND (t.expires_at > ? OR (t.refresh_expires_at IS NOT NULL AND t.refresh_expires_at > ?))
      ORDER BY t.created_at DESC`
    )
    .bind(now, now)
    .all<{
      token_hash: string;
      client_id: string;
      db_client_name: string | null;
      scope: string;
      created_at: string;
      expires_at: string;
      refresh_expires_at: string | null;
    }>();

  const cimdIds = [
    ...new Set(
      results
        .filter((r) => !r.db_client_name && r.client_id.startsWith('https://'))
        .map((r) => r.client_id)
    )
  ];
  const cimdEntries = await Promise.all(
    cimdIds.map(async (id) => [id, await resolveCimdClientDisplay(db, id)] as const)
  );
  const cimdMap = new Map(cimdEntries);

  return results.map((row) => {
    const cimd = cimdMap.get(row.client_id);
    return {
      token_hash: row.token_hash,
      client_id: row.client_id,
      client_name: row.db_client_name ?? cimd?.client_name ?? row.client_id,
      logo_uri: cimd?.logo_uri ?? null,
      client_uri: cimd?.client_uri ?? null,
      scope: row.scope,
      created_at: row.created_at,
      expires_at: row.expires_at,
      refresh_expires_at: row.refresh_expires_at
    };
  });
}

export async function revokeTokenByHash(db: D1Database, tokenHash: string): Promise<void> {
  if (!tokenHash) return;
  await db
    .prepare('UPDATE oauth_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(new Date().toISOString(), tokenHash)
    .run();
}

export async function listActiveSessions(
  db: D1Database,
  currentSessionToken?: string
): Promise<ActiveSession[]> {
  const now = new Date().toISOString();
  const currentHash = currentSessionToken ? await sha256Hex(currentSessionToken) : null;

  const { results } = await db
    .prepare(
      'SELECT token_hash, created_at, expires_at FROM sessions WHERE expires_at > ? ORDER BY created_at DESC'
    )
    .bind(now)
    .all<{ token_hash: string; created_at: string; expires_at: string }>();

  return results.map((row) => ({
    ...row,
    is_current: currentHash !== null && row.token_hash === currentHash
  }));
}

export async function deleteSessionByHash(db: D1Database, tokenHash: string): Promise<void> {
  if (!tokenHash) return;
  getDbSessionCache(db).delete(tokenHash);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function deleteOtherSessions(
  db: D1Database,
  currentSessionToken?: string
): Promise<void> {
  if (!currentSessionToken) return;
  const currentHash = await sha256Hex(currentSessionToken);
  const cache = getDbSessionCache(db);
  for (const key of cache.keys()) {
    if (key !== currentHash) cache.delete(key);
  }
  await db.prepare('DELETE FROM sessions WHERE token_hash != ?').bind(currentHash).run();
}

export function extractBearerToken(request: Request): string | undefined {
  const header = request.headers.get('authorization');
  if (!header) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || undefined;
}
