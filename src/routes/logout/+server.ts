import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE_NAME, deleteSession } from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies }) => {
  const db = getEnv().DB;
  const token = cookies.get(SESSION_COOKIE_NAME);

  if (db && token) {
    await deleteSession(db, token);
  }

  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  redirect(303, '/login');
};
