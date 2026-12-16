import { error, fail } from '@sveltejs/kit';
import { getEnv } from '#lib/server/cf-env.ts';
import { mapArtifactRow, prepareGetArtifact } from '#lib/server/artifacts.ts';
import { renderMarkdownCached } from '#lib/server/markdown.ts';
import {
  createArtifactShare,
  mapShareRows,
  prepareListShares,
  refreshArtifactShare,
  revokeShare
} from '#lib/server/shares.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, locals, platform, setHeaders }) => {
  const db = getEnv().DB;
  if (!db) {
    error(500, 'Missing Cloudflare D1 binding (DB).');
  }

  const [artifactBatch, sharesBatch] = await db.batch([
    prepareGetArtifact(db, params.id),
    prepareListShares(db, { artifactId: params.id })
  ]);
  const artifact = mapArtifactRow(artifactBatch?.results?.[0]);
  if (!artifact) {
    error(404, `Artifact "${params.id}" not found.`);
  }
  const shares = mapShareRows(sharesBatch?.results ?? [], url.origin);

  const rendered =
    artifact.kind === 'html'
      ? {
          html: undefined,
          htmlArtifact: {
            source: artifact.content,
            title: artifact.title,
            openHref: `/e/${encodeURIComponent(artifact.id)}.html`
          },
          toc: [],
          timing: undefined as string | undefined
        }
      : await renderMarkdownCached(
          db,
          artifact.content,
          platform?.ctx?.waitUntil?.bind(platform.ctx)
        ).then((r) => ({
          html: r.html,
          htmlArtifact: undefined,
          toc: r.toc,
          timing: `render;desc="${r.cache}";dur=${r.durationMs.toFixed(1)}`
        }));

  if (locals?.authenticated && rendered.timing) {
    setHeaders({ 'Server-Timing': rendered.timing });
  }

  return {
    artifact: {
      id: artifact.id,
      title: artifact.title,
      kind: artifact.kind,
      tags: artifact.tags,
      pinned: artifact.pinned,
      created_at: artifact.created_at,
      updated_at: artifact.updated_at
    },
    html: rendered.html,
    htmlArtifact: rendered.htmlArtifact,
    toc: rendered.toc,
    shares
  };
};

export const actions: Actions = {
  togglePin: async ({ params }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { pinError: 'Missing Cloudflare D1 binding (DB).' });
    }

    const row = await db
      .prepare(
        'UPDATE artifacts SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ? RETURNING pinned'
      )
      .bind(new Date().toISOString(), params.id)
      .first<{ pinned: number }>();
    if (!row) {
      error(404, `Artifact "${params.id}" not found.`);
    }

    return { pinned: Boolean(row.pinned) };
  },
  createShare: async ({ params, request, url }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { shareError: 'Missing Cloudflare D1 binding (DB).' });
    }

    const formData = await request.formData();
    const rawDays = String(formData.get('expires_in_days') ?? '').trim();
    const expiresInDays = rawDays ? Number(rawDays) : undefined;
    const token = String(formData.get('custom_token') ?? '').trim() || undefined;
    const note = String(formData.get('note') ?? '').trim() || undefined;

    try {
      const share = await createArtifactShare(db, params.id, url.origin, {
        expiresInDays,
        token,
        note
      });
      return { createdShare: share };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create share snapshot.';
      return fail(400, { shareError: message });
    }
  },

  refreshShare: async ({ params, request, url }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { shareError: 'Missing Cloudflare D1 binding (DB).' });
    }

    const formData = await request.formData();
    const token = String(formData.get('token') ?? '').trim();
    if (!token) {
      return fail(400, { shareError: 'Missing share token.' });
    }

    try {
      const share = await refreshArtifactShare(db, params.id, token, url.origin);
      return { refreshedShare: share };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update share snapshot.';
      return fail(400, { shareError: message });
    }
  },

  revokeShare: async ({ request }) => {
    const db = getEnv().DB;
    if (!db) {
      return fail(500, { shareError: 'Missing Cloudflare D1 binding (DB).' });
    }

    const formData = await request.formData();
    const token = String(formData.get('token') ?? '').trim();
    if (!token) {
      return fail(400, { shareError: 'Missing share token.' });
    }

    await revokeShare(db, token);
    return { revokedToken: token };
  }
};
