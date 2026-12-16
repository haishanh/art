import { describe, it, expect, vi } from 'vitest';
import { createArtifact, updateArtifact } from './artifacts.ts';
import {
  createArtifactShare,
  extractImageKeys,
  getActiveShare,
  isLikelyBotUserAgent,
  listShares,
  recordShareView,
  refreshArtifactShare,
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

  it('buckets share views by UTC day and aggregates total, 7d, and 30d counts', async () => {
    const env = createTestEnv();
    await createArtifact(env.db, {
      id: 'analytics-doc',
      title: 'Analytics Doc',
      content: 'Hello'
    });

    const share = await createArtifactShare(env.db, 'analytics-doc', 'https://art.example');
    const now = new Date('2026-12-11T12:00:00.000Z');
    const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

    // 2 views today, 1 view 5 days ago (within 7d), 3 views 15 days ago (within 30d), 1 view 45 days ago (older)
    await recordShareView(env.db, share.token, now);
    await recordShareView(env.db, share.token, now);
    await recordShareView(env.db, share.token, daysAgo(5));
    await recordShareView(env.db, share.token, daysAgo(15));
    await recordShareView(env.db, share.token, daysAgo(15));
    await recordShareView(env.db, share.token, daysAgo(15));
    await recordShareView(env.db, share.token, daysAgo(45));

    const listed = await listShares(env.db, 'https://art.example', {
      artifactId: 'analytics-doc',
      now
    });
    expect(listed).toHaveLength(1);
    expect(listed[0].views).toEqual({
      total: 7,
      last_7d: 3,
      last_30d: 6,
      last_viewed_day: '2026-12-11'
    });
  });

  it('identifies common preview bots and crawlers without blocking normal browsers', () => {
    expect(isLikelyBotUserAgent('Slackbot-LinkExpanding 1.0')).toBe(true);
    expect(isLikelyBotUserAgent('TelegramBot (like TwitterBot)')).toBe(true);
    expect(isLikelyBotUserAgent('curl/8.7.1')).toBe(true);
    expect(
      isLikelyBotUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      )
    ).toBe(false);
    expect(isLikelyBotUserAgent(null)).toBe(false);
  });

  it('supports custom share links with validation and collision protection', async () => {
    const env = createTestEnv();
    await createArtifact(env.db, {
      id: 'svelte-guide',
      title: 'How Svelte Works',
      content: 'Version 1'
    });

    const share = await createArtifactShare(env.db, 'svelte-guide', 'https://art.example', {
      token: 'How-Svelte-Works-Z8CD'
    });
    expect(share.token).toBe('how-svelte-works-z8cd');
    expect(share.url).toBe('https://art.example/s/how-svelte-works-z8cd');

    await expect(
      createArtifactShare(env.db, 'svelte-guide', 'https://art.example', {
        token: 'how-svelte-works-z8cd'
      })
    ).rejects.toThrow('already taken');

    await expect(
      createArtifactShare(env.db, 'svelte-guide', 'https://art.example', { token: 'ab' })
    ).rejects.toThrow('Custom link');

    await expect(
      createArtifactShare(env.db, 'svelte-guide', 'https://art.example', { token: 'bad.md' })
    ).rejects.toThrow('Custom link');

    // Revoked tokens remain reserved so old URLs cannot be silently hijacked
    await revokeShare(env.db, 'how-svelte-works-z8cd');
    await expect(
      createArtifactShare(env.db, 'svelte-guide', 'https://art.example', {
        token: 'how-svelte-works-z8cd'
      })
    ).rejects.toThrow('already taken');
  });

  it('refreshes an active share in place while preserving URL and view stats', async () => {
    const env = createTestEnv();
    await createArtifact(env.db, {
      id: 'living-doc',
      title: 'Draft v1',
      content: 'Old body ![img](/images/old.png)',
      tags: ['v1']
    });
    await createArtifact(env.db, {
      id: 'other-doc',
      title: 'Other',
      content: 'Other body'
    });

    const share = await createArtifactShare(env.db, 'living-doc', 'https://art.example', {
      token: 'living-doc-link',
      expiresInDays: 30
    });
    const newerShare = await createArtifactShare(env.db, 'living-doc', 'https://art.example', {
      token: 'living-doc-newer'
    });
    await recordShareView(env.db, share.token);
    await recordShareView(env.db, share.token);

    await updateArtifact(env.db, 'living-doc', {
      title: 'Final v2',
      content: 'Updated body ![img](/images/new.png)',
      tags: ['v2']
    });

    // Cannot refresh another artifact's share
    await expect(
      refreshArtifactShare(env.db, 'other-doc', share.token, 'https://art.example')
    ).rejects.toThrow('not found');

    const refreshed = await refreshArtifactShare(
      env.db,
      'living-doc',
      share.token,
      'https://art.example'
    );
    expect(refreshed.token).toBe('living-doc-link');
    expect(refreshed.title).toBe('Final v2');
    expect(refreshed.tags).toEqual(['v2']);
    expect(refreshed.image_keys).toEqual(['new.png']);
    expect(refreshed.expires_at).toBe(share.expires_at);
    expect(refreshed.views.total).toBe(2);

    // Refreshing an older share preserves original creation order (does not jump to top)
    const listedAfterRefresh = await listShares(env.db, 'https://art.example', {
      artifactId: 'living-doc'
    });
    expect(listedAfterRefresh.map((s) => s.token)).toEqual([newerShare.token, share.token]);

    const active = await getActiveShare(env.db, share.token, 'https://art.example');
    expect(active?.content).toBe('Updated body ![img](/images/new.png)');

    // Revoked share cannot be refreshed
    await revokeShare(env.db, share.token);
    await expect(
      refreshArtifactShare(env.db, 'living-doc', share.token, 'https://art.example')
    ).rejects.toThrow('not found');
  });

  it('stores and preserves an owner-only private note without exposing it on getActiveShare', async () => {
    const { db } = createTestEnv();
    await createArtifact(db, {
      id: 'noted-doc',
      title: 'Noted Doc',
      content: 'v1'
    });

    const created = await createArtifactShare(db, 'noted-doc', 'https://art.example', {
      token: 'noted-link',
      note: '  Shared in Discord #svelte  '
    });
    expect(created.note).toBe('Shared in Discord #svelte');

    const listed = await listShares(db, 'https://art.example', { artifactId: 'noted-doc' });
    expect(listed[0]?.note).toBe('Shared in Discord #svelte');

    // Public snapshot lookup does not query or expose the private note
    const publicShare = await getActiveShare(db, 'noted-link', 'https://art.example');
    expect(publicShare).not.toBeNull();
    expect(publicShare?.note).toBeNull();

    // Refreshing the snapshot preserves the private note
    await updateArtifact(db, 'noted-doc', { content: 'v2' });
    const refreshed = await refreshArtifactShare(
      db,
      'noted-doc',
      'noted-link',
      'https://art.example'
    );
    expect(refreshed.note).toBe('Shared in Discord #svelte');
  });
});
