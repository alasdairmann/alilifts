import { atGym, gymFor, type GymScope } from './gyms';
import { newSet, type BestPick, type Category, type EntryExercise, type Exercise, type RepRange, type SetEntry, type Template, type Workout } from './model';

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

export type BestByRange = Partial<Record<RepRange, SetEntry>>;

const hasReps = (c: Category) => c !== 'cardio' && c !== 'duration';

/** The gaps between "about 5", "8 to 12" and "15 plus" go to the nearer side. */
export function repRange(reps: number): RepRange {
  return reps <= 6 ? 'low' : reps <= 14 ? 'mid' : 'high';
}
export const RANGE_LABEL: Record<RepRange, string> = { low: '1-6 reps', mid: '7-14 reps', high: '15+ reps', any: '' };

/** The range a completed set counts towards, if any. */
function rangeOf(s: SetEntry, category: Category): RepRange | undefined {
  if (!counts(s)) return undefined;
  if (!hasReps(category)) return 'any';
  return s.reps && s.reps > 0 ? repRange(s.reps) : undefined;
}

/**
 * Estimated one rep max for comparing sets, or 0 where weight doesn't tell (bodyweight, timed).
 * This uses Epley rather than Brzycki, which breaks down on high reps.
 */
function strength(s: Pick<SetEntry, 'weight' | 'reps'>, category: Category): number {
  if (category === 'bodyweight' || !hasReps(category)) return 0;
  return (s.weight ?? 0) * (1 + (s.reps ?? 0) / 30);
}

/**
 * Is `a` a better set than `b`? Weighted sets compare by estimated one rep max, so 138 x 11
 * beats 142 x 7. Bodyweight sets compare by added weight, then reps, because body weight
 * isn't recorded.
 */
function beats(a: SetEntry, b: SetEntry, category: Category): boolean {
  if (!hasReps(category)) return bestSet([b, a], category) === a;
  return (strength(a, category) - strength(b, category) || (a.weight ?? 0) - (b.weight ?? 0) || (a.reps ?? 0) - (b.reps ?? 0)) > 0;
}

/** Sets further apart than this in strength are taken to come from different machines. */
const SAME_MACHINE = 1.25;

type ExerciseHistory = { workout: Workout; sets: SetEntry[] }[];

/**
 * The best set in each rep range. A set picked by hand replaces everything before it, and
 * later workouts build on it. In the other ranges, older sets far stronger than the pick are
 * left out, as they come from a machine with different numbers. With a gym, only sets and
 * picks from that gym count.
 */
export function bestByRange(all: ExerciseHistory, exercise: Exercise | undefined, gym?: string, usePicks = true): BestByRange {
  const history = atGym(all, gym);
  const category = exercise?.category ?? 'machine';
  const from = exercise?.recordsFrom ?? -Infinity;
  const picks = usePicks ? activePicks(exercise, gym) : {};
  const picked = Object.values(picks);
  const top = Math.max(0, ...picked.map((p) => strength(p.set, category)));
  const limit = top ? top * SAME_MACHINE : Infinity;
  const firstPick = Math.min(...picked.map((p) => p.since));
  const best: BestByRange = {};
  for (const [range, p] of Object.entries(picks)) best[range as RepRange] = newSet({ ...p.set, id: `pick:${range}`, done: true });
  for (const { workout, sets } of history) {
    if (workout.startedAt < from) continue;
    for (const s of sets) {
      const range = rangeOf(s, category);
      if (!range) continue;
      const pick = picks[range];
      if (pick ? workout.startedAt < pick.since : workout.startedAt < firstPick && strength(s, category) > limit) continue;
      const cur = best[range];
      if (!cur || beats(s, cur, category)) best[range] = s;
    }
  }
  return best;
}

/** Picks made before Clear Records no longer count. */
function activePicks(exercise: Exercise | undefined, gym: string | undefined): NonNullable<Exercise['bestPicks']> {
  const from = exercise?.recordsFrom ?? -Infinity;
  return Object.fromEntries(Object.entries((gym ? exercise?.gymPicks?.[gym] : exercise?.bestPicks) ?? {}).filter(([, p]) => p.since >= from));
}

const sameNumbers = (a: BestPick['set'], b: BestPick['set']) =>
  (a.weight ?? 0) === (b.weight ?? 0) && (a.reps ?? 0) === (b.reps ?? 0) && (a.distance ?? 0) === (b.distance ?? 0) && (a.seconds ?? 0) === (b.seconds ?? 0);

export interface BestOption {
  set: SetEntry;
  at: number;
  allTime: boolean;
  current: boolean;
}

/**
 * Other sets to use as the best: the all-time best, then the best at each distinct weight,
 * most recently used first. Weights within 5% share one option, so a different machine isn't
 * buried under small steps on the usual one.
 */
