import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => {
  const raw = event.cookies.get('theme');
  const theme = raw === 'light' || raw === 'dark' ? raw : 'system';
  event.locals.theme = theme;

  return resolve(event, {
    transformPageChunk: ({ html }) =>
      theme === 'system'
        ? html
        : html.replace('<html lang="en">', `<html lang="en" data-theme="${theme}">`)
  });
};
