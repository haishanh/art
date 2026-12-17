import { describe, expect, it, vi } from 'vitest';
import { createTestEnv } from '../../../../mcp/test-env';
import { MAX_IMAGE_BYTES, createArtifact } from '#lib/server/artifacts.ts';
import {
  IMAGE_UPLOAD_TOKEN_TTL_SECONDS,
  createImageUploadToken
} from '#lib/server/image-uploads.ts';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { PUT } from './+server';

function makeEvent(token: string, body: BodyInit | null, contentType?: string) {
  const url = new URL(`http://localhost:5173/api/images/upload/${token}`);
  const headers = new Headers();
  if (contentType) headers.set('content-type', contentType);
  const request = new Request(url, {
    method: 'PUT',
    headers,
    body
  });
  return {
    params: { token },
    request,
    url
  } as unknown as Parameters<typeof PUT>[0];
}

describe('PUT /api/images/upload/[token]', () => {
  it('uploads raw binary image once and rejects token reuse', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    await createArtifact(env.db, {
      id: 'launch-post',
      title: 'Launch Post',
      content: '# Hello'
    });

    const grant = await createImageUploadToken(env.db, 'http://localhost:5173', {
      content_type: 'image/webp',
      filename: 'mcp-clients.webp',
      artifact_id: 'launch-post'
    });

    expect(grant.method).toBe('PUT');
    expect(grant.upload_url).toBe(`http://localhost:5173/api/images/upload/${grant.token}`);
    expect(grant.curl_command).toContain(grant.upload_url);

    const webpBytes = new Uint8Array([82, 73, 70, 70, 12, 0, 0, 0, 87, 69, 66, 80]);
    const res = await PUT(makeEvent(grant.token, webpBytes, 'image/webp'));
    expect(res.status).toBe(201);

    const body = (await res.json()) as {
      key: string;
      path: string;
      url: string;
      filename: string;
      content_type: string;
      size: number;
      markdown: string;
    };
    expect(body.key).toMatch(/\.webp$/);
    expect(body.filename).toBe('mcp-clients.webp');
    expect(body.content_type).toBe('image/webp');
    expect(body.size).toBe(webpBytes.byteLength);
    expect(body.markdown).toBe(`![mcp-clients](${body.path})`);

    const stored = await env.images.get(body.key);
    expect(stored).not.toBeNull();
    expect(new Uint8Array(await new Response(stored!.body).arrayBuffer())).toEqual(webpBytes);

    // Second upload with the same token must fail with 410 Gone
    const reuseRes = await PUT(makeEvent(grant.token, webpBytes, 'image/webp'));
    expect(reuseRes.status).toBe(410);
  });

  it('rejects unknown tokens with 404 and expired tokens with 410', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    const bytes = new Uint8Array([1, 2, 3, 4]);
    const missingRes = await PUT(makeEvent('nonexistent-token', bytes, 'image/png'));
    expect(missingRes.status).toBe(404);

    const expiredGrant = await createImageUploadToken(
      env.db,
      'http://localhost:5173',
      { content_type: 'image/png', filename: 'old.png' },
      Date.now() - (IMAGE_UPLOAD_TOKEN_TTL_SECONDS + 10) * 1000
    );
    const expiredRes = await PUT(makeEvent(expiredGrant.token, bytes, 'image/png'));
    expect(expiredRes.status).toBe(410);
  });

  it('rejects Content-Type mismatch, empty body, and oversized body without burning token', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    const grant = await createImageUploadToken(env.db, 'http://localhost:5173', {
      content_type: 'image/png',
      filename: 'shot.png'
    });

    const mismatch = await PUT(makeEvent(grant.token, new Uint8Array([1, 2, 3]), 'image/jpeg'));
    expect(mismatch.status).toBe(400);

    const empty = await PUT(makeEvent(grant.token, new Uint8Array([]), 'image/png'));
    expect(empty.status).toBe(400);

    const huge = await PUT(
      makeEvent(grant.token, new Uint8Array(MAX_IMAGE_BYTES + 1), 'image/png')
    );
    expect(huge.status).toBe(413);

    // Token is still valid after rejected requests
    const ok = await PUT(makeEvent(grant.token, new Uint8Array([137, 80, 78, 71]), 'image/png'));
    expect(ok.status).toBe(201);
  });

  it('rejects minting a token for a nonexistent artifact_id', async () => {
    const env = createTestEnv();
    await expect(
      createImageUploadToken(env.db, 'http://localhost:5173', {
        content_type: 'image/webp',
        artifact_id: 'does-not-exist'
      })
    ).rejects.toThrow(/not found/i);
  });
});
