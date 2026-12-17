import { describe, expect, it } from 'vitest';
import type { EntryExercise } from '../src/shared/model';
import { mergeInto, normalizeSupersets, supersetInfo } from '../src/shared/superset';

const e = (id: string, g?: string): EntryExercise => ({ id, exerciseId: id, restSeconds: 90, sets: [], supersetGroup: g });
const ids = (l: EntryExercise[]) => l.map((x) => x.id + (x.supersetGroup ? '*' : '')).join(' ');

describe('supersets', () => {
  it('merging moves the exercise under the target and groups them', () => {
    const out = mergeInto([e('a'), e('b'), e('c')], 'c', 'a');
    expect(ids(out)).toBe('a* c* b');
    expect(out[0].supersetGroup).toBe(out[1].supersetGroup);
  });
  it('joins an existing group at its end', () => {
    const out = mergeInto([e('a', 'g'), e('b', 'g'), e('c'), e('d')], 'd', 'a');
    expect(ids(out)).toBe('a* b* d* c');
  });
  it('drops a group member that was moved away, and lone members', () => {
    expect(ids(normalizeSupersets([e('a', 'g'), e('c'), e('b', 'g')]))).toBe('a c b');
    expect(ids(normalizeSupersets([e('a', 'g'), e('b', 'g'), e('c')]))).toBe('a* b* c');
  });
  it('labels groups A, B in order', () => {
    const info = supersetInfo([e('a', 'x'), e('b', 'x'), e('c'), e('d', 'y'), e('f', 'y')]);
    expect(info.get('a')?.label).toBe('A');
    expect(info.get('d')?.label).toBe('B');
    expect(info.get('b')).toMatchObject({ index: 1, count: 2 });
  });
});
