import { fail, redirect } from '@sveltejs/kit';
import {
  SESSION_COOKIE_NAME,
  createSession,
  sanitizeNextPath,
  verifyOwnerPassword
} from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
  const next = sanitizeNextPath(url.searchParams.get('next'));
  if (locals.authenticated) {
    redirect(303, next);
  }
  return { next };
};

export const actions: Actions = {
  default: async ({ request, cookies, url }) => {
    const { DB: db, ADMIN_PASSWORD: adminPassword } = getEnv();
    if (!db || !adminPassword) {
      return fail(500, {
        error: 'Server authentication is not configured (missing DB or ADMIN_PASSWORD).'
      });
    }

    const formData = await request.formData();
    const password = String(formData.get('password') ?? '');
    const next = sanitizeNextPath(String(formData.get('next') ?? '/'));

    const valid = await verifyOwnerPassword(password, adminPassword);
    if (!valid) {
      return fail(401, { error: 'Invalid password.', next });
    }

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
