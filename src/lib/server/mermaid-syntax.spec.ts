import { render as renderPele } from 'pele';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';
import {
  extractMermaidBlocks,
  getMermaidSyntaxCatalog,
  lookupMermaidSyntax,
  MERMAID_SYNTAX_ENTRIES,
  validateMermaidBlocks
} from './mermaid-syntax.ts';

describe('mermaid-syntax', () => {
  it('every syntax template renders cleanly with Pele', () => {
    expect(MERMAID_SYNTAX_ENTRIES.length).toBeGreaterThanOrEqual(20);
    for (const entry of MERMAID_SYNTAX_ENTRIES) {
      const { svg } = renderPele(entry.example);
      expect(svg, `template "${entry.id}" should produce SVG`).toContain('<svg');
    }
  });

  it('lookupMermaidSyntax resolves ids, keywords, and case/beta variants', () => {
    expect(lookupMermaidSyntax('architecture-beta')?.id).toBe('architecture');
    expect(lookupMermaidSyntax('Architecture')?.id).toBe('architecture');
    expect(lookupMermaidSyntax('treeView-beta')?.id).toBe('treeview');
    expect(lookupMermaidSyntax('C4Component')?.id).toBe('c4');
    expect(lookupMermaidSyntax('quadrantChart')?.id).toBe('quadrant');
    expect(lookupMermaidSyntax('wardley')?.id).toBe('wardley');
    expect(lookupMermaidSyntax('nonexistent-diagram')).toBeNull();
  });

  it('getMermaidSyntaxCatalog lists all entries without full examples', () => {
    const catalog = getMermaidSyntaxCatalog();
    expect(catalog.length).toBe(MERMAID_SYNTAX_ENTRIES.length);
    for (const item of catalog) {
      expect(item).not.toHaveProperty('example');
      expect(item.keywords.length).toBeGreaterThan(0);
    }
  });

  it('extractMermaidBlocks finds backtick and tilde fences with 1-based line numbers', () => {
    const md = [
      '## Intro',
      '',
      '```ts',
      'const x = 1;',
      '```',
      '',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '',
      '~~~mermaid',
      'pie',
      '  "A" : 10',
      '~~~'
    ].join('\n');

    const blocks = extractMermaidBlocks(md);
    expect(blocks).toEqual([
      { line: 7, source: 'flowchart LR\n  A --> B' },
      { line: 12, source: 'pie\n  "A" : 10' }
    ]);
  });

  it('validateMermaidBlocks returns empty array for valid diagrams and warnings for invalid ones', () => {
    const validMd = [
      '## Architecture',
      '```mermaid',
      'radar-beta',
      '  axis a["A"], b["B"], c["C"]',
      '  curve x["X"]{1, 2, 3}',
      '```'
    ].join('\n');
    expect(validateMermaidBlocks(validMd)).toEqual([]);

    const invalidMd = [
      '## Broken',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '',
      '```mermaid',
      'notARealDiagramType',
      '  foo -> bar',
      '```'
    ].join('\n');

    const warnings = validateMermaidBlocks(invalidMd);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({
      block: 2,
      line: 7
    });
    expect(warnings[0].message.length).toBeGreaterThan(0);
  });

  it('renderMarkdown emits mermaid-diagram placeholders with data-mermaid-source', async () => {
    const md = [
      '```mermaid',
      'sankey',
      'A,B,10',
      '```',
      '',
      '```mermaid',
      'sankey',
      'C,D,20',
      '```'
    ].join('\n');

    const { html } = await renderMarkdown(md);
    expect(html).toContain('class="mermaid-diagram"');
    expect(html).toContain('data-mermaid-source="sankey\nA,B,10"');
    expect(html).toContain('data-mermaid-source="sankey\nC,D,20"');
    expect(html).toContain('class="mermaid-fallback"');
  });
});
