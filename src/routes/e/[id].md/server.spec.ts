import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from '../../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { GET } from './+server';

describe('GET /e/[id].md', () => {
  it('returns raw markdown with text/markdown content-type', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'raw-note',
      title: 'Raw Note',
      content: '# Hello\n\nRaw markdown content.'
    });

    const res = await GET({
      params: { id: 'raw-note' },
      url: new URL('http://localhost:5173/e/raw-note.md')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBeNull();
    expect(await res.text()).toBe('# Hello\n\nRaw markdown content.');
  });

  it('adds Content-Disposition attachment header when ?download=1 is set', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'download-note',
      title: 'Download Note',
      content: 'Body text'
    });

    const res = await GET({
      params: { id: 'download-note' },
      url: new URL('http://localhost:5173/e/download-note.md?download=1')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="download-note.md"');
    expect(await res.text()).toBe('Body text');
  });

  it('returns 404 when artifact does not exist', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    const res = await GET({
      params: { id: 'missing-doc' },
      url: new URL('http://localhost:5173/e/missing-doc.md')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(404);
  });
});
