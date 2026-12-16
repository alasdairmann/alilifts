import { describe, expect, it } from 'vitest';
import type { EntryExercise, Exercise } from '../src/shared/model';
import { setsByRegion } from '../src/shared/volume';

const ex = (id: string, bodyParts: Exercise['bodyParts']): Exercise => ({ id, updatedAt: 0, name: id, bodyParts, category: 'machine', isCustom: false, restSeconds: 90, warmupRestSeconds: 60 });
const entry = (exerciseId: string, n: number, warm = 0): EntryExercise => ({
  id: exerciseId,
  exerciseId,
  restSeconds: 90,
  sets: [...Array(warm).fill('warmup'), ...Array(n).fill('normal')].map((type, i) => ({ id: String(i), type, weight: 10, reps: 5, restSeconds: 90 })),
});

describe('setsByRegion', () => {
  it('counts primary fully, other regions at half, and skips warm-ups', () => {
    const exercises = new Map([
      ['press', ex('press', ['Chest', 'Front Delts', 'Triceps'])],
      ['row', ex('row', ['Lats', 'Upper Back', 'Biceps'])],
    ]);
    const r = setsByRegion([entry('press', 3, 1), entry('row', 2)], exercises);
    const by = Object.fromEntries(r.map((x) => [x.region, x]));
    expect(by.Chest).toEqual({ region: 'Chest', direct: 3, indirect: 0 });
    expect(by.Shoulders.indirect).toBe(1.5);
    expect(by.Arms.indirect).toBe(1.5 + 1);
    expect(by.Back).toEqual({ region: 'Back', direct: 2, indirect: 0 }); // Upper Back is the same region as Lats
  });
});
