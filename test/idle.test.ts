import { describe, expect, it } from 'vitest';
import { idleEnd } from '../src/shared/finish';
import { newSet, type Workout } from '../src/shared/model';

const M = 60_000;
const w = (...doneMin: number[]): Workout =>
  ({ id: 'w', updatedAt: 0, name: 'W', startedAt: 0, exercises: [{ id: 'e', exerciseId: 'x', restSeconds: 90, sets: doneMin.map((m) => ({ ...newSet({ weight: 50, reps: 5 }), done: true, doneAt: m * M })) }] }) as Workout;

describe('idle end', () => {
  it('no gap: no trim', () => expect(idleEnd(w(5, 10, 50, 58), 60 * M)).toBeNull());
  it('left without finishing: ends 5 min after the last set', () => expect(idleEnd(w(5, 30, 55), 240 * M)).toMatchObject({ lastActive: 55 * M, endAt: 60 * M, resumedAt: 240 * M }));
  it('came back, ticked the last sets, then finished', () => expect(idleEnd(w(5, 30, 55, 238, 239), 240 * M)?.endAt).toBe(60 * M));
  it('a long break mid-workout followed by real training is kept', () => expect(idleEnd(w(5, 10, 60, 70, 80, 95), 100 * M)).toBeNull());
  it('nothing ticked at all for hours', () => expect(idleEnd(w(), 180 * M)).toMatchObject({ endAt: 5 * M }));
});
