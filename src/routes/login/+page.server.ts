import { fail, redirect } from '@sveltejs/kit';
import {
  SESSION_COOKIE_NAME,
  createSession,
  sanitizeNextPath,
  verifyOwnerPassword
} from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure
} from '#lib/server/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const mins = Math.ceil(seconds / 60);
  return `${mins} minute${mins === 1 ? '' : 's'}`;
}

export const load: PageServerLoad = ({ locals, url }) => {
  const next = sanitizeNextPath(url.searchParams.get('next'));
  const allowDevPreview = import.meta.env.DEV && url.searchParams.get('preview') === '1';
  if (locals.authenticated && !allowDevPreview) {
    redirect(303, next);
  }
  return { next };
};

export const actions: Actions = {
  default: async ({ request, cookies, url, getClientAddress, setHeaders }) => {
    const { DB: db, ADMIN_PASSWORD: adminPassword } = getEnv();
    if (!db || !adminPassword) {
      return fail(500, {
        error: 'Server authentication is not configured (missing DB or ADMIN_PASSWORD).'
      });
    }

    const clientIp = request.headers.get('cf-connecting-ip') ?? getClientAddress();
    const limit = await checkLoginRateLimit(db, clientIp);
    if (!limit.allowed) {
      setHeaders({ 'retry-after': String(limit.retryAfterSeconds) });
      return fail(429, {
        error: `Too many failed attempts. Try again in ${formatWait(limit.retryAfterSeconds)}.`
      });
    }

    const formData = await request.formData();
    const password = String(formData.get('password') ?? '');
    const next = sanitizeNextPath(String(formData.get('next') ?? '/'));

    const valid = await verifyOwnerPassword(password, adminPassword);
    if (!valid) {
      const updated = await recordLoginFailure(db, clientIp);
      if (!updated.allowed) {
        setHeaders({ 'retry-after': String(updated.retryAfterSeconds) });
        return fail(429, {
          error: `Too many failed attempts. Try again in ${formatWait(updated.retryAfterSeconds)}.`
        });
      }
      return fail(401, { error: 'Invalid password.', next });
    }

    await clearLoginFailures(db, clientIp);
    const { token, maxAge } = await createSession(db);
    cookies.set(SESSION_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: url.protocol === 'https:',
      maxAge
    });

    redirect(303, next);
  }
};
