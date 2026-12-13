import { describe, expect, it } from 'vitest';
import { extractHtmlSearchText, parseArtifactKind } from './artifact-kind.ts';

describe('artifact-kind helpers', () => {
  it('parses artifact kinds and defaults to markdown', () => {
    expect(parseArtifactKind('html')).toBe('html');
    expect(parseArtifactKind('markdown')).toBe('markdown');
    expect(parseArtifactKind(undefined)).toBe('markdown');
    expect(parseArtifactKind(null)).toBe('markdown');
    expect(parseArtifactKind('unknown')).toBe('markdown');
  });

  it('strips style, script, comments, and tags for FTS indexing', () => {
    const html = `<!doctype html>
      <html>
        <head>
          <style>.card { color: red; }</style>
        </head>
        <body>
          <!-- hidden comment -->
          <h1>Q4 Latency &amp; Throughput</h1>
          <p>Average p99 dropped to 82ms.</p>
          <script>const secretVar = 12345;</script>
        </body>
      </html>`;
    const text = extractHtmlSearchText(html);
    expect(text).toBe('Q4 Latency & Throughput Average p99 dropped to 82ms.');
    expect(text).not.toContain('secretVar');
    expect(text).not.toContain('.card');
    expect(text).not.toContain('hidden comment');
  });
});
