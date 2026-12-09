import { sha256Hex } from './auth.ts';

const MAX_FREE_FAILURES = 4; // 5th consecutive failure triggers lockout
const STALE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const BACKOFF_SECONDS = [60, 300, 900, 3600]; // 1m, 5m, 15m, 60m

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export async function checkLoginRateLimit(
  db: D1Database,
  clientIp: string,
  nowMs = Date.now()
): Promise<RateLimitStatus> {
  const ipHash = await sha256Hex(clientIp || 'unknown');
  const row = await db
    .prepare('SELECT failures, locked_until, updated_at FROM login_attempts WHERE ip_hash = ?')
    .bind(ipHash)
    .first<{ failures: number; locked_until: string | null; updated_at: string }>();

  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (row.locked_until) {
    const lockedUntilMs = new Date(row.locked_until).getTime();
    if (lockedUntilMs > nowMs) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000))
      };
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export async function recordLoginFailure(
  db: D1Database,
  clientIp: string,
  nowMs = Date.now()
): Promise<RateLimitStatus> {
  const ipHash = await sha256Hex(clientIp || 'unknown');
  const existing = await db
    .prepare('SELECT failures, updated_at FROM login_attempts WHERE ip_hash = ?')
    .bind(ipHash)
    .first<{ failures: number; updated_at: string }>();

  const isStale = existing
    ? nowMs - new Date(existing.updated_at).getTime() > STALE_WINDOW_MS
    : true;
  const failures = isStale ? 1 : existing!.failures + 1;

  let lockedUntil: string | null = null;
  let retryAfterSeconds = 0;

  if (failures > MAX_FREE_FAILURES) {
    const backoffIndex = Math.min(failures - MAX_FREE_FAILURES - 1, BACKOFF_SECONDS.length - 1);
    retryAfterSeconds = BACKOFF_SECONDS[backoffIndex];
    lockedUntil = new Date(nowMs + retryAfterSeconds * 1000).toISOString();
  }

  await db
    .prepare(
      `INSERT INTO login_attempts (ip_hash, failures, locked_until, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET
         failures = excluded.failures,
         locked_until = excluded.locked_until,
         updated_at = excluded.updated_at`
    )
    .bind(ipHash, failures, lockedUntil, new Date(nowMs).toISOString())
    .run();

  return {
    allowed: retryAfterSeconds === 0,
    retryAfterSeconds
  };
}

export async function clearLoginFailures(db: D1Database, clientIp: string): Promise<void> {
  const ipHash = await sha256Hex(clientIp || 'unknown');
  await db.prepare('DELETE FROM login_attempts WHERE ip_hash = ?').bind(ipHash).run();
}
