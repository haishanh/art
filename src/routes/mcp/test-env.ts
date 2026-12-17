import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

interface StoredR2Object {
  bytes: Uint8Array;
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
  httpEtag: string;
}

export function createTestEnv(): {
  db: D1Database;
  images: R2Bucket;
  store: Map<string, StoredR2Object>;
} {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const migration1 = readFileSync(resolve(process.cwd(), 'migrations/0001_init.sql'), 'utf8');
  const migration2 = readFileSync(resolve(process.cwd(), 'migrations/0002_auth.sql'), 'utf8');
  const migration3 = readFileSync(resolve(process.cwd(), 'migrations/0003_fts.sql'), 'utf8');
  const migration4 = readFileSync(
    resolve(process.cwd(), 'migrations/0004_login_rate_limit.sql'),
    'utf8'
  );
  const migration5 = readFileSync(resolve(process.cwd(), 'migrations/0005_shares.sql'), 'utf8');
  const migration6 = readFileSync(resolve(process.cwd(), 'migrations/0006_pinned.sql'), 'utf8');
  const migration7 = readFileSync(resolve(process.cwd(), 'migrations/0007_revisions.sql'), 'utf8');
  const migration8 = readFileSync(
    resolve(process.cwd(), 'migrations/0008_share_views.sql'),
    'utf8'
  );
  const migration9 = readFileSync(
    resolve(process.cwd(), 'migrations/0009_artifact_kind.sql'),
    'utf8'
  );
  const migration10 = readFileSync(
    resolve(process.cwd(), 'migrations/0010_render_cache.sql'),
    'utf8'
  );
  const migration11 = readFileSync(
    resolve(process.cwd(), 'migrations/0011_artifacts_pinned_index.sql'),
    'utf8'
  );
  const migration12 = readFileSync(
    resolve(process.cwd(), 'migrations/0012_share_note.sql'),
    'utf8'
  );
  const migration13 = readFileSync(
    resolve(process.cwd(), 'migrations/0013_image_upload_tokens.sql'),
    'utf8'
  );
  sqlite.exec(migration1);
  sqlite.exec(migration2);
  sqlite.exec(migration3);
  sqlite.exec(migration4);
  sqlite.exec(migration5);
  sqlite.exec(migration6);
  sqlite.exec(migration7);
  sqlite.exec(migration8);
  sqlite.exec(migration9);
  sqlite.exec(migration10);
  sqlite.exec(migration11);
  sqlite.exec(migration12);
  sqlite.exec(migration13);

  const db = {
    prepare(query: string) {
      let bound: SQLInputValue[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          bound = values as SQLInputValue[];
          return stmt;
        },
        async all<T = Record<string, unknown>>() {
          const results = sqlite.prepare(query).all(...bound) as T[];
          return { results, success: true, meta: {} };
        },
        async first<T = Record<string, unknown>>() {
          const row = sqlite.prepare(query).get(...bound) as T | undefined;
          return row ?? null;
        },
        async run() {
          const info = sqlite.prepare(query).run(...bound);
          return { success: true, meta: { changes: Number(info.changes) }, results: [] };
        },
        // Used by batch(): executes without yielding so the whole batch is one transaction.
        execSync() {
          if (/^\s*SELECT\b/i.test(query)) {
            const results = sqlite.prepare(query).all(...bound);
            return { success: true, meta: { changes: 0 }, results };
          }
          const info = sqlite.prepare(query).run(...bound);
          return { success: true, meta: { changes: Number(info.changes) }, results: [] };
        }
      };
      return stmt;
    },
    async batch(
      statements: Array<{
        execSync?: () => { success: boolean; meta: { changes: number }; results: unknown[] };
      }>
    ) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((stmt) => {
          if (typeof stmt.execSync !== 'function') {
            throw new Error('Test D1 batch only accepts statements prepared by this database.');
          }
          return stmt.execSync();
        });
        sqlite.exec('COMMIT');
        return results;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    }
  } as unknown as D1Database;

  const store = new Map<string, StoredR2Object>();
  let etagCounter = 0;

  const images = {
    async put(key: string, value: ArrayBuffer | Uint8Array | string, options?: R2PutOptions) {
      const bytes =
        typeof value === 'string'
          ? new TextEncoder().encode(value)
          : value instanceof Uint8Array
            ? value
            : new Uint8Array(value);
      const httpEtag = `"etag-${++etagCounter}"`;
      store.set(key, {
        bytes,
        httpMetadata: options?.httpMetadata as R2HTTPMetadata | undefined,
        customMetadata: options?.customMetadata,
        httpEtag
      });
      return { key, httpEtag };
    },
    async get(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key,
        size: entry.bytes.byteLength,
        httpEtag: entry.httpEtag,
        httpMetadata: entry.httpMetadata,
        customMetadata: entry.customMetadata,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(entry.bytes);
            controller.close();
          }
        }),
        writeHttpMetadata(headers: Headers) {
          if (entry.httpMetadata?.contentType) {
            headers.set('content-type', entry.httpMetadata.contentType);
          }
        }
      };
    },
    async delete(key: string | string[]) {
      const keys = Array.isArray(key) ? key : [key];
      for (const k of keys) {
        store.delete(k);
      }
    }
  } as unknown as R2Bucket;

  return { db, images, store };
}
