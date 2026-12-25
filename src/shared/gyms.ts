import type { Category, Exercise, Workout } from './model';

/** Which exercises keep separate numbers per gym. */
export type GymScope = 'machines' | 'all';

/** Cable stacks count as machines: their pulleys differ between gyms just as much. */
const MACHINES: Category[] = ['machine', 'cable'];

/** The gym whose workouts count for this exercise, or undefined when every workout counts. */
export function gymFor(category: Category | undefined, gym: string | undefined, scope: GymScope): string | undefined {
  if (!gym) return undefined;
  return scope === 'all' || MACHINES.includes(category ?? 'machine') ? gym : undefined;
}

/** Only the entries from workouts at `gym`, or all of them without one. */
export function atGym<T extends { workout: Workout }>(history: T[], gym: string | undefined): T[] {
  return gym ? history.filter((h) => h.workout.gym === gym) : history;
}

/** Gyms used in workouts and `known` ones not used yet, by name so that tags never move under a finger. */
export function listGyms(workouts: Iterable<Workout>, known: string[] = []): string[] {
  const names = new Set(known);
  for (const w of workouts) if (!w.deleted && w.gym) names.add(w.gym);
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** The gym of the latest workout, which the next one starts with. */
export function lastGym(workouts: Iterable<Workout>): string | undefined {
  let last: Workout | undefined;
  for (const w of workouts) if (!w.deleted && (!last || w.startedAt > last.startedAt)) last = w;
  return last?.gym;
}

/**
 * Alasdair's gyms from before workouts had tags, by local date. The machine weights change
 * at each boundary: 24 July 2026 is the first workout on the Dubai machines, 8 December the
 * last, and 15 December the first in Jakarta. Anything older stays without a gym.
 */
const PAST_GYMS = [
  { gym: 'Dubai', from: new Date(2026, 6, 24), to: new Date(2026, 11, 12) },
  { gym: 'Jakarta', from: new Date(2026, 11, 12), to: new Date(2027, 0, 5) },
];

/** Workouts to save with their gym filled in. None once any workout has a gym. */
export function tagPastGyms(workouts: Iterable<Workout>): Workout[] {
  const list = [...workouts].filter((w) => !w.deleted);
  if (list.some((w) => w.gym)) return [];
  return list.flatMap((w) => {
    const past = PAST_GYMS.find((p) => w.startedAt >= p.from.getTime() && w.startedAt < p.to.getTime());
    return past ? [{ ...w, gym: past.gym }] : [];
  });
}

/** The existing spelling of a typed gym name, so "dubai" doesn't start a second "Dubai". */
export function matchGym(typed: string, gyms: string[]): string {
  const name = typed.trim().replace(/\s+/g, ' ');
  return gyms.find((g) => g.toLowerCase() === name.toLowerCase()) ?? name;
}

/** Finished workouts without a gym, oldest first. */
export function untagged(workouts: Iterable<Workout>): Workout[] {
  return [...workouts].filter((w) => !w.deleted && w.endedAt != null && !w.gym).sort((a, b) => a.startedAt - b.startedAt);
}

/** Records to save when a gym is renamed, or removed when `to` is undefined. */
export function moveGym(workouts: Iterable<Workout>, exercises: Iterable<Exercise>, from: string, to: string | undefined) {
  return {
    workouts: [...workouts].filter((w) => !w.deleted && w.gym === from).map((w) => ({ ...w, gym: to })),
    exercises: [...exercises]
      .filter((e) => !e.deleted && e.gymPicks?.[from])
      .map((e) => {
        const { [from]: picks, ...rest } = e.gymPicks!;
        const gymPicks = to ? { ...rest, [to]: picks } : rest;
        return { ...e, gymPicks: Object.keys(gymPicks).length ? gymPicks : undefined };
      }),
  };
}
