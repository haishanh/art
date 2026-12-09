import { describe, it, expect } from 'vitest';
import {
  createArtifact,
  deleteArtifact,
  listArtifacts,
  patchArtifact,
  updateArtifact
} from './artifacts';
import { buildFtsQuery, segmentText } from './search';
import { createTestEnv } from '../../routes/mcp/test-env';

describe('bilingual FTS5 search', () => {
  it('segments mixed English and Chinese text cleanly', () => {
    expect(segmentText('配置 Cloudflare 认证流程')).toBe('配置 Cloudflare 认证 流程');
    expect(buildFtsQuery('oauth 配置')).toBe('"oauth"* "配置"');
    expect(buildFtsQuery('   ---   ')).toBeNull();
  });

  it('supports English stemming, 2-char Chinese search, BM25 title weighting, and FTS sync', async () => {
    const env = createTestEnv();

    await createArtifact(env.db, {
      id: 'en-body',
      title: 'General Notes',
      content: 'We are deploying workers to Cloudflare.',
      tags: ['ops']
    });
    await createArtifact(env.db, {
      id: 'en-title',
      title: 'Cloudflare Deploy Guide',
      content: 'Step-by-step instructions.',
      tags: ['guide']
    });
    await createArtifact(env.db, {
      id: 'zh-doc',
      title: '配置 OAuth 认证流程',
      content: '使用 D1 数据库和 R2 图片存储实现全文搜索。',
      tags: ['中文', 'oauth']
    });

    // English Porter stemming + prefix + title ranked higher than body
    const deployHits = await listArtifacts(env.db, { query: 'deploy' });
    expect(deployHits.map((a) => a.id)).toEqual(['en-title', 'en-body']);
    expect(deployHits[1].snippet).toContain('[[H]]deploying[[/H]]');

    // 2-char Chinese word match
    const zhConfigHits = await listArtifacts(env.db, { query: '配置' });
    expect(zhConfigHits.map((a) => a.id)).toEqual(['zh-doc']);

    const zhImgHits = await listArtifacts(env.db, { query: '图片' });
    expect(zhImgHits.map((a) => a.id)).toEqual(['zh-doc']);
    expect(zhImgHits[0].snippet).toContain('[[H]]图片[[/H]]存储');

    // Mixed English + Chinese query
    const mixedHits = await listArtifacts(env.db, { query: 'OAuth 认证' });
    expect(mixedHits.map((a) => a.id)).toEqual(['zh-doc']);

    // Patch updates FTS index
    await patchArtifact(env.db, 'zh-doc', [{ old_text: '全文搜索', new_text: '语义检索' }]);
    expect((await listArtifacts(env.db, { query: '检索' })).map((a) => a.id)).toEqual(['zh-doc']);
    expect(await listArtifacts(env.db, { query: '全文搜索' })).toHaveLength(0);

    // Update updates FTS index
    await updateArtifact(env.db, 'en-body', { title: 'Updated Title', content: 'Fresh content' });
    expect((await listArtifacts(env.db, { query: 'Fresh' })).map((a) => a.id)).toEqual(['en-body']);

    // Delete removes from FTS index
    await deleteArtifact(env.db, env.images, 'zh-doc');
    expect(await listArtifacts(env.db, { query: '配置' })).toHaveLength(0);
  });
});
