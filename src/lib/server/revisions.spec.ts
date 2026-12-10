import { describe, it, expect, beforeEach } from 'vitest';
import { createTestEnv } from '../../routes/mcp/test-env';
import {
  MAX_ARTIFACT_REVISIONS,
  createArtifact,
  getArtifact,
  getArtifactRevision,
  listArtifactRevisions,
  patchArtifact,
  restoreArtifactRevision,
  updateArtifact
} from './artifacts';
import { computeLineDiff } from './diff';

let env: ReturnType<typeof createTestEnv>;

beforeEach(() => {
  env = createTestEnv();
});

describe('artifact revision history & line diff', () => {
  it('snapshots previous versions on update/patch, skips pin-only toggles, and restores non-destructively', async () => {
    await createArtifact(env.db, {
      id: 'notes',
      title: 'Notes v1',
      content: 'Line 1\nLine 2',
      tags: ['v1']
    });

    // No revisions yet on initial creation
    expect(await listArtifactRevisions(env.db, 'notes')).toHaveLength(0);

    // Pin-only toggle must NOT create a revision
    await updateArtifact(env.db, 'notes', { pinned: true });
    expect(await listArtifactRevisions(env.db, 'notes')).toHaveLength(0);

    // Update creates a snapshot of v1
    await updateArtifact(env.db, 'notes', {
      title: 'Notes v2',
      content: 'Line 1\nLine 2\nLine 3',
      tags: ['v2']
    });

    const afterUpdate = await listArtifactRevisions(env.db, 'notes');
    expect(afterUpdate).toHaveLength(1);
    expect(afterUpdate[0].title).toBe('Notes v1');

    // Patch creates a snapshot of v2
    await patchArtifact(env.db, 'notes', [{ old_text: 'Line 3', new_text: 'Line 3 patched' }]);
    const afterPatch = await listArtifactRevisions(env.db, 'notes');
    expect(afterPatch).toHaveLength(2);
    expect(afterPatch[0].title).toBe('Notes v2');
    expect(afterPatch[1].title).toBe('Notes v1');

    const v1Rev = await getArtifactRevision(env.db, 'notes', afterPatch[1].id);
    expect(v1Rev?.content).toBe('Line 1\nLine 2');

    // Restoring v1 saves the current v2-patched state as a new revision first
    const restored = await restoreArtifactRevision(env.db, 'notes', afterPatch[1].id);
    expect(restored?.title).toBe('Notes v1');
    expect(restored?.content).toBe('Line 1\nLine 2');
    expect(restored?.tags).toEqual(['v1']);

    const afterRestore = await listArtifactRevisions(env.db, 'notes');
    expect(afterRestore).toHaveLength(3);
    const latestSnapshot = await getArtifactRevision(env.db, 'notes', afterRestore[0].id);
    expect(latestSnapshot?.content).toBe('Line 1\nLine 2\nLine 3 patched');

    const current = await getArtifact(env.db, 'notes');
    expect(current?.pinned).toBe(true);
  });

  it('prunes older revisions beyond MAX_ARTIFACT_REVISIONS', async () => {
    await createArtifact(env.db, {
      id: 'many-edits',
      title: 'Many Edits',
      content: 'v0'
    });

    for (let i = 1; i <= MAX_ARTIFACT_REVISIONS + 5; i++) {
      await updateArtifact(env.db, 'many-edits', { content: `v${i}` });
    }

    const revisions = await listArtifactRevisions(env.db, 'many-edits', 100);
    expect(revisions).toHaveLength(MAX_ARTIFACT_REVISIONS);
  });

  it('computes unified line diffs with context hunks', () => {
    expect(computeLineDiff('a\nb', 'a\nb')).toEqual({ added: 0, removed: 0, hunks: [] });

    const oldText = ['line 1', 'line 2', 'line 3', 'line 4', 'line 5'].join('\n');
    const newText = ['line 1', 'line 2 edited', 'line 3', 'line 4', 'line 5', 'line 6'].join('\n');

    const diff = computeLineDiff(oldText, newText, 1);
    expect(diff.added).toBe(2);
    expect(diff.removed).toBe(1);
    expect(diff.hunks).toHaveLength(2);
    expect(diff.hunks[0].lines.some((l) => l.kind === 'remove' && l.text === 'line 2')).toBe(true);
    expect(diff.hunks[0].lines.some((l) => l.kind === 'add' && l.text === 'line 2 edited')).toBe(
      true
    );
    expect(diff.hunks[1].lines.some((l) => l.kind === 'add' && l.text === 'line 6')).toBe(true);
  });
});
