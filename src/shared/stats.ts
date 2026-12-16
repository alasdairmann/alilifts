import type { Category, Exercise, SetEntry, Workout } from './model';

/** Brzycki estimated one rep max. Only meaningful up to 12 reps. */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (36 / (37 - reps));
}

const counts = (s: SetEntry) => s.done !== false && s.type !== 'warmup';

export function setVolume(s: SetEntry, category: Category): number {
  if (category === 'bodyweight' || category === 'cardio' || category === 'duration') return 0;
  return (s.weight ?? 0) * (s.reps ?? 0);
}

export function workoutVolume(w: Workout, exercises: Map<string, Exercise>): number {
  let v = 0;
  for (const e of w.exercises) {
    const cat = exercises.get(e.exerciseId)?.category ?? 'machine';
    for (const s of e.sets) if (counts(s)) v += setVolume(s, cat);
  }
  return v;
}

/** The set Strong shows on a history card: heaviest, then most reps, or longest. */
export function bestSet(sets: SetEntry[], category: Category): SetEntry | undefined {
  const ok = sets.filter(counts);
  const pool = ok.length ? ok : sets;
  const score = (s: SetEntry) => {
    switch (category) {
      case 'duration':
        return s.seconds ?? 0;
      case 'cardio':
        return (s.distance ?? 0) * 1e6 + (s.seconds ?? 0);
      default:
        return (s.weight ?? 0) * 1000 + (s.reps ?? 0);
    }
  };
  return pool.reduce<SetEntry | undefined>((b, s) => (!b || score(s) > score(b) ? s : b), undefined);
}

export interface Records {
  heaviest?: { weight: number; reps: number; at: number };
  bestE1rm?: { value: number; weight: number; reps: number; at: number };
  bestVolume?: { value: number; weight: number; reps: number; at: number };
  mostReps?: { reps: number; at: number };
  /** Best weight at each rep count 1..12. */
  byReps: Record<number, { weight: number; at: number }>;
}

export interface Derived {
  /** exerciseId -> records */
  records: Map<string, Records>;
  /** workoutId -> number of records set in that workout */
  prCount: Map<string, number>;
  /** exerciseId -> completed workouts containing it, newest first */
  history: Map<string, { workout: Workout; sets: SetEntry[] }[]>;
}

/** One chronological pass over completed workouts. */
export function derive(workouts: Workout[], exercises: Map<string, Exercise>): Derived {
  const done = workouts.filter((w) => !w.deleted && w.endedAt != null).sort((a, b) => a.startedAt - b.startedAt);
  const records = new Map<string, Records>();
  const prCount = new Map<string, number>();
  const history = new Map<string, { workout: Workout; sets: SetEntry[] }[]>();

  for (const w of done) {
    let prs = 0;
    const perEx = new Map<string, SetEntry[]>();
    for (const e of w.exercises) perEx.set(e.exerciseId, [...(perEx.get(e.exerciseId) ?? []), ...e.sets]);
    for (const [exId, sets] of perEx) {
      const list = history.get(exId) ?? [];
      list.push({ workout: w, sets });
      history.set(exId, list);
      const cat = exercises.get(exId)?.category ?? 'machine';
      const r = records.get(exId) ?? { byReps: {} };
      const weighted = cat !== 'bodyweight' && cat !== 'cardio' && cat !== 'duration';
      // A workout counts at most one PR per record type per exercise, as Strong does.
      const hit = new Set<string>();
      for (const s of sets) {
        if (!counts(s)) continue;
        const wt = s.weight ?? 0;
        const reps = s.reps ?? 0;
        if (weighted && wt > 0 && reps > 0) {
          if (!r.heaviest || wt > r.heaviest.weight) {
            if (r.heaviest) hit.add('weight');
            r.heaviest = { weight: wt, reps, at: w.startedAt };
          }
          if (reps <= 12) {
            const est = e1rm(wt, reps);
            if (!r.bestE1rm || est > r.bestE1rm.value + 1e-9) {
              if (r.bestE1rm) hit.add('1rm');
              r.bestE1rm = { value: est, weight: wt, reps, at: w.startedAt };
            }
            const prev = r.byReps[reps];
            if (!prev || wt > prev.weight) r.byReps[reps] = { weight: wt, at: w.startedAt };
          }
          const vol = wt * reps;
          if (!r.bestVolume || vol > r.bestVolume.value) {
            if (r.bestVolume) hit.add('volume');
            r.bestVolume = { value: vol, weight: wt, reps, at: w.startedAt };
          }
        } else if (cat === 'bodyweight' && reps > 0) {
          // Bodyweight: most reps at any load, and heaviest added weight when there was some.
          if (wt > 0 && (!r.heaviest || wt > r.heaviest.weight)) {
            if (r.heaviest) hit.add('weight');
            r.heaviest = { weight: wt, reps, at: w.startedAt };
          }
          if (!r.mostReps || reps > r.mostReps.reps) {
            if (r.mostReps) hit.add('reps');
            r.mostReps = { reps, at: w.startedAt };
          }
        }
      }
      prs += hit.size;
      records.set(exId, r);
    }
    prCount.set(w.id, prs);
  }
  for (const list of history.values()) list.reverse();
  return { records, prCount, history };
}

/**
 * Previous values for a set: the set at the same position (and type) in the most recent
 * completed workout containing the exercise, excluding `excludeWorkoutId`.
 */
export function previousSets(
  history: Map<string, { workout: Workout; sets: SetEntry[] }[]>,
  exerciseId: string,
  excludeWorkoutId?: string,
): SetEntry[] | undefined {
  const list = history.get(exerciseId);
  return list?.find((h) => h.workout.id !== excludeWorkoutId)?.sets.filter((s) => s.done !== false);
}
