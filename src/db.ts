import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Collection, Exercise, Template, Workout } from './shared/model';

export interface OutboxEntry {
  key: string; // `${collection}:${id}`
  c: Collection;
  id: string;
  u: number; // updatedAt of the change that queued it
}

interface Schema extends DBSchema {
  exercises: { key: string; value: Exercise };
  templates: { key: string; value: Template };
  workouts: { key: string; value: Workout };
  outbox: { key: string; value: OutboxEntry };
  meta: { key: string; value: unknown };
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null;

export function db(name = 'alilifts') {
  dbp ??= openDB<Schema>(name, 1, {
    upgrade(d) {
      d.createObjectStore('exercises', { keyPath: 'id' });
      d.createObjectStore('templates', { keyPath: 'id' });
      d.createObjectStore('workouts', { keyPath: 'id' });
      d.createObjectStore('outbox', { keyPath: 'key' });
      d.createObjectStore('meta');
    },
  });
  return dbp;
}

/** Test hook: forget the cached connection. */
export function resetDbForTests() {
  dbp = null;
}
