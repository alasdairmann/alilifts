import { describe, expect, it } from 'vitest';
import { newSet, type Category, type Exercise, type SetEntry, type Workout } from '../src/shared/model';
import { bestForRows, derive, fillFromPrev, repRange, suggestedSets } from '../src/shared/stats';

const ex = (category: Category = 'machine', extra: Partial<Exercise> = {}): Exercise => ({
  id: 'x', updatedAt: 1, name: 'X', bodyParts: [], category, isCustom: false, restSeconds: 120, warmupRestSeconds: 60, ...extra,
});
const set = (weight: number, reps: number, extra: Partial<SetEntry> = {}) => newSet({ weight, reps, done: true, ...extra });
const workout = (at: number, ...entries: SetEntry[][]): Workout => ({
  id: `w${at}`, updatedAt: at, name: 'W', startedAt: at, endedAt: at + 1,
  exercises: entries.map((sets, i) => ({ id: `${at}-${i}`, exerciseId: 'x', restSeconds: 120, sets })),
});
const best = (ws: Workout[], e = ex()) => derive(ws, new Map([['x', e]])).best.get('x')!;
const nums = (s?: SetEntry) => s && [s.weight, s.reps];

describe('best set by rep range', () => {
  it('splits at 6/7 and 14/15 reps', () => {
    expect([1, 5, 6, 7, 8, 12, 14, 15, 30].map(repRange)).toEqual(['low', 'low', 'low', 'mid', 'mid', 'mid', 'mid', 'high', 'high']);
  });
  it('keeps one best per range, by estimated strength', () => {
    const b = best([workout(1, [set(180, 5), set(142, 7), set(60, 20)]), workout(2, [set(170, 5), set(138, 11), set(50, 40)])]);
    expect(nums(b.low)).toEqual([180, 5]);
    expect(nums(b.mid)).toEqual([138, 11]);
    expect(nums(b.high)).toEqual([50, 40]);
  });
  it('ignores warm-ups, unticked sets, the workout in progress and cleared records', () => {
    const live = { ...workout(9, [set(999, 5)]), endedAt: null };
    const b = best([workout(1, [set(300, 5)]), workout(5, [set(100, 5), set(200, 5, { type: 'warmup' }), set(200, 5, { done: false })]), live], ex('machine', { recordsFrom: 3 }));
    expect(nums(b.low)).toEqual([100, 5]);
  });
  it('compares bodyweight by added weight, then reps', () => {
    expect(nums(best([workout(1, [set(0, 8), set(0, 12), set(-20, 14)])], ex('bodyweight')).mid)).toEqual([0, 12]);
    expect(nums(best([workout(1, [set(-20, 8), set(-10, 8)])], ex('bodyweight')).mid)).toEqual([-10, 8]);
  });
  it('uses one overall best for timed exercises', () => {
    const b = best([workout(1, [newSet({ seconds: 60, done: true }), newSet({ seconds: 90, done: true })])], ex('duration'));
    expect(bestForRows(b, [newSet()], undefined, 'duration')[0]?.seconds).toBe(90);
  });
  it('picks the range per row from last time, and follows on for added rows', () => {
    const ws = [workout(1, [set(180, 5), set(140, 10)]), workout(2, [set(170, 5), set(130, 10)])];
    const rows = [newSet(), newSet(), newSet(), newSet({ type: 'warmup' })];
    expect(bestForRows(best(ws), rows, ws[1].exercises[0].sets, 'machine').map(nums)).toEqual([[180, 5], [140, 10], [140, 10], undefined]);
  });
});

describe('greyed out numbers', () => {
  const live = (n = 1): Workout => ({ ...workout(9, ...Array.from({ length: n }, () => [newSet(), newSet()])), endedAt: null });
  const template = { id: 't', updatedAt: 1, name: 'T', sortOrder: 0, exercises: workout(0, [set(1, 1), set(50, 12)]).exercises };
  it('show last time, then the template for sets not done last time', () => {
    const d = derive([workout(1, [set(90, 5)]), workout(2, [set(100, 5)])], new Map([['x', ex()]]));
    const w = live();
    expect(suggestedSets(d.history, w, w.exercises[0], template).map(nums)).toEqual([[100, 5], [50, 12]]);
  });
  it('match a repeated exercise to the same occurrence', () => {
    const d = derive([workout(1, [set(100, 5)], [set(60, 15)])], new Map([['x', ex()]]));
    const w = live(2);
    expect(suggestedSets(d.history, w, w.exercises[1]).map(nums)).toEqual([[60, 15]]);
  });
  it('fill only empty fields', () => {
    expect(nums(fillFromPrev(newSet({ weight: 105 }), set(100, 5)))).toEqual([105, 5]);
  });
});
