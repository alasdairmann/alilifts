import { useSyncExternalStore } from 'react';
import { lastGym, tagPastGyms, type GymScope } from './shared/gyms';
import type { TimerSoundId } from './timer';
import { db, type OutboxEntry } from './db';
import {
  COLLECTIONS,
  DEFAULT_REST,
  normalizeExercise,
  type Collection,
  type Exercise,
  type RecordOf,
  type Template,
  type Workout,
} from './shared/model';

export interface Settings {
  unit: 'kg' | 'lb';
  defaultRest: number;
  timerSound: TimerSoundId;
  soundOnSilent: boolean;
  /** 0..1 */
  timerVolume: number;
  timerVibrate: boolean;
  finishPrompt: boolean;
  /** Gym picked for the next workout, null for none. Unset, it is the last workout's gym. */
  gym?: string | null;
  /** Gyms added on this phone, so one shows before its first workout. */
  gyms: string[];
  /** Which exercises keep separate numbers per gym. */
  gymScope: GymScope;
}

/** Older versions stored timerSound as on/off. */
function normalizeSettings(s: Settings): Settings {
  const v = s.timerSound as unknown;
  return typeof v === 'boolean' ? { ...s, timerSound: v ? 'chime' : 'off' } : s;
}

export const DEFAULT_SETTINGS: Settings = {
  unit: 'kg',
  defaultRest: DEFAULT_REST,
  timerSound: 'chime',
  soundOnSilent: false,
  timerVolume: 1,
  timerVibrate: true,
  finishPrompt: true,
  gyms: [],
  gymScope: 'machines',
};

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'offline' | 'error' | 'disabled';
  lastSync: number | null;
  pending: number;
  error?: string;
}

export interface State {
  ready: boolean;
  exercises: Map<string, Exercise>;
  templates: Map<string, Template>;
  workouts: Map<string, Workout>;
  settings: Settings;
  sync: SyncStatus;
}

let state: State = {
  ready: false,
  exercises: new Map(),
  templates: new Map(),
  workouts: new Map(),
  settings: DEFAULT_SETTINGS,
  sync: { state: 'idle', lastSync: null, pending: 0 },
};

const listeners = new Set<() => void>();
function emit() {
  for (const l of listeners) l();
}
function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

export const getState = () => state;
export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function useStore(): State {
  return useSyncExternalStore(subscribe, getState);
}

// ---------- loading ----------

export async function loadStore() {
  const d = await db();
  const [exercises, templates, workouts, outbox, settings, lastSync] = await Promise.all([
    d.getAll('exercises'),
    d.getAll('templates'),
    d.getAll('workouts'),
    d.count('outbox'),
    d.get('meta', 'settings'),
    d.get('meta', 'lastSync'),
  ]);
  setState({
    ready: true,
    exercises: new Map(exercises.map((x) => [x.id, normalizeExercise(x)])),
    templates: new Map(templates.map((x) => [x.id, x])),
    workouts: new Map(workouts.map((x) => [x.id, x])),
    settings: normalizeSettings({ ...DEFAULT_SETTINGS, ...((settings as Partial<Settings>) ?? {}) }),
    sync: { ...state.sync, pending: outbox, lastSync: (lastSync as number) ?? null },
  });
}

/** Fill in the gyms of workouts from before tags existed, once per device. */
export async function tagPastOnce() {
  const d = await db();
  if (await d.get('meta', 'pastGymsTagged')) return;
  const tagged = tagPastGyms(state.workouts.values());
  if (!tagged.length) return;
  await putMany('workouts', tagged);
  await d.put('meta', true, 'pastGymsTagged');
}

// ---------- writes ----------

type ChangeListener = () => void;
const changeListeners = new Set<ChangeListener>();
/** Called after every local change, used by sync to schedule a push. */
export function onLocalChange(l: ChangeListener) {
  changeListeners.add(l);
  return () => changeListeners.delete(l);
}

