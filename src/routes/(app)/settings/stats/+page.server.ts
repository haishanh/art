import { error } from '@sveltejs/kit';
import { listTags } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const now = new Date().toISOString();
  const [statsBatch, allTags] = await Promise.all([
    db
      .batch([
        db.prepare(
          `SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN kind = 'html' THEN 1 ELSE 0 END) AS html_count
           FROM artifacts`
        ),
        db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM images'),
        db
          .prepare(
            `SELECT COUNT(*) AS count FROM artifact_shares
             WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
          )
          .bind(now),
        db.prepare('SELECT COALESCE(SUM(views), 0) AS total FROM share_views_daily')
      ])
      .catch(() => null),
    listTags(db).catch(() => [])
  ]);

  const artifactRow = statsBatch?.[0]?.results?.[0] as
    | { total?: number; html_count?: number }
    | undefined;
  const imageRow = statsBatch?.[1]?.results?.[0] as { count?: number; bytes?: number } | undefined;
  const shareRow = statsBatch?.[2]?.results?.[0] as { count?: number } | undefined;
  const viewsRow = statsBatch?.[3]?.results?.[0] as { total?: number } | undefined;

  const totalArtifacts = Number(artifactRow?.total ?? 0);
  const htmlArtifacts = Number(artifactRow?.html_count ?? 0);

  return {
    stats: {
      artifacts: totalArtifacts,
      markdownArtifacts: totalArtifacts - htmlArtifacts,
      htmlArtifacts,
      tags: allTags.length,
      topTags: allTags.slice(0, 3).map((t) => t.tag),
      images: Number(imageRow?.count ?? 0),
      imageBytes: Number(imageRow?.bytes ?? 0),
      activeShares: Number(shareRow?.count ?? 0),
      totalShareViews: Number(viewsRow?.total ?? 0)
    }
  };
};
