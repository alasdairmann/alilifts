import { useSyncExternalStore } from 'react';
import type { SetEntry } from './shared/model';

/**
 * Deleted sets, per exercise, newest last. Kept in localStorage so an undo still works
 * after the app was closed, and in a later workout with the same exercise.
 */
interface Deleted {
  set: SetEntry;
  index: number;
  at: number;
  from: string; // workout or template id it was deleted from
}
const KEY = 'alilifts.deletedSets';
const MAX = 10; // per exercise
let data: Record<string, Deleted[]> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Deleted[]>;
  } catch {
    return {};
  }
})();
const listeners = new Set<() => void>();
function save(next: Record<string, Deleted[]>) {
  data = next;
  localStorage.setItem(KEY, JSON.stringify(data));
  for (const l of listeners) l();
}

export function pushDeleted(exerciseId: string, set: SetEntry, index: number, from: string) {
  const list = [...(data[exerciseId] ?? []), { set, index, at: Date.now(), from }].slice(-MAX);
  save({ ...data, [exerciseId]: list });
}

export function popDeleted(exerciseId: string): Deleted | undefined {
  const list = data[exerciseId];
  if (!list?.length) return undefined;
  const d = list[list.length - 1];
  save({ ...data, [exerciseId]: list.slice(0, -1) });
  return d;
}

export function useDeletedCount(exerciseId: string): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => data[exerciseId]?.length ?? 0,
  );
}
