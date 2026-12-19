import type { Handle } from '@sveltejs/kit/hooks';
import {
  SESSION_COOKIE_NAME,
  buildWwwAuthenticateHeader,
  corsHeaders,
  extractBearerToken,
  validateAccessToken,
  validateSession
} from '#lib/server/auth.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import {
  APPEARANCE_COOKIE,
  ARTICLE_FONT_COOKIE,
  ARTICLE_WIDTH_COOKIE,
  DARK_THEME_COOKIE,
  DEFAULT_APPEARANCE,
  DEFAULT_ARTICLE_FONT,
  DEFAULT_ARTICLE_WIDTH,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEME_COOKIE,
  parseAppearance,
  parseArticleFont,
  parseArticleWidth,
  parseDarkTheme,
  parseLightTheme
} from '#lib/themes.ts';
import { resolveTimeZone, TIMEZONE_COOKIE } from '#lib/timezone.ts';

function isPublicPath(pathname: string): boolean {
  return (
    pathname === '/login' ||
    pathname.startsWith('/s/') ||
    pathname.startsWith('/.well-known/') ||
    pathname === '/oauth/register' ||
    pathname === '/oauth/token' ||
    pathname === '/oauth/revoke'
  );
}

function isSessionExemptPath(pathname: string): boolean {
  return (
    pathname === '/mcp' ||
    pathname.startsWith('/mcp/') ||
    pathname.startsWith('/api/images/upload/') ||
    pathname.startsWith('/.well-known/') ||
    pathname === '/oauth/register' ||
    pathname === '/oauth/token' ||
    pathname === '/oauth/revoke'
  );
}

function isCsrfExemptPath(pathname: string): boolean {
  return (
    pathname === '/mcp' ||
    pathname.startsWith('/mcp/') ||
    pathname.startsWith('/api/images/upload/') ||
    pathname === '/oauth/register' ||
    pathname === '/oauth/token' ||
    pathname === '/oauth/revoke'
  );
}

function isFormContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const mime = contentType.split(';', 1)[0].trim().toLowerCase();
  return (
    mime === 'application/x-www-form-urlencoded' ||
    mime === 'multipart/form-data' ||
    mime === 'text/plain'
  );
}

export const handle: Handle = async ({ event, resolve }) => {
  const { url, cookies, request } = event;
  const pathname = url.pathname;
  const isMcpPath = pathname === '/mcp' || pathname.startsWith('/mcp/');

  if (
    !isCsrfExemptPath(pathname) &&
    (request.method === 'POST' ||
      request.method === 'PUT' ||
      request.method === 'PATCH' ||
      request.method === 'DELETE') &&
    isFormContentType(request.headers.get('content-type'))
  ) {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) {
      return new Response('Cross-site POST form submissions are forbidden', { status: 403 });
    }
  }

  const theme = parseAppearance(cookies.get(APPEARANCE_COOKIE));
  const lightTheme = parseLightTheme(cookies.get(LIGHT_THEME_COOKIE));
  const darkTheme = parseDarkTheme(cookies.get(DARK_THEME_COOKIE));
  const articleWidth = parseArticleWidth(cookies.get(ARTICLE_WIDTH_COOKIE));
  const articleFont = parseArticleFont(cookies.get(ARTICLE_FONT_COOKIE));
  const timeZone = resolveTimeZone(cookies.get(TIMEZONE_COOKIE), event.platform?.cf?.timezone);
  event.locals.theme = theme;
  event.locals.lightTheme = lightTheme;
  event.locals.darkTheme = darkTheme;
  event.locals.articleWidth = articleWidth;
  event.locals.articleFont = articleFont;
  event.locals.timeZone = timeZone;
  event.locals.authenticated = false;

  const db = getEnv().DB;
  const sessionToken = isSessionExemptPath(pathname) ? undefined : cookies.get(SESSION_COOKIE_NAME);
  const hasSession = db && sessionToken ? await validateSession(db, sessionToken) : false;
  event.locals.authenticated = hasSession;

  if (isMcpPath) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(
          'GET, POST, DELETE, OPTIONS',
          'content-type, accept, authorization, mcp-session-id, mcp-protocol-version, mcp-method, mcp-name'
        )
      });
    }

    const bearer = extractBearerToken(request);
    const validToken = db ? await validateAccessToken(db, bearer, `${url.origin}/mcp`) : null;

    if (!validToken) {
      return new Response(
        JSON.stringify({
          error: 'unauthorized',
          error_description: 'Valid OAuth 2.1 Bearer token required.'
        }),
        {
          status: 401,
          headers: {
            'content-type': 'application/json',
            'www-authenticate': buildWwwAuthenticateHeader(url.origin),
            'access-control-allow-origin': '*',
            'access-control-expose-headers': 'www-authenticate'
          }
        }
      );
    }

    event.locals.authenticated = true;
  } else if (pathname.startsWith('/images/')) {
    if (!hasSession) {
      const bearer = extractBearerToken(request);
      const validToken = db ? await validateAccessToken(db, bearer) : null;
      if (!validToken) {
        return new Response('Unauthorized', { status: 401 });
      }
      event.locals.authenticated = true;
    }
  } else if (pathname.startsWith('/api/') && !pathname.startsWith('/api/images/upload/')) {
    if (!hasSession) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' }
      });
    }
  } else if (pathname.startsWith('/api/images/upload/')) {
    // Authenticated by the single-use upload token inside the route handler.
  } else if (pathname === '/oauth/authorize') {
    if (!hasSession) {
      const next = encodeURIComponent(pathname + url.search);
      return new Response(null, {
        status: 303,
        headers: { location: `/login?next=${next}` }
      });
    }
  } else if (!isPublicPath(pathname) && !hasSession) {
    const isAppPageGet =
      (request.method === 'GET' || request.method === 'HEAD') &&
      (!event.route?.id || event.route.id === '/(app)' || event.route.id.startsWith('/(app)/'));

    if (!isAppPageGet) {
      return new Response('Not found', { status: 404 });
    }
  }

  const htmlAttrs = [
    'lang="en"',
    ...(theme !== DEFAULT_APPEARANCE ? [`data-theme="${theme}"`] : []),
    ...(lightTheme !== DEFAULT_LIGHT_THEME ? [`data-light-theme="${lightTheme}"`] : []),
    ...(darkTheme !== DEFAULT_DARK_THEME ? [`data-dark-theme="${darkTheme}"`] : []),
    ...(articleWidth !== DEFAULT_ARTICLE_WIDTH ? [`data-article-width="${articleWidth}"`] : []),
    ...(articleFont !== DEFAULT_ARTICLE_FONT ? [`data-article-font="${articleFont}"`] : [])
  ].join(' ');

  const response = await resolve(event, {
    transformPageChunk: ({ html }) =>
      htmlAttrs === 'lang="en"' ? html : html.replace('<html lang="en">', `<html ${htmlAttrs}>`)
  });

  const headers = new Headers(response.headers);
  if (isMcpPath) headers.set('access-control-allow-origin', '*');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('x-frame-options', 'DENY');
  headers.set('referrer-policy', pathname.startsWith('/s/') ? 'no-referrer' : 'same-origin');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
};
