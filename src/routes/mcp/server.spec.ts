import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createTestEnv } from './test-env';

const mockEnv: { DB?: D1Database; IMAGES?: R2Bucket } = {};

vi.mock('#lib/server/cf-env.ts', () => ({
  getEnv: () => mockEnv
}));

import { POST } from './+server';

let env: ReturnType<typeof createTestEnv>;

beforeEach(() => {
  env = createTestEnv();
  mockEnv.DB = env.db;
  mockEnv.IMAGES = env.images;
});

async function callMcp(body: Record<string, unknown>, headers?: Record<string, string>) {
  const url = new URL('http://localhost:5173/mcp');
  const request = new Request(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      ...body
    })
  });

  const response = await POST({
    request,
    url
  } as unknown as Parameters<typeof POST>[0]);

  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();

  if (contentType.includes('text/event-stream')) {
    const dataLine = text.split('\n').find((line) => line.startsWith('data: '));
    return {
      status: response.status,
      body: dataLine ? JSON.parse(dataLine.slice('data: '.length)) : null
    };
  }

  return {
    status: response.status,
    body: JSON.parse(text)
  };
}

describe('/mcp markdown artifacts server', () => {
  it('exposes server instructions and tool annotations on initialize and tools/list', async () => {
    const initRes = await callMcp({
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'test-client', version: '1.0.0' }
      }
    });
    expect(initRes.status).toBe(200);
    expect(initRes.body.result.protocolVersion).toBe('2025-03-26');
    expect(initRes.body.result.instructions).toContain('patch_artifact');
    expect(initRes.body.result.instructions).toContain('upsert: true');

    const res = await callMcp({ method: 'tools/list' });
    expect(res.status).toBe(200);
    const tools = res.body.result.tools as Array<{
      name: string;
      annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
    }>;
    const byName = new Map(tools.map((t) => [t.name, t]));
    const toolNames = tools.map((t) => t.name);

    expect(toolNames).toEqual(
      expect.arrayContaining([
        'list_artifacts',
        'get_artifact',
        'create_artifact',
        'update_artifact',
        'patch_artifact',
        'delete_artifact',
        'upload_image',
        'list_images',
        'delete_image',
        'cleanup_orphan_images'
      ])
    );
    expect(toolNames).not.toContain('add');
    expect(toolNames).not.toContain('greet');

    expect(byName.get('list_artifacts')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('get_artifact')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('delete_artifact')?.annotations?.destructiveHint).toBe(true);
    expect(byName.get('revoke_share')?.annotations?.destructiveHint).toBe(true);
    expect(byName.get('update_artifact')?.annotations?.idempotentHint).toBe(true);
  });

  it('discovers the 2026-07-28 protocol and calls a tool without a session', async () => {
    const version = '2026-07-28';
    const _meta = {
      'io.modelcontextprotocol/protocolVersion': version,
      'io.modelcontextprotocol/clientInfo': { name: 'test-client', version: '1.0.0' },
      'io.modelcontextprotocol/clientCapabilities': {}
    };
    const headers = { 'mcp-protocol-version': version };

    const discover = await callMcp(
      { method: 'server/discover', params: { _meta } },
      { ...headers, 'mcp-method': 'server/discover' }
    );
    expect(discover.status).toBe(200);
    expect(discover.body.result).toBeDefined();

    const tags = await callMcp(
      { method: 'tools/call', params: { name: 'list_tags', arguments: {}, _meta } },
      { ...headers, 'mcp-method': 'tools/call', 'mcp-name': 'list_tags' }
    );
    expect(tags.status).toBe(200);
    expect(tags.body.result.isError).not.toBe(true);
    expect(JSON.parse(tags.body.result.content[0].text)).toEqual({ tags: [], count: 0 });
  });

  it('creates, lists, searches, updates, reads as resource, and deletes markdown artifacts', async () => {
    const createdRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'hello-world',
          title: 'Hello World',
          content: '# Hello\n\nFirst markdown artifact.',
          tags: ['notes', 'intro']
        }
      }
    });
    expect(createdRes.status).toBe(200);
    const created = JSON.parse(createdRes.body.result.content[0].text);
    expect(created.id).toBe('hello-world');
    expect(created.action).toBe('created');
    expect(created.content).toBeUndefined();
    expect(created.content_length).toBe('# Hello\n\nFirst markdown artifact.'.length);
    expect(created.path).toBe('/e/hello-world');
    expect(created.url).toBe('http://localhost:5173/e/hello-world');
    expect(created.tags).toEqual(['notes', 'intro']);

    // Duplicate create without upsert fails; with upsert: true updates in place
    const dupRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'hello-world',
          title: 'Hello World',
          content: 'Duplicate'
        }
      }
    });
    expect(dupRes.body.result.isError).toBe(true);

    const upsertRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'Hello World',
          title: 'Hello World Upserted',
          content: '## Upserted body',
          tags: ['notes', 'intro'],
          upsert: true
        }
      }
    });
    expect(upsertRes.status).toBe(200);
    const upserted = JSON.parse(upsertRes.body.result.content[0].text);
    expect(upserted.id).toBe('hello-world');
    expect(upserted.action).toBe('updated');
    expect(upserted.title).toBe('Hello World Upserted');
    expect(upserted.content).toBeUndefined();
    expect(upserted.content_length).toBe('## Upserted body'.length);

    const listByTag = await callMcp({
      method: 'tools/call',
      params: { name: 'list_artifacts', arguments: { tag: 'intro' } }
    });
    const listed = JSON.parse(listByTag.body.result.content[0].text);
    expect(listed.count).toBe(1);
    expect(listed.artifacts[0].id).toBe('hello-world');
    expect(listed.artifacts[0].url).toBe('http://localhost:5173/e/hello-world');

    const updatedRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'update_artifact',
        arguments: {
          id: 'hello-world',
          content: '# Hello Updated\n\nEdited body.'
        }
      }
    });
    const updated = JSON.parse(updatedRes.body.result.content[0].text);
    expect(updated.content).toBeUndefined();
    expect(updated.content_length).toBe('# Hello Updated\n\nEdited body.'.length);
    expect(updated.url).toBe('http://localhost:5173/e/hello-world');

    const resourceRes = await callMcp({
      method: 'resources/read',
      params: { uri: 'artifact://hello-world' }
    });
    expect(resourceRes.status).toBe(200);
    expect(resourceRes.body.result.contents[0].mimeType).toBe('text/markdown');
    expect(resourceRes.body.result.contents[0].text).toContain('Hello Updated');

    const deleteRes = await callMcp({
      method: 'tools/call',
      params: { name: 'delete_artifact', arguments: { id: 'hello-world' } }
    });
    const deleted = JSON.parse(deleteRes.body.result.content[0].text);
    expect(deleted.deleted).toBe(true);

    const getMissing = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'hello-world' } }
    });
    expect(getMissing.body.result.isError).toBe(true);
  });

  it('uploads images to R2, lists them, and deletes them with the artifact', async () => {
    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: { id: 'with-img', title: 'With Image', content: '# Doc' }
      }
    });

    // 1x1 transparent PNG
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    const uploadRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'upload_image',
        arguments: {
          data_base64: pngBase64,
          content_type: 'image/png',
          filename: 'pixel.png',
          artifact_id: 'with-img'
        }
      }
    });
    expect(uploadRes.status).toBe(200);
    const uploaded = JSON.parse(uploadRes.body.result.content[0].text);
    expect(uploaded.key).toMatch(/\.png$/);
    expect(uploaded.path).toBe(`/images/${uploaded.key}`);
    expect(uploaded.url).toBe(`http://localhost:5173/images/${uploaded.key}`);
    expect(uploaded.markdown).toBe(`![pixel.png](/images/${uploaded.key})`);
    expect(env.store.has(uploaded.key)).toBe(true);

    const listImgRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_images', arguments: { artifact_id: 'with-img' } }
    });
    const listedImages = JSON.parse(listImgRes.body.result.content[0].text);
    expect(listedImages.count).toBe(1);
    expect(listedImages.images[0].key).toBe(uploaded.key);

    const delArtRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'delete_artifact',
        arguments: { id: 'with-img', delete_images: true }
      }
    });
    const delArt = JSON.parse(delArtRes.body.result.content[0].text);
    expect(delArt.deleted).toBe(true);
    expect(delArt.deletedImages).toEqual([uploaded.key]);
    expect(env.store.has(uploaded.key)).toBe(false);
  });

  it('patches markdown artifacts atomically with search-and-replace edits', async () => {
    const createdRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'doc',
          title: 'Doc',
          content: '# Title\n\nfoo bar foo\n\nRemove me.\n'
        }
      }
    });
    const created = JSON.parse(createdRes.body.result.content[0].text);

    // Ambiguous match without replace_all fails atomically without modifying D1
    const ambiguousRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: {
          id: 'doc',
          edits: [
            { old_text: '# Title', new_text: '# Should Not Stick' },
            { old_text: 'foo', new_text: 'baz' }
          ]
        }
      }
    });
    expect(ambiguousRes.body.result.isError).toBe(true);
    expect(ambiguousRes.body.result.content[0].text).toContain('matched 2 times');

    const afterFailRes = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'doc' } }
    });
    const afterFail = JSON.parse(afterFailRes.body.result.content[0].text);
    expect(afterFail.content).toContain('# Title');
    expect(afterFail.content).not.toContain('Should Not Stick');

    // Stale expected_updated_at fails with conflict
    const conflictRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: {
          id: 'doc',
          expected_updated_at: '2000-01-01T00:00:00.000Z',
          edits: [{ old_text: '# Title', new_text: '# New' }]
        }
      }
    });
    expect(conflictRes.body.result.isError).toBe(true);
    expect(conflictRes.body.result.content[0].text).toContain('Conflict');

    // Valid multi-edit patch (single replace + replace_all + deletion)
    const patchRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: {
          id: 'doc',
          expected_updated_at: created.updated_at,
          edits: [
            { old_text: '# Title', new_text: '# Patched Title' },
            { old_text: 'foo', new_text: 'baz', replace_all: true },
            { old_text: '\nRemove me.\n', new_text: '' }
          ]
        }
      }
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.result.isError).toBeUndefined();
    const patchSummary = JSON.parse(patchRes.body.result.content[0].text);
    expect(patchSummary.edits_applied).toBe(3);
    expect(patchSummary.total_replacements).toBe(4);
    expect(patchSummary.url).toBe('http://localhost:5173/e/doc');

    const finalRes = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'doc' } }
    });
    const finalDoc = JSON.parse(finalRes.body.result.content[0].text);
    expect(finalDoc.content).toBe('# Patched Title\n\nbaz bar baz\n');
    expect(finalDoc.url).toBe('http://localhost:5173/e/doc');
  });

  it('detects and cleans up orphaned images via cleanup_orphan_images', async () => {
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    // Upload an orphan image (no artifact_id, not referenced anywhere)
    const orphanRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'upload_image',
        arguments: { data_base64: pngBase64, content_type: 'image/png', filename: 'orphan.png' }
      }
    });
    const orphan = JSON.parse(orphanRes.body.result.content[0].text);

    // Upload an image referenced only via markdown body
    const refRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'upload_image',
        arguments: { data_base64: pngBase64, content_type: 'image/png', filename: 'used.png' }
      }
    });
    const used = JSON.parse(refRes.body.result.content[0].text);

    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: { id: 'ref-doc', title: 'Ref Doc', content: `See ${used.markdown}` }
      }
    });

    // Dry run reports only the orphan without deleting
    const dryRes = await callMcp({
      method: 'tools/call',
      params: { name: 'cleanup_orphan_images', arguments: { dry_run: true } }
    });
    const dry = JSON.parse(dryRes.body.result.content[0].text);
    expect(dry.dry_run).toBe(true);
    expect(dry.count).toBe(1);
    expect(dry.orphans[0].key).toBe(orphan.key);
    expect(env.store.has(orphan.key)).toBe(true);

    // Real cleanup deletes only the orphan
    const cleanRes = await callMcp({
      method: 'tools/call',
      params: { name: 'cleanup_orphan_images', arguments: { dry_run: false } }
    });
    const clean = JSON.parse(cleanRes.body.result.content[0].text);
    expect(clean.dry_run).toBe(false);
    expect(clean.count).toBe(1);
    expect(env.store.has(orphan.key)).toBe(false);
    expect(env.store.has(used.key)).toBe(true);
  });

  it('supports patch_artifact metadata updates, pinning order/filtering, and get_artifact lightweight/sliced reads', async () => {
    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'first',
          title: 'First',
          content: '## Alpha\n\nLine 3\n\n### Beta\n\nLine 7',
          tags: ['a']
        }
      }
    });

    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'second',
          title: 'Second',
          content: '## Intro\n\nBody',
          tags: ['b']
        }
      }
    });

    // Patch metadata + content atomically on "first" (including pinning it)
    const patchedRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: {
          id: 'first',
          title: 'First Pinned',
          tags: ['a', 'featured'],
          pinned: true,
          edits: [{ old_text: 'Line 3', new_text: 'Line 3 edited' }]
        }
      }
    });
    expect(patchedRes.status).toBe(200);
    const patched = JSON.parse(patchedRes.body.result.content[0].text);
    expect(patched.title).toBe('First Pinned');
    expect(patched.tags).toEqual(['a', 'featured']);
    expect(patched.pinned).toBe(true);
    expect(patched.edits_applied).toBe(1);

    // Pinned artifact sorts first and can be filtered with pinned: true
    const allRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_artifacts', arguments: {} }
    });
    const all = JSON.parse(allRes.body.result.content[0].text);
    expect(all.artifacts[0].id).toBe('first');
    expect(all.artifacts[0].pinned).toBe(true);

    const pinnedOnlyRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_artifacts', arguments: { pinned: true } }
    });
    const pinnedOnly = JSON.parse(pinnedOnlyRes.body.result.content[0].text);
    expect(pinnedOnly.count).toBe(1);
    expect(pinnedOnly.artifacts[0].id).toBe('first');

    // get_artifact with include_content: false returns headings + line_count without content
    const metaRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'get_artifact',
        arguments: { id: 'first', include_content: false }
      }
    });
    const meta = JSON.parse(metaRes.body.result.content[0].text);
    expect(meta.content).toBeUndefined();
    expect(meta.line_count).toBe(7);
    expect(meta.headings).toEqual([
      { depth: 2, text: 'Alpha', line: 1 },
      { depth: 3, text: 'Beta', line: 5 }
    ]);

    // get_artifact with start_line/end_line returns sliced content
    const sliceRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'get_artifact',
        arguments: { id: 'first', start_line: 3, end_line: 5 }
      }
    });
    const sliced = JSON.parse(sliceRes.body.result.content[0].text);
    expect(sliced.content).toBe('Line 3 edited\n\n### Beta');
    expect(sliced.content_range).toEqual({ start_line: 3, end_line: 5 });
  });

  it('uploads images from remote source_url and rejects loopback URLs', async () => {
    const blockedRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'upload_image',
        arguments: { source_url: 'http://127.0.0.1/secret.png' }
      }
    });
    expect(blockedRes.body.result.isError).toBe(true);
    expect(blockedRes.body.result.content[0].text).toContain('private or loopback');

    const pngBytes = Uint8Array.from(
      atob(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
      ),
      (c) => c.charCodeAt(0)
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(pngBytes, {
        status: 200,
        headers: { 'content-type': 'image/png' }
      })
    );

    try {
      const res = await callMcp({
        method: 'tools/call',
        params: {
          name: 'upload_image',
          arguments: { source_url: 'https://example.com/assets/banner.png' }
        }
      });
      expect(res.status).toBe(200);
      expect(res.body.result.isError).toBeUndefined();
      const uploaded = JSON.parse(res.body.result.content[0].text);
      expect(uploaded.filename).toBe('banner.png');
      expect(uploaded.content_type).toBe('image/png');
      expect(env.store.has(uploaded.key)).toBe(true);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('serves Mermaid/Pele syntax reference and reports mermaid_warnings on invalid blocks', async () => {
    const listRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'get_mermaid_syntax',
        arguments: {}
      }
    });
    expect(listRes.status).toBe(200);
    const catalog = JSON.parse(listRes.body.result.content[0].text);
    expect(catalog.diagrams.length).toBeGreaterThanOrEqual(20);

    const archRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'get_mermaid_syntax',
        arguments: { type: 'architecture-beta' }
      }
    });
    expect(archRes.status).toBe(200);
    const arch = JSON.parse(archRes.body.result.content[0].text);
    expect(arch.id).toBe('architecture');
    expect(arch.example).toContain('architecture-beta');

    const badTypeRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'get_mermaid_syntax',
        arguments: { type: 'does-not-exist' }
      }
    });
    expect(badTypeRes.body.result.isError).toBe(true);

    const createdRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'broken-mermaid',
          title: 'Broken Mermaid',
          content: '## Diagram\n\n```mermaid\nnotARealDiagram\n  a -> b\n```\n'
        }
      }
    });
    expect(createdRes.status).toBe(200);
    const created = JSON.parse(createdRes.body.result.content[0].text);
    expect(created.mermaid_warnings).toHaveLength(1);
    expect(created.mermaid_warnings[0].line).toBe(3);

    const patchedRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: {
          id: 'broken-mermaid',
          edits: [
            {
              old_text: 'notARealDiagram\n  a -> b',
              new_text: 'flowchart LR\n  A --> B'
            }
          ]
        }
      }
    });
    expect(patchedRes.status).toBe(200);
    const patched = JSON.parse(patchedRes.body.result.content[0].text);
    expect(patched.mermaid_warnings).toBeUndefined();
  });

  it('supports list_tags, kind/has_more listing, patch append/prepend, revisions, active_shares, and HTML resource MIME', async () => {
    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'ax-note',
          title: 'AX Note',
          content: 'Body',
          tags: ['guide', 'mcp']
        }
      }
    });
    await callMcp({
      method: 'tools/call',
      params: {
        name: 'create_artifact',
        arguments: {
          id: 'ax-demo',
          title: 'AX Demo',
          kind: 'html',
          content: '<h1>Demo</h1>',
          tags: ['guide']
        }
      }
    });

    // list_tags
    const tagsRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_tags', arguments: {} }
    });
    const tagsData = JSON.parse(tagsRes.body.result.content[0].text);
    expect(tagsData.tags).toEqual([
      { tag: 'guide', count: 2 },
      { tag: 'mcp', count: 1 }
    ]);

    // list_artifacts with kind filter and has_more
    const htmlOnlyRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_artifacts', arguments: { kind: 'html' } }
    });
    const htmlOnly = JSON.parse(htmlOnlyRes.body.result.content[0].text);
    expect(htmlOnly.count).toBe(1);
    expect(htmlOnly.artifacts[0].id).toBe('ax-demo');
    expect(htmlOnly.has_more).toBe(false);

    const pagedRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_artifacts', arguments: { limit: 1 } }
    });
    expect(JSON.parse(pagedRes.body.result.content[0].text).has_more).toBe(true);

    // patch_artifact prepend_text + append_text
    await callMcp({
      method: 'tools/call',
      params: {
        name: 'patch_artifact',
        arguments: { id: 'ax-note', prepend_text: '## Top', append_text: '## Bottom' }
      }
    });
    const afterPatchRes = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'ax-note' } }
    });
    expect(JSON.parse(afterPatchRes.body.result.content[0].text).content).toBe(
      '## Top\n\nBody\n\n## Bottom'
    );

    // list_revisions + restore_revision
    const revListRes = await callMcp({
      method: 'tools/call',
      params: { name: 'list_revisions', arguments: { artifact_id: 'ax-note' } }
    });
    const revList = JSON.parse(revListRes.body.result.content[0].text);
    expect(revList.count).toBe(1);

    const restoreRes = await callMcp({
      method: 'tools/call',
      params: {
        name: 'restore_revision',
        arguments: { artifact_id: 'ax-note', revision_id: revList.revisions[0].id }
      }
    });
    expect(restoreRes.body.result.isError).toBeUndefined();
    const restoredGet = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'ax-note' } }
    });
    expect(JSON.parse(restoredGet.body.result.content[0].text).content).toBe('Body');

    // active_shares reported in get_artifact
    await callMcp({
      method: 'tools/call',
      params: { name: 'create_share', arguments: { artifact_id: 'ax-note', token: 'ax-note-s' } }
    });
    const withShare = await callMcp({
      method: 'tools/call',
      params: { name: 'get_artifact', arguments: { id: 'ax-note', include_content: false } }
    });
    expect(JSON.parse(withShare.body.result.content[0].text).active_shares).toEqual([
      { token: 'ax-note-s', url: 'http://localhost:5173/s/ax-note-s' }
    ]);

    // HTML resource returns text/html mimeType
    const resourceRes = await callMcp({
      method: 'resources/read',
      params: { uri: 'artifact://ax-demo' }
    });
    expect(resourceRes.body.result.contents[0].mimeType).toBe('text/html');
  });
});
