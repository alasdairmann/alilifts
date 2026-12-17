import { describe, expect, it } from 'vitest';
import { newSet, type Exercise, type Workout } from '../src/shared/model';
import { derive } from '../src/shared/stats';

const ex = (recordsFrom?: number): Exercise => ({ id: 'squat', updatedAt: 1, name: 'Split Squat', bodyParts: ['Quads'], category: 'bodyweight', isCustom: true, restSeconds: 90, warmupRestSeconds: 60, recordsFrom });
const wo = (id: string, at: number, reps: number): Workout =>
  ({ id, updatedAt: at, name: id, startedAt: at, endedAt: at + 1, exercises: [{ id: id + 'e', exerciseId: 'squat', restSeconds: 90, sets: [{ ...newSet({ weight: 0, reps }), done: true }] }] }) as Workout;

describe('clear records', () => {
  const ws = [wo('a', 100, 180), wo('b', 200, 12), wo('c', 300, 14)];
  it('counts everything by default', () => {
    const d = derive(ws, new Map([['squat', ex()]]));
    expect(d.records.get('squat')?.mostReps).toMatchObject({ reps: 180, workoutId: 'a' });
  });
  it('rebuilds from workouts after the reset, keeping history', () => {
    const d = derive(ws, new Map([['squat', ex(150)]]));
    expect(d.records.get('squat')?.mostReps).toMatchObject({ reps: 14, workoutId: 'c' });
    expect(d.history.get('squat')?.length).toBe(3);
    // First workout after the reset sets the baseline, the next one beats it.
    expect(d.prs.get('b')).toBeUndefined();
    expect(d.prs.get('c')?.[0]).toMatchObject({ kind: 'reps', value: 14 });
  });
  it('shows nothing until the next workout', () => {
    expect(derive(ws, new Map([['squat', ex(1000)]])).records.get('squat')).toBeUndefined();
  });
});
