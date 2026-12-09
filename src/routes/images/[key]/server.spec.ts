import { describe, it, expect } from 'vitest';
import { GET } from './+server';
import { createTestEnv } from '../../mcp/test-env';

describe('GET /images/[key]', () => {
	it('serves an uploaded R2 image with content-type and etag caching', async () => {
		const env = createTestEnv();
		const bytes = new Uint8Array([137, 80, 78, 71]);
		await env.images.put('sample.png', bytes, {
			httpMetadata: { contentType: 'image/png' }
		});

		const res = await GET({
			params: { key: 'sample.png' },
			request: new Request('http://localhost:5173/images/sample.png'),
			platform: { env: { IMAGES: env.images } }
		} as unknown as Parameters<typeof GET>[0]);

		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('image/png');
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
		const etag = res.headers.get('etag');
		expect(etag).toBeTruthy();
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);

		const cachedRes = await GET({
			params: { key: 'sample.png' },
			request: new Request('http://localhost:5173/images/sample.png', {
				headers: { 'if-none-match': etag! }
			}),
			platform: { env: { IMAGES: env.images } }
		} as unknown as Parameters<typeof GET>[0]);

		expect(cachedRes.status).toBe(304);
	});

	it('returns 404 for unknown keys', async () => {
		const env = createTestEnv();
		const res = await GET({
			params: { key: 'missing.png' },
			request: new Request('http://localhost:5173/images/missing.png'),
			platform: { env: { IMAGES: env.images } }
		} as unknown as Parameters<typeof GET>[0]);

		expect(res.status).toBe(404);
	});
});
