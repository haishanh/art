import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from './mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { load } from './+page.server';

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
    expect(filtered.artifacts.map((a: { id: string }) => a.id)).toEqual(['second-doc']);

    const byTag = await load({
      url: new URL('http://localhost/?tag=intro')
    } as unknown as Parameters<typeof load>[0]);
    if (!byTag) throw new Error('Expected tag-filtered load result');

    expect(byTag.tag).toBe('intro');
    expect(byTag.artifacts.map((a: { id: string }) => a.id)).toEqual(['first-doc']);
  });
});