/** Save records locally and queue them for sync. updatedAt always moves forward. */
export async function putMany<C extends Collection>(c: C, records: RecordOf<C>[]) {
  if (!records.length) return;
  const map = new Map(state[c] as Map<string, RecordOf<C>>);
  const now = Date.now();
  const saved: RecordOf<C>[] = records.map((r) => {
    const prev = map.get(r.id);
    const updatedAt = Math.max(now, (prev?.updatedAt ?? 0) + 1);
    const rec = { ...r, updatedAt } as RecordOf<C>;
    map.set(r.id, rec);
    return rec;
  });
  setState({ [c]: map } as Partial<State>);

  const d = await db();
  const tx = d.transaction([c, 'outbox'], 'readwrite');
  for (const rec of saved) {
    // Typed loosely because the store name is a union here.
    void (tx.objectStore(c) as unknown as { put(v: unknown): Promise<unknown> }).put(rec);
    void tx.objectStore('outbox').put({ key: `${c}:${rec.id}`, c, id: rec.id, u: rec.updatedAt });
  }
  await tx.done;
  setSync({ pending: await d.count('outbox') });
  for (const l of changeListeners) l();
}

export const put = <C extends Collection>(c: C, record: RecordOf<C>) => putMany(c, [record]);

export function remove<C extends Collection>(c: C, record: RecordOf<C>) {
  return put(c, { ...record, deleted: true });
}

export async function saveSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  setState({ settings });
  await (await db()).put('meta', settings, 'settings');
}

export function setSync(patch: Partial<SyncStatus>) {
  setState({ sync: { ...state.sync, ...patch } });
}

// ---------- applying remote changes ----------

export interface RemoteRecord {
  c: Collection;
  id: string;
  u: number;
  d: boolean;
  data: unknown;
}

/** Apply pulled records with last-writer-wins. Returns how many changed locally. */
export async function applyRemote(records: RemoteRecord[]): Promise<number> {
  const maps = Object.fromEntries(COLLECTIONS.map((c) => [c, new Map(state[c] as Map<string, { updatedAt: number }>)])) as Record<
    Collection,
    Map<string, { updatedAt: number }>
  >;
  const accepted: { c: Collection; rec: { id: string; updatedAt: number } }[] = [];
  for (const r of records) {
    if (!COLLECTIONS.includes(r.c)) continue;
    const local = maps[r.c].get(r.id);
    if (local && local.updatedAt >= r.u) continue;
    let rec: { id: string; updatedAt: number; deleted?: boolean } = { ...(r.data as object), id: r.id, updatedAt: r.u, deleted: r.d || undefined };
    if (r.c === 'exercises') rec = normalizeExercise(rec as unknown as Exercise);
    maps[r.c].set(r.id, rec);
    accepted.push({ c: r.c, rec });
  }
  if (!accepted.length) return 0;
  setState(maps as unknown as Partial<State>);
  const d = await db();
  const tx = d.transaction([...COLLECTIONS], 'readwrite');
  for (const { c, rec } of accepted) void (tx.objectStore(c) as unknown as { put(v: unknown): Promise<unknown> }).put(rec);
  await tx.done;
  return accepted.length;
}

export async function getOutbox(): Promise<OutboxEntry[]> {
  return (await db()).getAll('outbox');
}

/** Drop outbox entries that were pushed, unless the record changed again since. */
export async function clearOutbox(pushed: OutboxEntry[]) {
  const d = await db();
  const tx = d.transaction('outbox', 'readwrite');
  for (const e of pushed) {
    const cur = await tx.store.get(e.key);
    if (cur && cur.u === e.u) await tx.store.delete(e.key);
  }
  await tx.done;
  setSync({ pending: await d.count('outbox') });
}

// ---------- selectors ----------

export const live = <T extends { deleted?: boolean }>(m: Map<string, T>) => [...m.values()].filter((x) => !x.deleted);

export function activeWorkout(s: State): Workout | undefined {
  return live(s.workouts).find((w) => w.endedAt == null);
}

/** The gym the next workout starts with. */
export function nextGym(s: State): string | undefined {
  return s.settings.gym === undefined ? lastGym(s.workouts.values()) : (s.settings.gym ?? undefined);
}

/** Everything for the backup file. Tombstones included so a restore keeps deletions. */
export function snapshot() {
  return {
    app: 'alilifts',
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises: [...state.exercises.values()],
    templates: [...state.templates.values()],
    workouts: [...state.workouts.values()],
    settings: state.settings,
  };
}
