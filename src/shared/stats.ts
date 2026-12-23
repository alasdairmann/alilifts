import type { Category, EntryExercise, Exercise, SetEntry, Template, Workout } from './model';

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

/** Heavy, medium and light work. The gaps between "about 5", "8 to 12" and "15 plus" go to the nearer side. */
export type RepRange = 'low' | 'mid' | 'high';
export function repRange(reps: number): RepRange {
  return reps <= 6 ? 'low' : reps <= 14 ? 'mid' : 'high';
}
/** Cardio and timed exercises have no reps, so they keep a single best under 'any'. */
export type BestByRange = Partial<Record<RepRange | 'any', SetEntry>>;

const hasReps = (c: Category) => c !== 'cardio' && c !== 'duration';

/**
 * Is `a` a better set than `b`? Weighted sets compare by estimated one rep max, so 138 x 11
 * beats 142 x 7. This uses Epley rather than Brzycki, which breaks down on high reps.
 * Bodyweight sets compare by added weight, then reps, because body weight isn't recorded.
 */
function beats(a: SetEntry, b: SetEntry, category: Category): boolean {
  const est = (s: SetEntry) => (category === 'bodyweight' ? 0 : (s.weight ?? 0) * (1 + (s.reps ?? 0) / 30));
  const diff = est(a) - est(b) || (a.weight ?? 0) - (b.weight ?? 0) || (a.reps ?? 0) - (b.reps ?? 0);
  return diff > 0;
}

function addToBest(best: BestByRange, sets: SetEntry[], category: Category) {
  if (!hasReps(category)) {
    const top = bestSet([...(best.any ? [best.any] : []), ...sets.filter(counts)], category);
    if (top) best.any = top;
    return;
  }
  for (const s of sets) {
    if (!counts(s) || !s.reps || s.reps < 0) continue;
    const range = repRange(s.reps);
    const cur = best[range];
    if (!cur || beats(s, cur, category)) best[range] = s;
  }
}

/** The best set to show for each row: from the rep range that row was in last time. */
export function bestForRows(best: BestByRange | undefined, rows: SetEntry[], last: (SetEntry | undefined)[] | undefined, category: Category): (SetEntry | undefined)[] {
  // A row added beyond last time's sets follows the typed reps, or the last known set.
  const fallback = last?.findLast((s) => s?.reps)?.reps;
  return rows.map((row, i) => {
    if (!best || row.type === 'warmup') return undefined;
    if (!hasReps(category)) return best.any;
    const reps = last?.[i]?.reps || row.reps || fallback;
    return reps ? best[repRange(reps)] : undefined;
  });
}

export interface Records {
  heaviest?: { weight: number; reps: number; at: number; workoutId: string };
  bestE1rm?: { value: number; weight: number; reps: number; at: number; workoutId: string };
  bestVolume?: { value: number; weight: number; reps: number; at: number; workoutId: string };
  mostReps?: { reps: number; at: number; workoutId: string };
  /** Best weight at each rep count 1..12. */
  byReps: Record<number, { weight: number; at: number; workoutId: string }>;
}

export interface Derived {
  /** exerciseId -> records */
  records: Map<string, Records>;
  /** exerciseId -> best set in each rep range */
  best: Map<string, BestByRange>;
  /** workoutId -> number of records set in that workout */
  prCount: Map<string, number>;
  /** exerciseId -> completed workouts containing it, newest first */
  history: Map<string, { workout: Workout; sets: SetEntry[] }[]>;
  /** workoutId -> each record broken in it, with the new best */
  prs: Map<string, PR[]>;
  /** workoutId -> its number among completed workouts, oldest first (1 = first ever) */
  ordinal: Map<string, number>;
}

export type PRKind = 'weight' | '1rm' | 'volume' | 'reps';
export interface PR {
  exerciseId: string;
  kind: PRKind;
  /** kg for weight and 1rm, kg x reps for volume, reps for reps */
  value: number;
  weight: number;
  reps: number;
}

