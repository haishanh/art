import { error } from '@sveltejs/kit';
import { listTags } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import type { PageServerLoad } from './$types';

function utcDayDaysAgo(now: Date, daysAgo: number): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo));
  return d.toISOString().slice(0, 10);
}

export const load: PageServerLoad = async () => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const since7d = utcDayDaysAgo(nowDate, 6);
  const since30d = utcDayDaysAgo(nowDate, 29);

  const [statsBatch, allTags] = await Promise.all([
    db
      .batch([
        db.prepare(
          `SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN kind = 'html' THEN 1 ELSE 0 END) AS html_count,
            SUM(CASE WHEN pinned = 1 THEN 1 ELSE 0 END) AS pinned_count,
            COALESCE(SUM(LENGTH(content)), 0) AS content_bytes
           FROM artifacts`
        ),
        db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM images'),
        db
          .prepare(
            `SELECT COUNT(*) AS count FROM artifact_shares
             WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`
          )
          .bind(now),
        db
          .prepare(
            `SELECT
              COALESCE(SUM(views), 0) AS total,
              COALESCE(SUM(CASE WHEN day >= ? THEN views ELSE 0 END), 0) AS views_7d,
              COALESCE(SUM(CASE WHEN day >= ? THEN views ELSE 0 END), 0) AS views_30d
             FROM share_views_daily`
          )
          .bind(since7d, since30d),
        db
          .prepare(
            `SELECT
              s.token,
              s.title,
              SUM(v.views) AS views_total,
              SUM(CASE WHEN v.day >= ? THEN v.views ELSE 0 END) AS views_7d
             FROM artifact_shares s
             JOIN share_views_daily v ON v.token = s.token
             WHERE s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > ?)
             GROUP BY s.token, s.title
             ORDER BY views_total DESC
             LIMIT 5`
          )
          .bind(since7d, now)
      ])
      .catch(() => null),
    listTags(db).catch(() => [])
  ]);

  const artifactRow = statsBatch?.[0]?.results?.[0] as
    | { total?: number; html_count?: number; pinned_count?: number; content_bytes?: number }
    | undefined;
  const imageRow = statsBatch?.[1]?.results?.[0] as { count?: number; bytes?: number } | undefined;
  const shareRow = statsBatch?.[2]?.results?.[0] as { count?: number } | undefined;
  const viewsRow = statsBatch?.[3]?.results?.[0] as
    | { total?: number; views_7d?: number; views_30d?: number }
    | undefined;
  const topSharesRows = (statsBatch?.[4]?.results ?? []) as Array<{
    token: string;
    title: string;
    views_total: number;
    views_7d: number;
  }>;

  const totalArtifacts = Number(artifactRow?.total ?? 0);
  const htmlArtifacts = Number(artifactRow?.html_count ?? 0);

  return {
    stats: {
      artifacts: totalArtifacts,
      markdownArtifacts: totalArtifacts - htmlArtifacts,
      htmlArtifacts,
      pinnedArtifacts: Number(artifactRow?.pinned_count ?? 0),
      contentBytes: Number(artifactRow?.content_bytes ?? 0),
      tags: allTags.length,
      topTags: allTags.slice(0, 24),
      images: Number(imageRow?.count ?? 0),
      imageBytes: Number(imageRow?.bytes ?? 0),
      activeShares: Number(shareRow?.count ?? 0),
      totalShareViews: Number(viewsRow?.total ?? 0),
      views7d: Number(viewsRow?.views_7d ?? 0),
      views30d: Number(viewsRow?.views_30d ?? 0),
      topShares: topSharesRows.map((row) => ({
        token: row.token,
        path: `/s/${encodeURIComponent(row.token)}`,
        title: row.title,
        viewsTotal: Number(row.views_total),
        views7d: Number(row.views_7d)
      }))
    }
  };
};
