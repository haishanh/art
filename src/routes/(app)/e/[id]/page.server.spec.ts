import { describe, it, expect, vi } from 'vitest';
import { createArtifact } from '#lib/server/artifacts.ts';
import { createTestEnv } from '../../../mcp/test-env';

const mockEnv: { DB?: D1Database } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { actions, load } from './+page.server';

describe('/e/[id] page server load', () => {
  it('loads an artifact from D1 and renders sanitized GFM markdown to HTML', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    // Seed an old-version cache row to verify background pruning sweeps it on cache miss
    await env.db
      .prepare('INSERT INTO render_cache (cache_key, html, toc, created_at) VALUES (?, ?, ?, ?)')
      .bind('v1-old:deadbeef', '<p>stale</p>', '[]', '2025-01-01T00:00:00.000Z')
      .run();

    await createArtifact(env.db, {
      id: 'hello-doc',
      title: 'Hello Doc',
      tags: ['guide'],
      content: [
        '## Overview',
        '',
        '### Details',
        '',
        '### Complexity $O(n \\log n)$',
        '',
        'See ![diagram](/images/test.png) and [bad](javascript:alert(1)).',
        '',
        '<script>alert("xss")</script>',
        '',
        '| Col A | Col B |',
        '| --- | --- |',
        '| 1 | 2 |',
        '',
        '```ts',
        'const answer: number = 42;',
        '```',
        '',
        '```unknownlang',
        'plain fallback',
        '```',
        '',
        '```mermaid',
        'flowchart LR',
        '  A[Client] --> B[Worker]',
        '```',
        '',
        '> [!WARNING]',
        '> Keep secrets out of git.',
        '',
        'Inline math $E = mc^2$ and display math:',
        '',
        '$$',
        '\\int_0^1 x^2 \\, dx = \\frac{1}{3}',
        '$$'
      ].join('\n')
    });

    const result = await load({
      params: { id: 'hello-doc' },
      url: new URL('http://localhost:5173/e/hello-doc')
    } as unknown as Parameters<typeof load>[0]);

    if (!result) {
      throw new Error('Expected load to return page data');
    }

    expect(result.artifact.id).toBe('hello-doc');
    expect(result.artifact.title).toBe('Hello Doc');
    expect(result.artifact.tags).toEqual(['guide']);
    expect(result.html).toContain(
      '<h2 id="overview">Overview<a href="#overview" class="heading-anchor" aria-label="Link to Overview">#</a></h2>'
    );
    expect(result.html).toContain(
      '<h3 id="details">Details<a href="#details" class="heading-anchor" aria-label="Link to Details">#</a></h3>'
    );
    expect(result.toc).toEqual([
      { id: 'overview', text: 'Overview', depth: 2 },
      { id: 'details', text: 'Details', depth: 3 },
      { id: 'complexity-on-log-n', text: 'Complexity O(n \\log n)', depth: 3 }
    ]);
    expect(result.html).toContain('<img src="/images/test.png" alt="diagram">');
    expect(result.html).toContain('<table>');
    expect(result.html).toContain('<pre><code class="language-ts">');
    expect(result.html).toContain('plain fallback');
    expect(result.html).toContain('class="mermaid-diagram"');
    expect(result.html).toContain('data-mermaid-source=');
    expect(result.html).toContain('class="mermaid-fallback"');
    expect(result.html).toContain('class="callout callout-warning"');
    expect(result.html).toContain('<p class="callout-title"><span class="callout-icon"><svg');
    expect(result.html).toContain('</span>Warning</p>');
    expect(result.html).toContain('Keep secrets out of git.');
    expect(result.html).toContain('class="katex"');
    expect(result.html).toContain('class="katex-display"');
    expect(result.html).not.toContain('<script>');
    expect(result.html).not.toContain('javascript:');

    // Verify rendered HTML + TOC were persisted and old-version cache rows were pruned
    const cachedRows = await env.db
      .prepare('SELECT cache_key, html, toc FROM render_cache')
      .all<{ cache_key: string; html: string; toc: string }>();
    expect(cachedRows.results).toHaveLength(1);
    expect(cachedRows.results[0]?.html).toBe(result.html);
    expect(JSON.parse(cachedRows.results[0]?.toc ?? '[]')).toEqual(result.toc);
  });

  it('throws 404 when artifact is not found', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await expect(
      load({
        params: { id: 'does-not-exist' },
        url: new URL('http://localhost:5173/e/does-not-exist')
      } as unknown as Parameters<typeof load>[0])
    ).rejects.toMatchObject({ status: 404 });
  });

  it('toggles pinned without changing updated_at', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;

    await createArtifact(env.db, {
      id: 'pin-doc',
      title: 'Pin Doc',
      content: '# Pin'
    });
    await env.db
      .prepare('UPDATE artifacts SET updated_at = ? WHERE id = ?')
      .bind('2020-01-01T00:00:00.000Z', 'pin-doc')
      .run();

    const result = await actions.togglePin({
      params: { id: 'pin-doc' }
    } as unknown as Parameters<typeof actions.togglePin>[0]);
    expect(result).toEqual({ pinned: true });

    const row = await env.db
      .prepare('SELECT pinned, updated_at FROM artifacts WHERE id = ?')
      .bind('pin-doc')
      .first<{ pinned: number; updated_at: string }>();
    expect(row).toEqual({ pinned: 1, updated_at: '2020-01-01T00:00:00.000Z' });
  });
});