export function bestOptions(all: ExerciseHistory, exercise: Exercise | undefined, range: RepRange, gym?: string, max = 7): BestOption[] {
  const history = atGym(all, gym);
  const category = exercise?.category ?? 'machine';
  const from = exercise?.recordsFrom ?? -Infinity;
  const current = bestByRange(history, exercise, gym)[range];
  const allTime = bestByRange(history, exercise, gym, false)[range];
  const groups: { weight: number; set: SetEntry; at: number }[] = [];
  for (const { workout, sets } of history) {
    if (workout.startedAt < from) continue;
    for (const s of sets) {
      if (rangeOf(s, category) !== range) continue;
      const w = s.weight ?? 0;
      const g = groups.find((x) => (strength(s, category) && x.weight ? Math.abs(w / x.weight - 1) <= 0.05 : sameNumbers(s, x.set)));
      if (!g) groups.push({ weight: w, set: s, at: workout.startedAt });
      else if (beats(s, g.set, category)) Object.assign(g, { set: s, at: workout.startedAt });
    }
  }
  const options = groups.map(({ set, at }) => ({ set, at, allTime: !!allTime && sameNumbers(set, allTime), current: !!current && sameNumbers(set, current) }));
  // The all-time best comes first, and the one in use is never cut off.
  const rank = (o: BestOption) => (o.allTime ? 0 : o.current ? 1 : 2);
  const keep = new Set([...options].sort((a, b) => rank(a) - rank(b)).slice(0, max));
  return options.filter((o) => keep.has(o)).sort((a, b) => Number(b.allTime) - Number(a.allTime));
}

/**
 * Use `option` as the best in `range` from the workout started at `since`. Picks in other
 * ranges stay only if they look like the same machine. Going back to the all-time best
 * removes the pick.
 */
export function pickBest(history: ExerciseHistory, exercise: Exercise, range: RepRange, option: BestOption, since: number, gym?: string): Exercise {
  const best = bestByRange(history, exercise, gym);
  const strong = strength(option.set, exercise.category);
  const numbers = ({ weight, reps, distance, seconds }: BestPick['set']): BestPick['set'] => ({ weight, reps, distance, seconds });
  const picks: NonNullable<Exercise['bestPicks']> = {};
  for (const [key, old] of Object.entries(activePicks(exercise, gym))) {
    const r = key as RepRange;
    if (r === range) continue;
    const fits = [best[r], old.set].find((s) => {
      const ratio = s ? strength(s, exercise.category) / strong : 0;
      return ratio <= SAME_MACHINE && ratio >= 1 / SAME_MACHINE;
    });
    if (fits) picks[r] = { set: numbers(fits), since };
  }
  if (!option.allTime) picks[range] = { set: numbers(option.set), since };
  const kept = Object.keys(picks).length ? picks : undefined;
  if (!gym) return { ...exercise, bestPicks: kept };
  const { [gym]: _, ...others } = exercise.gymPicks ?? {};
  const gymPicks = kept ? { ...others, [gym]: kept } : others;
  return { ...exercise, gymPicks: Object.keys(gymPicks).length ? gymPicks : undefined };
}

/**
 * The rep range of each row, from what that row was last time. A later set with fewer reps at
 * set 1's weight or less is tired rather than heavy, so it stays in set 1's range.
 */
export function rowRanges(rows: SetEntry[], last: SetEntry[] | undefined, category: Category): (RepRange | undefined)[] {
  if (!hasReps(category)) return rows.map((row) => (row.type === 'warmup' ? undefined : 'any'));
  // A row added beyond last time's sets follows the typed numbers, or the last known set.
  const fallback = last?.findLast((s) => s.reps);
  const basis = rows.map((row, i) => (last?.[i]?.reps ? last[i] : row.reps ? row : fallback));
  const first = basis.find((b, i) => b && rows[i].type !== 'warmup');
  return rows.map((row, i) => {
    const b = basis[i];
    if (!b?.reps || row.type === 'warmup') return undefined;
    const tired = first?.reps && b.reps < first.reps && (b.weight ?? first.weight ?? 0) <= (first.weight ?? 0);
    return repRange(tired ? first.reps! : b.reps);
  });
}

/** Total work in a list of sets, to choose between days with the same top set. */
const work = (sets: SetEntry[], category: Category) =>
  sets.reduce((sum, s) => sum + (!hasReps(category) ? (s.distance ?? 0) * 1e6 + (s.seconds ?? 0) : (category === 'bodyweight' ? 1 : (s.weight ?? 0)) * (s.reps ?? 0)), 0);

/**
 * The best to show on each row: the day of the best set in the row's range, set by set, so
 * the second row is compared with the second set of that day. When several days share the
 * same best set, the one with the most work counts. Rows beyond that day's sets have none.
 */
