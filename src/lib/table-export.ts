export interface TableData {
  headers: string[];
  alignments: Array<'left' | 'center' | 'right' | null>;
  rows: string[][];
}

function getCellText(cell: Element): string {
  return (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function getCellAlign(cell: Element): 'left' | 'center' | 'right' | null {
  const attr = cell.getAttribute('align')?.toLowerCase();
  if (attr === 'left' || attr === 'center' || attr === 'right') return attr;
  const styleAlign = (cell as HTMLElement).style?.textAlign?.toLowerCase();
  if (styleAlign === 'left' || styleAlign === 'center' || styleAlign === 'right') {
    return styleAlign;
  }
  return null;
}

export function extractTableData(table: HTMLTableElement): TableData {
  const headRow = table.querySelector('thead tr');
  const headCells = headRow ? [...headRow.querySelectorAll('th, td')] : [];
  const headers = headCells.map(getCellText);
  const alignments = headCells.map(getCellAlign);

  const bodyRows = [...table.querySelectorAll('tbody tr')];
  const fallbackRows =
    headers.length === 0 && bodyRows.length === 0 ? [...table.querySelectorAll('tr')] : [];

  const rows = (bodyRows.length > 0 ? bodyRows : fallbackRows).map((tr) =>
    [...tr.querySelectorAll('th, td')].map(getCellText)
  );

  return { headers, alignments, rows };
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|');
}

export function tableToMarkdown({ headers, alignments, rows }: TableData): string {
  const colCount = Math.max(headers.length, ...rows.map((r) => r.length), 0);
  if (colCount === 0) return '';

  const padRow = (cells: string[]) => {
    const padded = Array.from({ length: colCount }, (_, i) => escapeMarkdownCell(cells[i] ?? ''));
    return `| ${padded.join(' | ')} |`;
  };

  const lines: string[] = [];
  if (headers.length > 0) {
    lines.push(padRow(headers));
    const sep = Array.from({ length: colCount }, (_, i) => {
      const align = alignments[i];
      if (align === 'center') return ':---:';
      if (align === 'right') return '---:';
      if (align === 'left') return ':---';
      return '---';
    });
    lines.push(`| ${sep.join(' | ')} |`);
  }

  for (const row of rows) {
    lines.push(padRow(row));
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function tableToCsv({ headers, rows }: TableData): string {
  const allRows = headers.length > 0 ? [headers, ...rows] : rows;
  return allRows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function tableToTsv({ headers, rows }: TableData): string {
  const allRows = headers.length > 0 ? [headers, ...rows] : rows;
  return allRows
    .map((row) => row.map((cell) => cell.replace(/[\t\r\n]+/g, ' ')).join('\t'))
    .join('\n');
}
