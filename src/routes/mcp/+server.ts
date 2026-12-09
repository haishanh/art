import { getEnv } from '#lib/server/cf-env.ts';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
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

  const server = createMcpServer({ db, images, origin: url.origin });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });

  await server.connect(transport);
  return transport.handleRequest(request);
};

export const POST: RequestHandler = handleMcpRequest;
export const GET: RequestHandler = handleMcpRequest;
export const DELETE: RequestHandler = handleMcpRequest;
