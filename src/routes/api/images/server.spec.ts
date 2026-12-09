import { describe, it, expect, vi } from 'vitest';
import { createTestEnv } from '../../mcp/test-env';
import { MAX_IMAGE_BYTES, createArtifact } from '#lib/server/artifacts.ts';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { POST } from './+server';

function makeEvent(formData: FormData) {
  const url = new URL('http://localhost:5173/api/images');
  const request = new Request(url, {
    method: 'POST',
    body: formData
  });
  return {
    request,
    url
  } as unknown as Parameters<typeof POST>[0];
}

describe('POST /api/images', () => {
  it('uploads a valid image to R2 and D1 and returns markdown', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    await createArtifact(env.db, {
      id: 'demo-doc',
      title: 'Demo Doc',
      content: '# Hello'
    });

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const formData = new FormData();
    formData.set('file', new File([pngBytes], 'diagram.png', { type: 'image/png' }));
    formData.set('artifact_id', 'demo-doc');

    const res = await POST(makeEvent(formData));
    expect(res.status).toBe(201);

    const body = (await res.json()) as {
      key: string;
      path: string;
      url: string;
      filename: string;
      markdown: string;
    };
    expect(body.key).toMatch(/\.png$/);
    expect(body.path).toBe(`/images/${encodeURIComponent(body.key)}`);
    expect(body.url).toBe(`http://localhost:5173${body.path}`);
    expect(body.filename).toBe('diagram.png');
    expect(body.markdown).toBe(`![diagram](${body.path})`);

    const stored = await env.images.get(body.key);
    expect(stored).not.toBeNull();
    expect(new Uint8Array(await new Response(stored!.body).arrayBuffer())).toEqual(pngBytes);
  });

  it('rejects unsupported MIME types with 400', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    const formData = new FormData();
    formData.set('file', new File(['hello'], 'notes.txt', { type: 'text/plain' }));

    const res = await POST(makeEvent(formData));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('Unsupported image type');
  });

  it('rejects oversized images with 400', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    const oversized = new Uint8Array(MAX_IMAGE_BYTES + 1);
    const formData = new FormData();
    formData.set('file', new File([oversized], 'huge.png', { type: 'image/png' }));

    const res = await POST(makeEvent(formData));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('exceeds maximum allowed size');
  });

  it('rejects missing file field with 400', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    const formData = new FormData();
    const res = await POST(makeEvent(formData));
    expect(res.status).toBe(400);
  });
});
