import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from '../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { _PAGE_SIZE, load } from './+page.server';

describe('/ home page server load', () => {
  it('lists existing artifacts from D1', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'first-doc',
      title: 'First Doc',
      content: '# First',
      tags: ['intro']
    });
    await createArtifact(env.db, {
      id: 'second-doc',
      title: 'Second Doc',
      content: '# Second',
      tags: ['notes']
    });

    const result = await load({
      url: new URL('http://localhost/')
    } as unknown as Parameters<typeof load>[0]);
    if (!result) throw new Error('Expected load result');

    expect(result.query).toBe('');
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.totalPages).toBe(1);
    expect(result.artifacts).toHaveLength(2);
    expect(result.artifacts.map((a: { id: string }) => a.id)).toEqual(
      expect.arrayContaining(['first-doc', 'second-doc'])
    );

    const filtered = await load({
      url: new URL('http://localhost/?q=Second')
    } as unknown as Parameters<typeof load>[0]);
    if (!filtered) throw new Error('Expected filtered load result');

    expect(filtered.query).toBe('Second');
    expect(filtered.tag).toBe('');
    expect(filtered.total).toBe(1);
    expect(filtered.artifacts.map((a: { id: string }) => a.id)).toEqual(['second-doc']);

    const byTag = await load({
      url: new URL('http://localhost/?tag=intro')
    } as unknown as Parameters<typeof load>[0]);
    if (!byTag) throw new Error('Expected tag-filtered load result');

    expect(byTag.tag).toBe('intro');
    expect(byTag.total).toBe(1);
    expect(byTag.artifacts.map((a: { id: string }) => a.id)).toEqual(['first-doc']);
  });

  it('paginates artifacts across multiple pages', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    const count = _PAGE_SIZE + 3;
    for (let i = 1; i <= count; i++) {
      await createArtifact(env.db, {
        id: `doc-${String(i).padStart(2, '0')}`,
        title: `Document ${i}`,
        content: `Body ${i}`
      });
    }

    const page1 = await load({
      url: new URL('http://localhost/?page=1')
    } as unknown as Parameters<typeof load>[0]);
    if (!page1) throw new Error('Expected page 1 result');
    expect(page1.total).toBe(count);
    expect(page1.totalPages).toBe(2);
    expect(page1.page).toBe(1);
    expect(page1.artifacts).toHaveLength(_PAGE_SIZE);

    const page2 = await load({
      url: new URL('http://localhost/?page=2')
    } as unknown as Parameters<typeof load>[0]);
    if (!page2) throw new Error('Expected page 2 result');
    expect(page2.page).toBe(2);
    expect(page2.artifacts).toHaveLength(3);

    // Clamps out-of-range page to last page
    const clamped = await load({
      url: new URL('http://localhost/?page=99')
    } as unknown as Parameters<typeof load>[0]);
    if (!clamped) throw new Error('Expected clamped result');
    expect(clamped.page).toBe(2);
  });
});
