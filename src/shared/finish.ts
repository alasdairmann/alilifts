import { templateFromWorkout } from './importStrong';
import { newSet, uid, type Template, type Workout } from './model';

export type FinishPrompt = 'none' | 'values' | 'structure' | 'both' | 'new';

/** Key each entry by exercise id and its occurrence, so repeated exercises still match. */
function keyed<T extends { exerciseId: string }>(list: T[]): [string, T][] {
  const seen = new Map<string, number>();
  return list.map((e) => {
    const n = seen.get(e.exerciseId) ?? 0;
    seen.set(e.exerciseId, n + 1);
    return [`${e.exerciseId}#${n}`, e];
  });
}

export function compareToTemplate(w: Workout, t: Template | undefined): FinishPrompt {
  if (!t || t.deleted) return 'new';
  const a = keyed(t.exercises);
  const b = keyed(w.exercises);
  const structure =
    a.length !== b.length || a.some(([k, e], i) => k !== b[i][0] || e.sets.length !== b[i][1].sets.length);
  const tm = new Map(a);
  let values = false;
  for (const [k, e] of b) {
    const te = tm.get(k);
    if (!te) continue;
    e.sets.forEach((s, j) => {
      const ts = te.sets[j];
      if (ts && (ts.weight !== s.weight || ts.reps !== s.reps || (ts.seconds ?? null) !== (s.seconds ?? null) || (ts.distance ?? null) !== (s.distance ?? null)))
        values = true;
    });
  }
  return structure && values ? 'both' : structure ? 'structure' : values ? 'values' : 'none';
}

/** Copy each completed set's numbers onto the matching template set. Unmatched sets are ignored. */
export function applyValues(t: Template, w: Workout): Template {
  const wm = new Map(keyed(w.exercises));
  return {
    ...t,
    exercises: keyed(t.exercises).map(([k, te]) => {
      const we = wm.get(k);
      if (!we) return te;
      return {
        ...te,
        sets: te.sets.map((ts, j) => {
          const s = we.sets[j];
          if (!s || !s.done) return ts;
          return { ...ts, weight: s.weight, reps: s.reps, distance: s.distance, seconds: s.seconds };
        }),
      };
    }),
  };
}

/** Replace the template with the workout as performed, keeping its identity. */
export function rebuildTemplate(t: Template, w: Workout): Template {
  const fresh = templateFromWorkout(w, t.name, t.id, t.sortOrder);
  return { ...fresh, note: t.note, folder: t.folder };
}

/** A new live workout copied from a template. Previous values fill the inputs where the template has none. */
export function workoutFromTemplate(t: Template): Workout {
  return {
    id: uid(),
    updatedAt: Date.now(),
    name: t.name,
    startedAt: Date.now(),
    endedAt: null,
    templateId: t.id,
    note: undefined,
    exercises: t.exercises.map((e) => ({
      id: uid(),
      exerciseId: e.exerciseId,
      restSeconds: e.restSeconds,
      note: e.note,
      supersetGroup: e.supersetGroup,
      sets: e.sets.map((s) => newSet({ type: s.type, weight: s.weight, reps: s.reps, distance: s.distance, seconds: s.seconds, restSeconds: s.restSeconds, done: false })),
    })),
  };
}
