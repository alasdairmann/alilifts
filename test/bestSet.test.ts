import { describe, expect, it } from 'vitest';
import { newSet, type Category, type Exercise, type SetEntry, type Workout } from '../src/shared/model';
import { bestByRow, bestOptions, derive, fillFromPrev, pickBest, repRange, rowRanges, suggestedSets } from '../src/shared/stats';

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
    expect(rowRanges([newSet()], undefined, 'duration')).toEqual(['any']);
    expect(b.any?.seconds).toBe(90);
  });
  it('picks the range per row from last time, and follows on for added rows', () => {
    const rows = [newSet(), newSet(), newSet(), newSet({ type: 'warmup' })];
    expect(rowRanges(rows, [set(170, 5), set(130, 10)], 'machine')).toEqual(['low', 'mid', 'mid', undefined]);
  });
  it('keeps a tired later set in the range of set 1', () => {
    const rows = [newSet(), newSet()];
    expect(rowRanges(rows, [set(32.5, 9), set(32.5, 5)], 'dumbbell')).toEqual(['mid', 'mid']);
    expect(rowRanges(rows, [set(32.5, 9), set(30, 6)], 'dumbbell')).toEqual(['mid', 'mid']);
    expect(rowRanges(rows, [set(32.5, 9), set(38, 5)], 'dumbbell')).toEqual(['mid', 'low']);
  });
});

describe('picking another best', () => {
  // Gym A reads about 200 kg, gym B about 100 kg on the same machine.
  const ws = [workout(1, [set(103, 5)]), workout(2, [set(200, 6), set(200, 12)]), workout(3, [set(198, 6)]), workout(4, [set(100, 5)])];
  const hist = (extra: Workout[] = [], e = ex()) => derive([...ws, ...extra], new Map([['x', e]]));
  const options = (extra: Workout[] = [], e = ex(), range: 'low' | 'mid' = 'low') => bestOptions(hist(extra, e).history.get('x')!, e, range);
  const pick = (e: Exercise, range: 'low' | 'mid', weight: number, since: number, extra: Workout[] = []) =>
    pickBest(hist(extra, e).history.get('x')!, e, range, options(extra, e, range).find((o) => o.set.weight === weight)!, since);

  it('offers the all-time best, then one set per distinct weight', () => {
    expect(options().map((o) => [...nums(o.set)!, o.allTime, o.current])).toEqual([[200, 6, true, true], [103, 5, false, false]]);
  });
  it('replaces the best, then builds on it from that workout', () => {
    const e = pick(ex(), 'low', 103, 5);
    expect(nums(hist([], e).best.get('x')!.low)).toEqual([103, 5]);
    expect(nums(hist([workout(5, [set(105, 6)])], e).best.get('x')!.low)).toEqual([105, 6]);
    expect(options([], e).find((o) => o.current)?.set.weight).toBe(103);
  });
  it('leaves out the other machine in other ranges, but not new sets', () => {
    const e = pick(ex(), 'low', 103, 5);
    expect(hist([], e).best.get('x')!.mid).toBeUndefined();
    expect(nums(hist([workout(5, [set(90, 10)])], e).best.get('x')!.mid)).toEqual([90, 10]);
  });
  it('going back to the all-time best removes picks from the other machine', () => {
    const e = pick(ex(), 'low', 103, 5);
    expect(e.bestPicks?.low?.since).toBe(5);
    expect(pick(e, 'low', 200, 6).bestPicks).toBeUndefined();
    expect(pick(e, 'mid', 200, 6).bestPicks).toBeUndefined();
  });
  it('is forgotten when records are cleared', () => {
    const e = { ...pick(ex(), 'low', 103, 5), recordsFrom: 6 };
    expect(hist([workout(7, [set(80, 5)])], e).best.get('x')!.low?.weight).toBe(80);
  });
});

describe('best day, set by set', () => {
  const rows = (ws: Workout[], ranges: ('low' | 'mid' | 'high' | undefined)[], e = ex('barbell')) => {
    const d = derive(ws, new Map([['x', e]]));
    return bestByRow(d.history.get('x')!, e, d.best.get('x')!, ranges).map(nums);
  };
  it('follows the order of the sets that day, with nothing beyond them', () => {
    const ws = [workout(1, [set(85, 10), set(85, 8), set(85, 5)]), workout(2, [set(80, 10), set(80, 9)])];
    expect(rows(ws, ['mid', 'mid'])).toEqual([[85, 10], [85, 8]]);
    expect(rows(ws, ['mid', 'mid', 'mid', 'mid'])).toEqual([[85, 10], [85, 8], [85, 5], undefined]);
  });
  it('takes the day with the most work when the top set is the same', () => {
    const ws = [workout(1, [set(80, 10), set(80, 9), set(80, 7)]), workout(2, [set(80, 10), set(80, 8)])];
    expect(rows(ws, ['mid', 'mid', 'mid'])).toEqual([[80, 10], [80, 9], [80, 7]]);
  });
  it('keeps heavy and lighter rows on their own best days, and skips warm-ups', () => {
    const ws = [workout(1, [set(40, 10, { type: 'warmup' }), set(120, 5), set(120, 4)]), workout(2, [set(100, 5), set(90, 10), set(90, 9)])];
    expect(rows(ws, [undefined, 'low', 'mid', 'mid'])).toEqual([undefined, [120, 5], [90, 10], [90, 9]]);
  });
  it('starts at the top set when it was a tired one', () => {
    expect(rows([workout(1, [set(80, 10), set(80, 5)])], ['low', 'low'])).toEqual([[80, 5], undefined]);
  });
  it('follows a picked best to its day', () => {
    const ws = [workout(1, [set(200, 6), set(200, 5)]), workout(2, [set(100, 5), set(100, 4)])];
    const e = ex('barbell');
    const list = derive(ws, new Map([['x', e]])).history.get('x')!;
    const picked = pickBest(list, e, 'low', bestOptions(list, e, 'low').find((o) => o.set.weight === 100)!, 3);
    expect(rows(ws, ['low', 'low'], picked)).toEqual([[100, 5], [100, 4]]);
    expect(rows(ws.slice(0, 1), ['low', 'low'], picked)).toEqual([[100, 5], undefined]);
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
