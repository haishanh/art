export interface DiffLine {
  kind: 'equal' | 'add' | 'remove';
  text: string;
  oldLine?: number;
  newLine?: number;
}

export interface DiffHunk {
  lines: DiffLine[];
}

export interface LineDiffResult {
  added: number;
  removed: number;
  hunks: DiffHunk[];
}

function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  return text.split(/\r?\n/);
}

/**
 * Compute a lightweight line-by-line unified diff between `oldText` and `newText`,
 * grouped into hunks with `contextLines` of surrounding unchanged context.
 */
export function computeLineDiff(
  oldText: string,
  newText: string,
  contextLines = 3
): LineDiffResult {
  const a = splitLines(oldText);
  const b = splitLines(newText);

  // Trim common prefix & suffix to keep the DP matrix small even for long docs
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const aMid = a.slice(prefix, a.length - suffix);
  const bMid = b.slice(prefix, b.length - suffix);

  const raw: DiffLine[] = [];

  for (let i = 0; i < prefix; i++) {
    raw.push({ kind: 'equal', text: a[i], oldLine: i + 1, newLine: i + 1 });
  }

  const m = aMid.length;
  const n = bMid.length;

  if (m === 0 && n === 0) {
    // Identical
  } else if (m * n > 2_000_000) {
    // Safety fallback for unusually massive diffs
    for (let i = 0; i < m; i++) {
      raw.push({ kind: 'remove', text: aMid[i], oldLine: prefix + i + 1 });
    }
    for (let j = 0; j < n; j++) {
      raw.push({ kind: 'add', text: bMid[j], newLine: prefix + j + 1 });
    }
  } else {
    // Standard LCS DP over the trimmed middle slice
    const cols = n + 1;
    const dp = new Uint32Array((m + 1) * cols);

    for (let i = m - 1; i >= 0; i--) {
      const rowOffset = i * cols;
      const nextRowOffset = (i + 1) * cols;
      for (let j = n - 1; j >= 0; j--) {
        if (aMid[i] === bMid[j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (aMid[i] === bMid[j]) {
        raw.push({
          kind: 'equal',
          text: aMid[i],
          oldLine: prefix + i + 1,
          newLine: prefix + j + 1
        });
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
        raw.push({ kind: 'remove', text: aMid[i], oldLine: prefix + i + 1 });
        i++;
      } else {
        raw.push({ kind: 'add', text: bMid[j], newLine: prefix + j + 1 });
        j++;
      }
    }
    while (i < m) {
      raw.push({ kind: 'remove', text: aMid[i], oldLine: prefix + i + 1 });
      i++;
    }
    while (j < n) {
      raw.push({ kind: 'add', text: bMid[j], newLine: prefix + j + 1 });
      j++;
    }
  }

  for (let i = 0; i < suffix; i++) {
    const oldIdx = a.length - suffix + i;
    const newIdx = b.length - suffix + i;
    raw.push({ kind: 'equal', text: a[oldIdx], oldLine: oldIdx + 1, newLine: newIdx + 1 });
  }

  let added = 0;
  let removed = 0;
  const changedIndices: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i].kind === 'add') {
      added++;
      changedIndices.push(i);
    } else if (raw[i].kind === 'remove') {
      removed++;
      changedIndices.push(i);
    }
  }

  if (changedIndices.length === 0) {
    return { added: 0, removed: 0, hunks: [] };
  }

  // Group changed lines into hunks with surrounding context
  const hunks: DiffHunk[] = [];
  let hunkStart = Math.max(0, changedIndices[0] - contextLines);
  let hunkEnd = Math.min(raw.length - 1, changedIndices[0] + contextLines);

  for (let k = 1; k < changedIndices.length; k++) {
    const idx = changedIndices[k];
    const nextStart = Math.max(0, idx - contextLines);
    const nextEnd = Math.min(raw.length - 1, idx + contextLines);

    if (nextStart <= hunkEnd + 1) {
      hunkEnd = Math.max(hunkEnd, nextEnd);
    } else {
      hunks.push({ lines: raw.slice(hunkStart, hunkEnd + 1) });
      hunkStart = nextStart;
      hunkEnd = nextEnd;
    }
  }
  hunks.push({ lines: raw.slice(hunkStart, hunkEnd + 1) });

  return { added, removed, hunks };
}
