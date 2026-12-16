/// <reference types="@cloudflare/workers-types" />
/**
 * AliLifts Worker: serves the app and a small sync API on D1.
 *
 * Every URL lives under /k/<SYNC_KEY>/. Requests without the right key get a 404,
 * so the private link is the only way in. The key is a Worker secret.
 */

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  SYNC_KEY: string;
}

interface Change {
  c: string; // collection
  id: string;
  u: number; // updatedAt
  d?: boolean; // deleted
  data: unknown;
}

const COLLECTIONS = new Set(['exercises', 'templates', 'workouts']);
const PAGE = 500;
const MAX_CHANGES = 1000;

let schemaReady: Promise<unknown> | null = null;
function ensureSchema(db: D1Database) {
  schemaReady ??= db
    .batch([
      db.prepare(
        `CREATE TABLE IF NOT EXISTS records (
          collection TEXT NOT NULL,
          id TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          deleted INTEGER NOT NULL DEFAULT 0,
          data TEXT NOT NULL,
          seq INTEGER NOT NULL,
          PRIMARY KEY (collection, id)
        )`,
      ),
      db.prepare(`CREATE INDEX IF NOT EXISTS records_seq ON records (seq)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS counter (k TEXT PRIMARY KEY, v INTEGER NOT NULL)`),
      db.prepare(`INSERT OR IGNORE INTO counter (k, v) VALUES ('seq', 0)`),
    ])
    .catch((e) => {
      schemaReady = null;
      throw e;
    });
  return schemaReady;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

const notFound = () =>
  new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', 'x-robots-tag': 'noindex' } });

function validChange(x: unknown): x is Change {
  if (!x || typeof x !== 'object') return false;
  const c = x as Record<string, unknown>;
  return (
    typeof c.c === 'string' &&
    COLLECTIONS.has(c.c) &&
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    c.id.length <= 200 &&
    typeof c.u === 'number' &&
    Number.isFinite(c.u) &&
    c.data !== undefined
  );
}

export async function handleSync(req: Request, db: D1Database): Promise<Response> {
  let body: { since?: unknown; changes?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const since = typeof body.since === 'number' && body.since >= 0 ? Math.floor(body.since) : 0;
  const changes = Array.isArray(body.changes) ? body.changes : [];
  if (changes.length > MAX_CHANGES) return json({ error: `at most ${MAX_CHANGES} changes per request` }, 413);
  if (!changes.every(validChange)) return json({ error: 'invalid change' }, 400);

  await ensureSchema(db);

  if (changes.length) {
    const payload = JSON.stringify(
      changes.map((c) => ({ c: c.c, id: c.id, u: Math.floor(c.u), d: c.d ? 1 : 0, data: JSON.stringify(c.data) })),
    );
    // Two statements in one transaction: reserve n sequence numbers, then upsert every
    // change with its own number. Last writer wins by updatedAt; ties keep the stored copy.
    await db.batch([
      db.prepare(`UPDATE counter SET v = v + ?1 WHERE k = 'seq'`).bind(changes.length),
      db
        .prepare(
          `INSERT INTO records (collection, id, updated_at, deleted, data, seq)
           SELECT json_extract(value, '$.c'), json_extract(value, '$.id'), json_extract(value, '$.u'),
                  json_extract(value, '$.d'), json_extract(value, '$.data'),
                  (SELECT v FROM counter WHERE k = 'seq') - ?2 + key + 1
           FROM json_each(?1) WHERE true
           ON CONFLICT (collection, id) DO UPDATE SET
             updated_at = excluded.updated_at, deleted = excluded.deleted,
             data = excluded.data, seq = excluded.seq
           WHERE excluded.updated_at > records.updated_at`,
        )
        .bind(payload, changes.length),
    ]);
  }

  const { results } = await db
    .prepare(`SELECT collection, id, updated_at, deleted, data, seq FROM records WHERE seq > ?1 ORDER BY seq LIMIT ?2`)
    .bind(since, PAGE)
    .all<{ collection: string; id: string; updated_at: number; deleted: number; data: string; seq: number }>();

  const records = results.map((r) => ({ c: r.collection, id: r.id, u: r.updated_at, d: !!r.deleted, data: JSON.parse(r.data) }));
  const cursor = results.length ? results[results.length - 1].seq : since;
  return json({ cursor, more: results.length === PAGE, records, serverTime: Date.now() });
}

function manifest(): string {
  return JSON.stringify({
    name: 'AliLifts',
    short_name: 'AliLifts',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/k\/([^/]+)(\/.*)?$/);
    if (!m) return notFound();
    if (!env.SYNC_KEY) return new Response('SYNC_KEY secret is not set on this Worker', { status: 500 });
    if (!timingSafeEqual(m[1], env.SYNC_KEY)) return notFound();

    const rest = m[2] ?? '';
    // Without a trailing slash, relative asset URLs would resolve outside the key folder.
    if (rest === '') return Response.redirect(`${url.origin}/k/${m[1]}/`, 301);

    let res: Response;
    if (rest === '/api/sync') {
      if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
      res = await handleSync(req, env.DB);
    } else if (rest === '/api/ping') {
      res = json({ ok: true });
    } else if (rest === '/manifest.webmanifest') {
      res = new Response(manifest(), { headers: { 'content-type': 'application/manifest+json' } });
    } else {
      // The asset server redirects /index.html to /, which would leave the key folder.
      const assetUrl = new URL(rest === '/index.html' ? '/' : rest, url.origin);
      assetUrl.search = url.search;
      res = await env.ASSETS.fetch(new Request(assetUrl, req));
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) {
        const target = new URL(loc, url.origin);
        return Response.redirect(`${url.origin}/k/${m[1]}${target.pathname}${target.search}`, res.status);
      }
      if (rest === '/' || rest === '/index.html' || rest === '/sw.js') {
        res = new Response(res.body, res);
        res.headers.set('cache-control', 'no-cache');
      }
    }
    res = new Response(res.body, res);
    // The key is in the path: never send it anywhere in a Referer header.
    res.headers.set('referrer-policy', 'no-referrer');
    res.headers.set('x-robots-tag', 'noindex');
    return res;
  },
} satisfies ExportedHandler<Env>;
