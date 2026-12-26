import { describe, it, expect, vi } from 'vitest';
import { createArtifact, getArtifact } from '#lib/server/artifacts.ts';
import { createArtifactShare, getActiveShare } from '#lib/server/shares.ts';
import { createTestEnv } from '../../../../mcp/test-env';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { actions as newActions } from '../../../new/+page.server';
import { actions as editActions, load as editLoad } from './+page.server';

function formRequest(fields: Record<string, string>) {
  const body = new URLSearchParams(fields);
  return new Request('http://localhost/', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body
  });
}

describe('web artifact editor (/new and /e/[id]/edit)', () => {
  it('creates, edits, and deletes an artifact via form actions', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    // 1. Create via /new
    await expect(
      newActions.default({
        request: formRequest({
          id: 'web-doc',
          title: 'Web Created',
          tags: 'web, notes',
          content: '# Initial'
        })
      } as unknown as Parameters<typeof newActions.default>[0])
    ).rejects.toMatchObject({ status: 303, location: '/e/web-doc' });

    // 2. Load via /e/[id]/edit
    const loaded = await editLoad({
      params: { id: 'web-doc' }
    } as unknown as Parameters<typeof editLoad>[0]);
    if (!loaded) throw new Error('Expected edit load result');
    expect(loaded.artifact.title).toBe('Web Created');
    expect(loaded.artifact.tags).toEqual(['web', 'notes']);

    // 3. Save via /e/[id]/edit?/save
    await expect(
      editActions.save({
        params: { id: 'web-doc' },
        request: formRequest({
          title: 'Web Updated',
          tags: 'web, updated',
          content: '# Updated Body'
        })
      } as unknown as Parameters<typeof editActions.save>[0])
    ).rejects.toMatchObject({ status: 303, location: '/e/web-doc' });

    const afterSave = await getArtifact(env.db, 'web-doc');
    expect(afterSave?.title).toBe('Web Updated');
    expect(afterSave?.content).toBe('# Updated Body');
    expect(afterSave?.tags).toEqual(['web', 'updated']);

    // 4. Delete via /e/[id]/edit?/delete
    await expect(
      editActions.delete({
        params: { id: 'web-doc' },
        request: formRequest({})
      } as unknown as Parameters<typeof editActions.delete>[0])
    ).rejects.toMatchObject({ status: 303, location: '/' });

    expect(await getArtifact(env.db, 'web-doc')).toBeNull();
  });

  it('returns a friendly error when the slug is already taken', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    await createArtifact(env.db, {
      id: 'dup-doc',
      title: 'Existing',
      content: '# Existing'
    });

    const result = await newActions.default({
      request: formRequest({
        id: 'dup-doc',
        title: 'Duplicate',
        tags: '',
        content: '# Duplicate'
      })
    } as unknown as Parameters<typeof newActions.default>[0]);

    expect(result).toMatchObject({
      status: 400,
      data: { error: 'An artifact with id "dup-doc" already exists.' }
    });
  });

  it('revokes active shares on delete when requested, otherwise keeps them detached', async () => {
    const env = createTestEnv();
    mockEnv.DB = env.db;
    mockEnv.IMAGES = env.images;

    await createArtifact(env.db, {
      id: 'share-del-doc',
      title: 'Share Delete',
      content: 'v1'
    });
    const revokedShare = await createArtifactShare(
      env.db,
      'share-del-doc',
      'http://localhost:5173',
      { token: 'share-del-token' }
    );
    const loaded = await editLoad({
      params: { id: 'share-del-doc' }
    } as unknown as Parameters<typeof editLoad>[0]);
    expect(loaded?.activeShareCount).toBe(1);

    await expect(
      editActions.delete({
        params: { id: 'share-del-doc' },
        request: formRequest({ revoke_shares: 'on' })
      } as unknown as Parameters<typeof editActions.delete>[0])
    ).rejects.toMatchObject({ status: 303, location: '/' });
    expect(await getActiveShare(env.db, revokedShare.token)).toBeNull();

    await createArtifact(env.db, {
      id: 'share-keep-doc',
      title: 'Share Keep',
      content: 'v1'
    });
    const keptShare = await createArtifactShare(env.db, 'share-keep-doc', 'http://localhost:5173', {
      token: 'share-keep-token'
    });
    await expect(
      editActions.delete({
        params: { id: 'share-keep-doc' },
        request: formRequest({})
      } as unknown as Parameters<typeof editActions.delete>[0])
    ).rejects.toMatchObject({ status: 303, location: '/' });
    const active = await getActiveShare(env.db, keptShare.token);
    expect(active).not.toBeNull();
    expect(active?.artifact_id).toBeNull();
  });
});
