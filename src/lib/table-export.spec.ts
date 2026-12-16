import { describe, expect, it } from 'vitest';
import { tableToCsv, tableToMarkdown, tableToTsv, type TableData } from './table-export.ts';

describe('table-export', () => {
  const sample: TableData = {
    headers: ['Feature', 'Status', 'Notes'],
    alignments: ['left', 'center', 'right'],
    rows: [
      ['Markdown', '100%', 'CommonMark | GFM'],
      ['CSV', 'Ready', 'Contains, "quotes" & commas']
    ]
  };

  it('serializes table to GFM Markdown preserving alignments and escaping pipes', () => {
    expect(tableToMarkdown(sample)).toBe(
      [
        '| Feature | Status | Notes |',
        '| :--- | :---: | ---: |',
        '| Markdown | 100% | CommonMark \\| GFM |',
        '| CSV | Ready | Contains, "quotes" & commas |'
      ].join('\n')
    );
  });

  it('serializes table to RFC 4180 CSV', () => {
    expect(tableToCsv(sample)).toBe(
      [
        'Feature,Status,Notes',
        'Markdown,100%,CommonMark | GFM',
        'CSV,Ready,"Contains, ""quotes"" & commas"'
      ].join('\n')
    );
  });

  it('serializes table to TSV', () => {
    expect(tableToTsv(sample)).toBe(
      [
        'Feature\tStatus\tNotes',
        'Markdown\t100%\tCommonMark | GFM',
        'CSV\tReady\tContains, "quotes" & commas'
      ].join('\n')
    );
  });
});
