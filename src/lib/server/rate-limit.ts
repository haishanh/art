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
  const now = new Date(nowMs).toISOString();
  const staleBefore = new Date(nowMs - STALE_WINDOW_MS).toISOString();
  const lockDeadlines = BACKOFF_SECONDS.map((s) => new Date(nowMs + s * 1000).toISOString());

  // One statement: increment failures and compute locked_until atomically.
  const row = await db
    .prepare(
      `INSERT INTO login_attempts (ip_hash, failures, locked_until, updated_at)
       VALUES (?, 1, NULL, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET
         failures = CASE
           WHEN login_attempts.updated_at < ? THEN 1
           ELSE login_attempts.failures + 1
         END,
         locked_until = CASE
           WHEN login_attempts.updated_at < ? THEN NULL
           WHEN login_attempts.failures < ? THEN NULL
           WHEN login_attempts.failures = ? THEN ?
           WHEN login_attempts.failures = ? THEN ?
           WHEN login_attempts.failures = ? THEN ?
           ELSE ?
         END,
         updated_at = excluded.updated_at
       RETURNING failures`
    )
    .bind(
      ipHash,
      now,
      staleBefore,
      staleBefore,
      MAX_FREE_FAILURES,
      MAX_FREE_FAILURES,
      lockDeadlines[0],
      MAX_FREE_FAILURES + 1,
      lockDeadlines[1],
      MAX_FREE_FAILURES + 2,
      lockDeadlines[2],
      lockDeadlines[3]
    )
    .first<{ failures: number }>();

  if (!row) {
    throw new Error('Failed to record login failure.');
  }

  const failures = Number(row.failures);
  if (failures <= MAX_FREE_FAILURES) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const backoffIndex = Math.min(failures - MAX_FREE_FAILURES - 1, BACKOFF_SECONDS.length - 1);
  return {
    allowed: false,
    retryAfterSeconds: BACKOFF_SECONDS[backoffIndex]
  };
}

export async function clearLoginFailures(db: D1Database, clientIp: string): Promise<void> {
  const ipHash = await sha256Hex(clientIp || 'unknown');
  await db.prepare('DELETE FROM login_attempts WHERE ip_hash = ?').bind(ipHash).run();
}
