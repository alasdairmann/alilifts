import { describe, expect, it } from 'vitest';
import { gymFor, lastGym, listGyms, tagPastGyms, matchGym, moveGym, untagged } from '../src/shared/gyms';
import { newSet, type Category, type Exercise, type SetEntry, type Workout } from '../src/shared/model';
import { bestByRange, bestOptions, derive, pickBest, previousSets, suggestedSets } from '../src/shared/stats';

const ex = (category: Category = 'machine', extra: Partial<Exercise> = {}): Exercise => ({
  id: 'x', updatedAt: 1, name: 'X', bodyParts: [], category, isCustom: false, restSeconds: 120, warmupRestSeconds: 60, ...extra,
});
const set = (weight: number | null, reps: number) => newSet({ weight, reps, done: true });
const workout = (at: number, gym: string | undefined, ...sets: SetEntry[]): Workout => ({
  id: `w${at}`, updatedAt: at, name: 'W', startedAt: at, endedAt: at + 1, gym, exercises: [{ id: `e${at}`, exerciseId: 'x', restSeconds: 120, sets }],
});
const nums = (s?: SetEntry) => s && [s.weight, s.reps];
const run = (ws: Workout[], e = ex(), scope: 'machines' | 'all' = 'machines') => derive(ws, new Map([['x', e]]), scope);

describe('gym history', () => {
  const ws = [workout(1, 'Dubai', set(60, 8)), workout(2, 'Dubai', set(62, 8)), workout(3, 'Bali', set(77, 8))];

  it('splits machines and cables only, unless set to everything', () => {
    expect(gymFor('machine', 'Bali', 'machines')).toBe('Bali');
    expect(gymFor('cable', 'Bali', 'machines')).toBe('Bali');
    expect(gymFor('barbell', 'Bali', 'machines')).toBeUndefined();
    expect(gymFor('barbell', 'Bali', 'all')).toBe('Bali');
    expect(gymFor('machine', undefined, 'all')).toBeUndefined();
  });
  it('gives the old weight back at the old gym', () => {
    const { history } = run(ws);
    expect(previousSets(history, 'x', undefined, 0, 'Dubai')?.map(nums)).toEqual([[62, 8]]);
    expect(previousSets(history, 'x')?.map(nums)).toEqual([[77, 8]]);
    expect(nums(bestByRange(history.get('x')!, ex(), 'Dubai').mid)).toEqual([62, 8]);
    expect(nums(bestByRange(history.get('x')!, ex(), 'Bali').mid)).toEqual([77, 8]);
    expect(bestByRange(history.get('x')!, ex(), 'Paris').mid).toBeUndefined();
  });
  it("leaves out the template's weight at a new gym, but keeps the reps", () => {
    const { history } = run(ws);
    const live = { ...workout(9, 'Paris', newSet()), endedAt: null };
    const template = { id: 't', updatedAt: 1, name: 'T', sortOrder: 0, exercises: workout(0, undefined, set(62, 8)).exercises };
    expect(suggestedSets(history, live, live.exercises[0], template, 'Paris').map(nums)).toEqual([[null, 8]]);
    expect(suggestedSets(new Map(), live, live.exercises[0], template, 'Paris').map(nums)).toEqual([[62, 8]]);
  });
  it('judges machine PRs against the same gym, and free weights against all', () => {
    expect(run(ws).prCount.get('w3')).toBe(0);
    expect(run(ws, ex('barbell')).prCount.get('w3')).toBeGreaterThan(0);
    expect(run(ws, ex('barbell'), 'all').prCount.get('w3')).toBe(0);
    // A heavier gym in between doesn't hide a real PR back home.
    expect(run([...ws, workout(4, 'Dubai', set(65, 8))]).prCount.get('w4')).toBeGreaterThan(0);
  });
  it('keeps records per gym next to the overall ones', () => {
    const d = run(ws);
    expect(d.records.get('x')?.heaviest?.weight).toBe(77);
    expect(d.gymRecords.get('Dubai')?.get('x')?.heaviest?.weight).toBe(62);
  });
  it('keeps a picked best to its gym', () => {
    const list = run([...ws, workout(4, 'Dubai', set(50, 8))]).history.get('x')!;
    const pick = bestOptions(list, ex(), 'mid', 'Dubai').find((o) => o.set.weight === 50)!;
    const e = pickBest(list, ex(), 'mid', pick, 5, 'Dubai');
    expect(nums(bestByRange(list, e, 'Dubai').mid)).toEqual([50, 8]);
    expect(nums(bestByRange(list, e, 'Bali').mid)).toEqual([77, 8]);
    expect(nums(bestByRange(list, e).mid)).toEqual([77, 8]);
    const moved = moveGym(ws, [e], 'Dubai', 'JLT');
    expect(moved.workouts.map((w) => [w.id, w.gym])).toEqual([['w1', 'JLT'], ['w2', 'JLT']]);
    expect(Object.keys(moved.exercises[0].gymPicks!)).toEqual(['JLT']);
    expect(moveGym(ws, [e], 'Dubai', undefined).exercises[0].gymPicks).toBeUndefined();
  });
});

describe('gym list', () => {
  const ws = [workout(1, 'Dubai'), workout(3, 'Bali'), workout(4, undefined), { ...workout(5, 'Gone'), deleted: true }, { ...workout(6, undefined), endedAt: null }];
  it('lists each gym once by name, with unused ones', () => {
    expect(listGyms(ws, ['Paris', 'Dubai'])).toEqual(['Bali', 'Dubai', 'Paris']);
  });
  it('reuses the existing spelling', () => {
    expect(matchGym('  dubai ', ['Dubai'])).toBe('Dubai');
    expect(matchGym(' Gold  Gym ', ['Dubai'])).toBe('Gold Gym');
    expect(matchGym('  ', ['Dubai'])).toBe('');
  });
  it('starts at the gym of the latest workout, deleted ones aside', () => {
    expect(lastGym(ws.slice(0, 2))).toBe('Bali');
    expect(lastGym([...ws.slice(0, 2), ws[3]])).toBe('Bali');
    expect(lastGym([])).toBeUndefined();
  });
  it('fills in past gyms by date, once', () => {
    const at = (m: number, d: number) => workout(new Date(2026, m, d, 20).getTime(), undefined);
    const past = [at(6, 19), at(6, 24), at(11, 8), at(11, 15), { ...at(11, 25), endedAt: null }];
    expect(tagPastGyms(past).map((w) => w.gym)).toEqual(['Dubai', 'Dubai', 'Jakarta', 'Jakarta']);
    expect(tagPastGyms([...past, workout(1, 'Paris')])).toEqual([]);
  });
  it('finds finished workouts without a gym', () => {
    expect(untagged(ws).map((w) => w.id)).toEqual(['w4']);
  });
});
