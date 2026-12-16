import { error } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const now = new Date().toISOString();
  const statsBatch = await db
    .batch([
      db.prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN kind = 'html' THEN 1 ELSE 0 END) AS html_count
         FROM artifacts`
      ),
      db.prepare('SELECT COUNT(*) AS count FROM artifact_revisions'),
      db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM images'),
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM artifact_shares
           WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
        )
        .bind(now),
      db.prepare('SELECT COALESCE(SUM(views), 0) AS total FROM share_views_daily')
    ])
    .catch(() => null);

  const artifactRow = statsBatch?.[0]?.results?.[0] as
    | { total?: number; html_count?: number }
    | undefined;
  const revisionRow = statsBatch?.[1]?.results?.[0] as { count?: number } | undefined;
  const imageRow = statsBatch?.[2]?.results?.[0] as { count?: number; bytes?: number } | undefined;
  const shareRow = statsBatch?.[3]?.results?.[0] as { count?: number } | undefined;
  const viewsRow = statsBatch?.[4]?.results?.[0] as { total?: number } | undefined;

  const totalArtifacts = Number(artifactRow?.total ?? 0);
  const htmlArtifacts = Number(artifactRow?.html_count ?? 0);

  return {
    stats: {
      artifacts: totalArtifacts,
      markdownArtifacts: totalArtifacts - htmlArtifacts,
      htmlArtifacts,
      revisions: Number(revisionRow?.count ?? 0),
      images: Number(imageRow?.count ?? 0),
      imageBytes: Number(imageRow?.bytes ?? 0),
      activeShares: Number(shareRow?.count ?? 0),
      totalShareViews: Number(viewsRow?.total ?? 0)
    }
  };
};
