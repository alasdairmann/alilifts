import { describe, expect, it } from 'vitest';
import { applyValues, compareToTemplate, rebuildTemplate, workoutFromTemplate } from '../src/shared/finish';
import { newSet, type Template } from '../src/shared/model';
import { fillFromPrev, suggestedSets } from '../src/shared/stats';

const tpl = (): Template => ({
  id: 't1',
  updatedAt: 1,
  name: 'Full Body A',
  sortOrder: 0,
  exercises: [
    { id: 'a', exerciseId: 'press', restSeconds: 120, sets: [newSet({ weight: 100, reps: 5 }), newSet({ weight: 100, reps: 5 })] },
    { id: 'b', exerciseId: 'curl', restSeconds: 120, sets: [newSet({ weight: 20, reps: 10 })] },
  ],
});

/** Started from the template and ticked with the template's own numbers. */
const performed = (t: Template) => {
  const w = workoutFromTemplate(t);
  w.exercises.forEach((e) => {
    const suggested = suggestedSets(new Map(), w, e, t);
    e.sets = e.sets.map((s, i) => fillFromPrev(s, suggested[i]));
  });
  return w;
};

describe('finish prompt', () => {
  it('starts with empty numbers, so they show greyed out', () => {
    expect(workoutFromTemplate(tpl()).exercises[0].sets.map((s) => [s.weight, s.reps])).toEqual([[null, null], [null, null]]);
  });
  it('no change means no prompt', () => {
    const t = tpl();
    expect(compareToTemplate(performed(t), t)).toBe('none');
  });
  it('detects value changes and writes them back to matching sets', () => {
    const t = tpl();
    const w = performed(t);
    w.exercises[0].sets[1].weight = 105;
    w.exercises[0].sets[1].done = true;
    w.exercises[0].sets[0].done = true;
    expect(compareToTemplate(w, t)).toBe('values');
    const u = applyValues(t, w);
    expect(u.exercises[0].sets.map((s) => s.weight)).toEqual([100, 105]);
    expect(u.exercises[0].sets[0].id).toBe(t.exercises[0].sets[0].id);
  });
  it('detects structure changes, and both', () => {
    const t = tpl();
    const w = performed(t);
    w.exercises.reverse();
    expect(compareToTemplate(w, t)).toBe('structure');
    w.exercises[0].sets[0].reps = 12;
    expect(compareToTemplate(w, t)).toBe('both');
    const r = rebuildTemplate(t, w);
    expect(r.id).toBe('t1');
    expect(r.exercises.map((e) => e.exerciseId)).toEqual(['curl', 'press']);
  });
  it('an empty workout offers a new template', () => {
    expect(compareToTemplate(workoutFromTemplate(tpl()), undefined)).toBe('new');
  });
});
