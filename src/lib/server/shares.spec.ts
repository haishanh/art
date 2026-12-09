import { describe, it, expect, vi } from 'vitest';
import { createArtifact, updateArtifact } from './artifacts.ts';
import {
  createArtifactShare,
  extractImageKeys,
  getActiveShare,
  listShares,
  revokeShare,
  rewriteShareImagePaths
} from './shares.ts';
import { createTestEnv } from '../../routes/mcp/test-env';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { GET as getShareImage } from '../../routes/s/[token]/images/[key]/+server';

describe('artifact public snapshot shares', () => {
  it('captures an immutable snapshot that is unaffected by later edits', async () => {
    const env = createTestEnv();
    await createArtifact(env.db, {
      id: 'spec-doc',
      title: 'Original Title',
      tags: ['v1'],
      content: 'Original body with ![img](/images/allowed.png).'
    });

    const share = await createArtifactShare(env.db, 'spec-doc', 'https://art.example');
    expect(share.url).toBe(`https://art.example/s/${share.token}`);
    expect(share.image_keys).toEqual(['allowed.png']);

    // Edit original artifact after creating snapshot
    await updateArtifact(env.db, 'spec-doc', {
      title: 'Updated Private Title',
      tags: ['v2'],
      content: 'Private secret edits ![secret](/images/secret.png)'
    });

    const loaded = await getActiveShare(env.db, share.token, 'https://art.example');
    expect(loaded).not.toBeNull();
    expect(loaded!.title).toBe('Original Title');
    expect(loaded!.tags).toEqual(['v1']);
    expect(loaded!.content).toBe('Original body with ![img](/images/allowed.png).');
    expect(loaded!.image_keys).toEqual(['allowed.png']);
  });

  it('rewrites only allowlisted image links for the snapshot', () => {
    const content = '![a](/images/a.png) and ![b](/images/b.png)';
    expect(extractImageKeys(content)).toEqual(['a.png', 'b.png']);
    expect(rewriteShareImagePaths(content, 'tok123', ['a.png'])).toBe(
      '![a](/s/tok123/images/a.png) and ![b](/images/b.png)'
    );
  });

  it('serves only allowlisted images on /s/[token]/images/[key] and blocks unreferenced or revoked keys', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    await createArtifact(env.db, {
      id: 'img-doc',
      title: 'Image Doc',
      content: 'See ![public](/images/public.png)'
    });

    const publicBytes = new Uint8Array([1, 2, 3, 4]);
    const privateBytes = new Uint8Array([9, 9, 9, 9]);
    await env.images.put('public.png', publicBytes, {
      httpMetadata: { contentType: 'image/png' }
    });
    await env.images.put('private.png', privateBytes, {
      httpMetadata: { contentType: 'image/png' }
    });

    const share = await createArtifactShare(env.db, 'img-doc', 'https://art.example');

    const okRes = await getShareImage({
      params: { token: share.token, key: 'public.png' },
      request: new Request(`https://art.example/s/${share.token}/images/public.png`)
    } as unknown as Parameters<typeof getShareImage>[0]);
    expect(okRes.status).toBe(200);
    expect(new Uint8Array(await okRes.arrayBuffer())).toEqual(publicBytes);

    const blockedRes = await getShareImage({
      params: { token: share.token, key: 'private.png' },
      request: new Request(`https://art.example/s/${share.token}/images/private.png`)
    } as unknown as Parameters<typeof getShareImage>[0]);
    expect(blockedRes.status).toBe(404);

    // Revoke share -> image is immediately inaccessible
    expect(await revokeShare(env.db, share.token)).toBe(true);
    expect(await revokeShare(env.db, share.token)).toBe(false);

    const afterRevokeRes = await getShareImage({
      params: { token: share.token, key: 'public.png' },
      request: new Request(`https://art.example/s/${share.token}/images/public.png`)
    } as unknown as Parameters<typeof getShareImage>[0]);
    expect(afterRevokeRes.status).toBe(404);
  });

  it('excludes expired and revoked shares from getActiveShare and listShares', async () => {
    const env = createTestEnv();
    await createArtifact(env.db, {
      id: 'exp-doc',
      title: 'Expiry Doc',
      content: 'Hello'
    });

    const active = await createArtifactShare(env.db, 'exp-doc', 'https://art.example', {
      expiresInDays: 7
    });
    const expiring = await createArtifactShare(env.db, 'exp-doc', 'https://art.example', {
      expiresInDays: 1
    });

    // Force-expire the second share in D1
    await env.db
      .prepare('UPDATE artifact_shares SET expires_at = ? WHERE token = ?')
      .bind('2000-01-01T00:00:00.000Z', expiring.token)
      .run();

    expect(await getActiveShare(env.db, active.token)).not.toBeNull();
    expect(await getActiveShare(env.db, expiring.token)).toBeNull();

    const listed = await listShares(env.db, 'https://art.example', { artifactId: 'exp-doc' });
    expect(listed.map((s) => s.token)).toEqual([active.token]);
  });
});
