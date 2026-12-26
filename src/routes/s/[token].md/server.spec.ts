import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createArtifactShare, revokeShare } from '#lib/server/shares.ts';
import { createTestEnv } from '../../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { GET } from './+server';

describe('GET /s/[token].md', () => {
  it('returns raw markdown with rewritten share image paths and privacy headers', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'secret-internal-slug',
      title: 'Shared Architecture Note',
      content: '## Overview\n\n![diagram](/images/abc.png)\n'
    });
    const share = await createArtifactShare(
      env.db,
      'secret-internal-slug',
      'http://localhost:5173'
    );

    const res = await GET({
      params: { token: share.token },
      url: new URL(`http://localhost:5173/s/${share.token}.md`)
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toBeNull();
    const body = await res.text();
    expect(body).toContain(`/s/${share.token}/images/abc.png`);
    expect(body).not.toContain('(/images/abc.png)');
  });

  it('adds Content-Disposition using slugified title (not private artifact id) when ?download=1', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'private-slug-123',
      title: 'Shared Pitch Doc!',
      content: 'Hello shared world'
    });
    const share = await createArtifactShare(env.db, 'private-slug-123', 'http://localhost:5173');

    const res = await GET({
      params: { token: share.token },
      url: new URL(`http://localhost:5173/s/${share.token}.md?download=1`)
    } as unknown as Parameters<typeof GET>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="shared-pitch-doc.md"'
    );
    expect(await res.text()).toBe('Hello shared world');
  });

  it('returns 404 for revoked, missing, or HTML shares', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'md-doc',
      title: 'MD Doc',
      content: 'Body'
    });
    const mdShare = await createArtifactShare(env.db, 'md-doc', 'http://localhost:5173');
    await revokeShare(env.db, mdShare.token);

    const revokedRes = await GET({
      params: { token: mdShare.token },
      url: new URL(`http://localhost:5173/s/${mdShare.token}.md`)
    } as unknown as Parameters<typeof GET>[0]);
    expect(revokedRes.status).toBe(404);

    await createArtifact(env.db, {
      id: 'html-doc',
      title: 'HTML Doc',
      kind: 'html',
      content: '<h1>Hi</h1>'
    });
    const htmlShare = await createArtifactShare(env.db, 'html-doc', 'http://localhost:5173');

    const htmlRes = await GET({
      params: { token: htmlShare.token },
      url: new URL(`http://localhost:5173/s/${htmlShare.token}.md`)
    } as unknown as Parameters<typeof GET>[0]);
    expect(htmlRes.status).toBe(404);

    const missingRes = await GET({
      params: { token: 'nonexistent-token' },
      url: new URL('http://localhost:5173/s/nonexistent-token.md')
    } as unknown as Parameters<typeof GET>[0]);
    expect(missingRes.status).toBe(404);
  });
});
