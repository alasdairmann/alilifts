import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importStrongCsv, parseCsv, parseDuration, templatesFromLatest } from '../src/shared/importStrong';

// The real export is personal data and is not committed. Point STRONG_CSV at it to run these.
const FIXTURE = process.env.STRONG_CSV ?? '/mnt/project-files/strong-export/strong_workouts.csv';
const real = existsSync(FIXTURE) ? readFileSync(FIXTURE, 'utf8') : null;

describe('csv basics', () => {
  it('parses quotes and empty fields', () => {
    expect(parseCsv('a,"b,c","d""e",\n1,2,3,4\n')).toEqual([
      ['a', 'b,c', 'd"e', ''],
      ['1', '2', '3', '4'],
    ]);
  });
  it('parses durations', () => {
    expect(parseDuration('1h 17m')).toBe(77);
    expect(parseDuration('58m')).toBe(58);
    expect(parseDuration('2h')).toBe(120);
    expect(parseDuration('')).toBeNull();
  });
  it('attaches rest timer rows to the preceding set and keeps repeated blocks apart', () => {
    const csv = [
      'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
      '2026-01-01 10:00:00,"W",30m,"A",1,10,5.0,0,0.0,"","",',
      '2026-01-01 10:00:00,"W",30m,"A",Rest Timer,0,0,0,60.0,"","",',
      '2026-01-01 10:00:00,"W",30m,"B",1,0,8.0,0,0.0,"","",',
      '2026-01-01 10:00:00,"W",30m,"A",W,5,5.0,0,0.0,"","",',
    ].join('\n');
    const r = importStrongCsv(csv);
    const w = r.workouts[0];
    expect(w.exercises.map((e) => e.sets.length)).toEqual([1, 1, 1]);
    expect(w.exercises[0].sets[0].restSeconds).toBe(60);
    expect(w.exercises[2].sets[0].type).toBe('warmup');
    expect(w.durationMinutes).toBe(30);
  });
});

describe.skipIf(!real)('real Strong export', () => {
  const r = importStrongCsv(real ?? '');
  it('matches the counts measured in the PRD', () => {
    expect(r.stats.rows).toBe(10172);
    expect(r.stats.workouts).toBe(232);
    expect(r.stats.sets).toBe(5917);
    expect(r.stats.restRows).toBe(4255);
    expect(r.stats.exercises).toBe(117);
  });
  it('treats runaway durations as unknown', () => {
    expect(r.workouts.filter((w) => w.durationMinutes == null).length).toBe(76);
  });
  it('finds Dragonfly -> Dragonflag as a likely rename', () => {
    expect(r.likelyDuplicates).toContainEqual(['Dragonfly', 'Dragonflag']);
  });
  it('infers categories for assisted, reps only and cardio', () => {
    const cat = (n: string) => r.exercises.find((e) => e.name === n)?.category;
    expect(cat('Nordic Curl (Assisted)')).toBe('bodyweight');
    expect(cat('Pull Up')).toBe('bodyweight');
    expect(cat('Lat Pulldown (Cable)')).toBe('cable');
    expect(r.exercises.find((e) => e.name === 'Face Pull (Cable)')?.bodyParts).toEqual(['Rear Delts', 'Upper Back', 'Rotator Cuff']);
    expect(cat('Running (Treadmill)')).toBe('cardio');
    expect(cat('Chest Press (Machine)')).toBe('machine');
  });
  it('stores assistance as negative weight', () => {
    const sets = r.workouts.flatMap((w) => w.exercises.filter((e) => e.exerciseId === 'strong:Pull Up (Assisted)').flatMap((e) => e.sets));
    expect(sets.length).toBeGreaterThan(0);
    expect(sets.every((s) => (s.weight ?? 0) <= 0)).toBe(true);
    expect(sets.some((s) => (s.weight ?? 0) < 0)).toBe(true);
  });
  it('rebuilds Full Body A, B and C from the latest workout of each', () => {
    const t = templatesFromLatest(r.workouts, ['Full Body A', 'Full Body B', 'Full Body C']);
    expect(t.map((x) => x.name)).toEqual(['Full Body A', 'Full Body B', 'Full Body C']);
    for (const tpl of t) {
      expect(tpl.exercises.length).toBe(8);
      for (const e of tpl.exercises) {
        expect(e.sets.length).toBe(e.exerciseId === 'strong:Neck Routine' ? 1 : 2);
        for (const s of e.sets) expect(s.restSeconds).toBe(120);
      }
    }
    const a = t[0];
    const press = a.exercises.find((e) => e.exerciseId === 'strong:Seated Leg Press (Machine)');
    expect(press?.sets[0].weight).toBe(103.5);
  });
});

describe('body part keywords', () => {
  it('maps unknown names sensibly', async () => {
    const { bodyPartsFor } = await import('../src/shared/catalog');
    expect(bodyPartsFor('Seated Leg Curl (Cable)')).toEqual(['Hamstrings']);
    expect(bodyPartsFor('Upright Row (Barbell)')).toEqual(['Side Delts']);
    expect(bodyPartsFor('Preacher Curl')).toEqual(['Biceps']);
  });
});

describe('PRs from the real export', () => {
  const real = process.env.STRONG_CSV ?? '/mnt/project-files/strong-export/strong_workouts.csv';
  it.runIf(existsSync(real))('numbers workouts and lists records per exercise', async () => {
    const { derive } = await import('../src/shared/stats');
    const r = importStrongCsv(readFileSync(real, 'utf8'));
    const d = derive(r.workouts, new Map(r.exercises.map((e) => [e.id, e])));
    expect(Math.max(...d.ordinal.values())).toBe(232);
    for (const [id, list] of d.prs) expect(list.length).toBe(d.prCount.get(id));
    const total = [...d.prs.values()].flat();
    expect(total.length).toBeGreaterThan(50);
    expect(new Set(total.map((p) => p.kind))).toEqual(new Set(['weight', '1rm', 'volume', 'reps']));
  });
});
