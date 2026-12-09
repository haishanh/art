import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from '../../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { GET } from './+server';

describe('GET /api/search', () => {
  it('returns recent artifacts when query is empty and matches FTS when query is provided', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'katex-notes',
      title: 'KaTeX Math Notes',
      tags: ['math'],
      content: 'Server-side math rendering with KaTeX.'
    });
    await createArtifact(env.db, {
      id: 'oauth-guide',
      title: 'OAuth 2.1 Guide',
      tags: ['auth'],
      content: 'PKCE and bearer tokens for MCP.'
    });

    const allRes = await GET({
      url: new URL('http://localhost:5173/api/search')
    } as unknown as Parameters<typeof GET>[0]);
    expect(allRes.status).toBe(200);
    const allBody = (await allRes.json()) as { artifacts: Array<{ id: string }> };
    expect(allBody.artifacts).toHaveLength(2);

    const searchRes = await GET({
      url: new URL('http://localhost:5173/api/search?q=katex')
    } as unknown as Parameters<typeof GET>[0]);
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as { artifacts: Array<{ id: string }> };
    expect(searchBody.artifacts.map((a) => a.id)).toEqual(['katex-notes']);
  });
});