export function bestByRow(all: ExerciseHistory, exercise: Exercise | undefined, best: BestByRange, ranges: (RepRange | undefined)[], gym?: string): (SetEntry | undefined)[] {
  const category = exercise?.category ?? 'machine';
  const from = exercise?.recordsFrom ?? -Infinity;
  const history = atGym(all, gym).filter((h) => h.workout.startedAt >= from);
  const days: Partial<Record<RepRange, SetEntry[]>> = {};
  for (const range of new Set(ranges)) {
    const top = range && best[range];
    if (!range || !top) continue;
    // A picked best whose workout is gone still shows on the first row.
    let day = [top];
    let most = -1;
    for (const { workout } of history) {
      for (const e of workout.exercises) {
        if (e.exerciseId !== exercise?.id) continue;
        const sets = e.sets.filter(counts);
        const at = sets.findIndex((s) => rangeOf(s, category) === range && sameNumbers(s, top));
        if (at < 0) continue;
        const groups = rowRanges(sets, sets, category);
        // A top set that came after sets in another range starts the list itself.
        const list = groups[at] === range ? sets.filter((_, i) => groups[i] === range) : sets.slice(at).filter((s) => rangeOf(s, category) === range);
        const total = work(list, category);
        if (total > most) [day, most] = [list, total];
      }
    }
    days[range] = day;
  }
  const seen: Partial<Record<RepRange, number>> = {};
  return ranges.map((range) => {
    if (!range) return undefined;
    const i = seen[range] ?? 0;
    seen[range] = i + 1;
    return days[range]?.[i];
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
  /** gym -> exerciseId -> records set there */
  gymRecords: Map<string, Map<string, Records>>;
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

/** Add a workout's sets of one exercise to its records. Returns the records broken. */
function addRecords(r: Records, w: Workout, exId: string, sets: SetEntry[], cat: Category): PR[] {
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
  return [...hit.values()];
}

/**
 * One chronological pass over completed workouts. PRs of an exercise that keeps separate
 * numbers per gym are judged against earlier workouts at the same gym.
 */
export function derive(workouts: Workout[], exercises: Map<string, Exercise>, scope: GymScope = 'machines'): Derived {
  const done = workouts.filter((w) => !w.deleted && w.endedAt != null).sort((a, b) => a.startedAt - b.startedAt);
  const records = new Map<string, Records>();
  const gymRecords = new Map<string, Map<string, Records>>();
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
      // After Clear Records, older workouts stay in history but don't count.
      if (exercise?.recordsFrom != null && w.startedAt < exercise.recordsFrom) continue;
      const r = records.get(exId) ?? { byReps: {} };
      records.set(exId, r);
      let hits = addRecords(r, w, exId, sets, cat);
      if (w.gym) {
        const there = gymRecords.get(w.gym) ?? new Map<string, Records>();
        gymRecords.set(w.gym, there);
        const gr = there.get(exId) ?? { byReps: {} };
        there.set(exId, gr);
        const here = addRecords(gr, w, exId, sets, cat);
        if (gymFor(cat, w.gym, scope)) hits = here;
      }
      broken.push(...hits);
    }
    prCount.set(w.id, broken.length);
    if (broken.length) prs.set(w.id, broken);
  }
  for (const [exId, list] of history) {
    list.reverse();
    best.set(exId, bestByRange(list, exercises.get(exId)));
  }
  return { records, gymRecords, best, prCount, history, prs, ordinal };
}

/** How many entries of the same exercise come before this one in the list. */
function occurrence(entries: EntryExercise[], entry: EntryExercise): number {
  return entries.slice(0, entries.indexOf(entry)).filter((e) => e.exerciseId === entry.exerciseId).length;
}

/**
 * Completed sets of an exercise in the most recent completed workout containing it, excluding
 * `excludeWorkoutId`. `nth` picks the entry when a workout has the exercise more than once.
 * With a gym, only workouts there count.
 */
export function previousSets(history: Derived['history'], exerciseId: string, excludeWorkoutId?: string, nth = 0, gym?: string): SetEntry[] | undefined {
  const last = history.get(exerciseId)?.find((h) => h.workout.id !== excludeWorkoutId && (!gym || h.workout.gym === gym))?.workout;
  return last?.exercises.filter((e) => e.exerciseId === exerciseId)[nth]?.sets.filter((s) => s.done !== false);
}

/**
 * The numbers shown greyed out in a workout, by row: last time's set, or the template's
 * where last time had fewer sets. Ticking a set takes them for any field left empty.
 *
 * With a gym, last time means last time there. The template's weight is then left out if the
 * exercise was also done elsewhere, as it may belong to the other gym's machine.
 */
export function suggestedSets(history: Derived['history'], w: Pick<Workout, 'id' | 'exercises'>, entry: EntryExercise, template?: Template, gym?: string): SetEntry[] {
  const nth = occurrence(w.exercises, entry);
  const prev = previousSets(history, entry.exerciseId, w.id, nth, gym) ?? [];
  const planned = template?.exercises.filter((e) => e.exerciseId === entry.exerciseId)[nth]?.sets ?? [];
  const elsewhere = gym && history.get(entry.exerciseId)?.some((h) => h.workout.gym !== gym);
  return [...prev, ...planned.slice(prev.length).map((s) => (elsewhere ? { ...s, weight: null } : s))];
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