/** One chronological pass over completed workouts. */
export function derive(workouts: Workout[], exercises: Map<string, Exercise>): Derived {
  const done = workouts.filter((w) => !w.deleted && w.endedAt != null).sort((a, b) => a.startedAt - b.startedAt);
  const records = new Map<string, Records>();
  const best = new Map<string, BestByRange>();
  const prCount = new Map<string, number>();
  const history = new Map<string, { workout: Workout; sets: SetEntry[] }[]>();
  const prs = new Map<string, PR[]>();
  const ordinal = new Map<string, number>();

  for (const w of done) {
    ordinal.set(w.id, ordinal.size + 1);
    const broken: PR[] = [];
    const perEx = new Map<string, SetEntry[]>();
    for (const e of w.exercises) perEx.set(e.exerciseId, [...(perEx.get(e.exerciseId) ?? []), ...e.sets]);
    for (const [exId, sets] of perEx) {
      const list = history.get(exId) ?? [];
      list.push({ workout: w, sets });
      history.set(exId, list);
      const exercise = exercises.get(exId);
      const cat = exercise?.category ?? 'machine';
      const r = records.get(exId) ?? { byReps: {} };
      // After Clear Records, older workouts stay in history but don't count.
      if (exercise?.recordsFrom != null && w.startedAt < exercise.recordsFrom) continue;
      const top = best.get(exId) ?? {};
      addToBest(top, sets, cat);
      best.set(exId, top);
      const weighted = cat !== 'bodyweight' && cat !== 'cardio' && cat !== 'duration';
      // A workout counts at most one PR per record type per exercise, as Strong does.
      const hit = new Map<PRKind, PR>();
      for (const s of sets) {
        if (!counts(s)) continue;
        const wt = s.weight ?? 0;
        const reps = s.reps ?? 0;
        if (weighted && wt > 0 && reps > 0) {
          if (!r.heaviest || wt > r.heaviest.weight) {
            if (r.heaviest) hit.set('weight', { exerciseId: exId, kind: 'weight', value: wt, weight: wt, reps });
            r.heaviest = { weight: wt, reps, at: w.startedAt, workoutId: w.id };
          }
          if (reps <= 12) {
            const est = e1rm(wt, reps);
            if (!r.bestE1rm || est > r.bestE1rm.value + 1e-9) {
              if (r.bestE1rm) hit.set('1rm', { exerciseId: exId, kind: '1rm', value: est, weight: wt, reps });
              r.bestE1rm = { value: est, weight: wt, reps, at: w.startedAt, workoutId: w.id };
            }
            const prev = r.byReps[reps];
            if (!prev || wt > prev.weight) r.byReps[reps] = { weight: wt, at: w.startedAt, workoutId: w.id };
          }
          const vol = wt * reps;
          if (!r.bestVolume || vol > r.bestVolume.value) {
            if (r.bestVolume) hit.set('volume', { exerciseId: exId, kind: 'volume', value: vol, weight: wt, reps });
            r.bestVolume = { value: vol, weight: wt, reps, at: w.startedAt, workoutId: w.id };
          }
        } else if (cat === 'bodyweight' && reps > 0) {
          // Bodyweight: most reps at any load, and heaviest added weight when there was some.
          if (wt > 0 && (!r.heaviest || wt > r.heaviest.weight)) {
            if (r.heaviest) hit.set('weight', { exerciseId: exId, kind: 'weight', value: wt, weight: wt, reps });
            r.heaviest = { weight: wt, reps, at: w.startedAt, workoutId: w.id };
          }
          if (!r.mostReps || reps > r.mostReps.reps) {
            if (r.mostReps) hit.set('reps', { exerciseId: exId, kind: 'reps', value: reps, weight: wt, reps });
            r.mostReps = { reps, at: w.startedAt, workoutId: w.id };
          }
        }
      }
      broken.push(...hit.values());
      records.set(exId, r);
    }
    prCount.set(w.id, broken.length);
    if (broken.length) prs.set(w.id, broken);
  }
  for (const list of history.values()) list.reverse();
  return { records, best, prCount, history, prs, ordinal };
}

/** How many entries of the same exercise come before this one in the list. */
function occurrence(entries: EntryExercise[], entry: EntryExercise): number {
  return entries.slice(0, entries.indexOf(entry)).filter((e) => e.exerciseId === entry.exerciseId).length;
}

/**
 * Completed sets of an exercise in the most recent completed workout containing it, excluding
 * `excludeWorkoutId`. `nth` picks the entry when a workout has the exercise more than once.
 */
export function previousSets(history: Derived['history'], exerciseId: string, excludeWorkoutId?: string, nth = 0): SetEntry[] | undefined {
  const last = history.get(exerciseId)?.find((h) => h.workout.id !== excludeWorkoutId)?.workout;
  return last?.exercises.filter((e) => e.exerciseId === exerciseId)[nth]?.sets.filter((s) => s.done !== false);
}

/**
 * The numbers shown greyed out in a workout, by row: last time's set, or the template's
 * where last time had fewer sets. Ticking a set takes them for any field left empty.
 */
export function suggestedSets(history: Derived['history'], w: Pick<Workout, 'id' | 'exercises'>, entry: EntryExercise, template?: Template): SetEntry[] {
  const nth = occurrence(w.exercises, entry);
  const prev = previousSets(history, entry.exerciseId, w.id, nth) ?? [];
  const planned = template?.exercises.filter((e) => e.exerciseId === entry.exerciseId)[nth]?.sets ?? [];
  return [...prev, ...planned.slice(prev.length)];
}

/** Fill the empty fields of a set from its suggestion. */
export function fillFromPrev(s: SetEntry, p: SetEntry | undefined): SetEntry {
  if (!p) return s;
  return {
    ...s,
    weight: s.weight ?? p.weight,
    reps: s.reps ?? p.reps,
    distance: s.distance ?? p.distance,
    seconds: s.seconds ?? p.seconds,
  };
}
