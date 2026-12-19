import { getEnv } from '#lib/server/cf-env.ts';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createMcpServer } from '#lib/server/mcp.ts';
import type { RequestHandler } from './$types';

const handleMcpRequest: RequestHandler = async ({ request, url }) => {
  const { DB: db, IMAGES: images } = getEnv();

  if (!db || !images) {
    return new Response(
      JSON.stringify({
        error: 'Missing Cloudflare bindings: DB (D1) and IMAGES (R2) must be configured.'
      }),
      {
        status: 500,
        headers: { 'content-type': 'application/json' }
      }
    );
  }

  const handler = createMcpHandler(() => createMcpServer({ db, images, origin: url.origin }));
  return handler.fetch(request);
};

export const POST: RequestHandler = handleMcpRequest;
export const GET: RequestHandler = handleMcpRequest;
export const DELETE: RequestHandler = handleMcpRequest;
