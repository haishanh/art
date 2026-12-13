import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from '../../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { GET } from './+server';

describe('GET /e/[id].html', () => {
  let db: D1Database;

  beforeEach(() => {
    const env = createTestEnv();
    db = env.db;
    mockEnv.DB = env.db;
  });

  it('serves standalone HTML artifacts with sandbox CSP header', async () => {
    await createArtifact(db, {
      id: 'demo-html',
      title: 'Demo HTML',
      kind: 'html',
      content: '<h1>Hello</h1>'
    });

    const res = await GET({
      params: { id: 'demo-html' },
      url: new URL('http://localhost:5173/e/demo-html.html')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    const body = await res.text();
    expect(body).toContain('data-art-theme-fallback');
    expect(body).toContain('--bg: #ffffff');
    expect(body).toContain('prefers-color-scheme: dark');
    expect(body).toContain('<h1>Hello</h1>');
  });

  it('adds Content-Disposition attachment header when ?download=1 is set', async () => {
    await createArtifact(db, {
      id: 'download-html',
      title: 'Download HTML',
      kind: 'html',
      content: '<p>Saved</p>'
    });

    const res = await GET({
      params: { id: 'download-html' },
      url: new URL('http://localhost:5173/e/download-html.html?download=1')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="download-html.html"'
    );
  });

  it('returns 404 for markdown artifacts', async () => {
    await createArtifact(db, {
      id: 'plain-md',
      title: 'Plain MD',
      kind: 'markdown',
      content: '## Hello'
    });

    const res = await GET({
      params: { id: 'plain-md' },
      url: new URL('http://localhost:5173/e/plain-md.html')
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(404);
  });
});
