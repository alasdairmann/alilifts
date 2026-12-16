import { db, type OutboxEntry } from './db';
import { applyRemote, clearOutbox, getOutbox, getState, onLocalChange, setSync, type RemoteRecord } from './store';

// Small batches keep each request well under D1 parameter and row size limits.
const CHUNK = 50;

/** The app lives at /k/<key>/; the API sits beside it. */
export function apiBase(): string | null {
  const m = location.pathname.match(/^(\/k\/[^/]+\/)/);
  return m ? m[1] + 'api/' : null;
}

let running = false;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;

export function scheduleSync(delay = 1500) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}

export async function syncNow(): Promise<void> {
  const base = apiBase();
  if (!base) {
    setSync({ state: 'disabled', error: 'Open the app through its private link to sync' });
    return;
  }
  if (running) {
    again = true;
    return;
  }
  running = true;
  setSync({ state: 'syncing', error: undefined });
  try {
    const d = await db();
    let cursor = ((await d.get('meta', 'cursor')) as number) ?? 0;
    const outbox = await getOutbox();
    let more = true;
    let i = 0;
    while (more || i < outbox.length) {
      const batch: OutboxEntry[] = outbox.slice(i, i + CHUNK);
      i += batch.length;
      const s = getState();
      const changes = batch
        .map((e) => {
          const rec = s[e.c].get(e.id);
          if (!rec) return null;
          const { id, updatedAt, deleted, ...data } = rec as { id: string; updatedAt: number; deleted?: boolean };
          // Push what is stored now; outbox u may be older if the record changed again.
          return { c: e.c, id, u: updatedAt, d: !!deleted, data };
        })
        .filter((x) => x != null);
      const res = await fetch(base + 'sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ since: cursor, changes }),
      });
      if (!res.ok) throw new Error(`Sync failed: HTTP ${res.status}`);
      const body = (await res.json()) as { cursor: number; more: boolean; records: RemoteRecord[] };
      await clearOutbox(batch);
      await applyRemote(body.records);
      cursor = body.cursor;
      more = body.more;
      await d.put('meta', cursor, 'cursor');
    }
    const lastSync = Date.now();
    await d.put('meta', lastSync, 'lastSync');
    setSync({ state: 'idle', lastSync });
  } catch (e) {
    setSync({ state: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : String(e) });
  } finally {
    running = false;
    if (again) {
      again = false;
      scheduleSync(200);
    }
  }
}

export function startSync() {
  onLocalChange(() => scheduleSync());
  window.addEventListener('online', () => scheduleSync(100));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleSync(100);
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow();
  }, 60_000);
  void syncNow();
}
