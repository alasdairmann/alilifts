import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/shared/catalog';
import { GUIDES, guideFor, moveMuscles } from '../src/shared/guides';
import { readClip } from '../src/ui/player/asset';

describe('exercise guides', () => {
  it('covers every exercise from the Strong history', () => {
    const missing = Object.keys(CATALOG).filter((n) => !guideFor(n));
    expect(missing).toEqual([]);
  });
  it('has a lead and three tips for each', () => {
    for (const g of Object.values(GUIDES)) {
      expect(g.lead.length).toBeGreaterThan(10);
      expect(g.tips).toHaveLength(3);
    }
  });
  it('ignores case and spaces in the name', () => {
    expect(guideFor(' atg split squat ')?.move).toBe('ali-atg-split-squat');
    expect(guideFor('My Custom Move')).toBeUndefined();
  });
});

describe('3D moves', () => {
  const moves = [...new Set(Object.values(GUIDES).map((g) => g.move))];
  it.each(moves)('%s has its clip, body and equipment', (move) => {
    const file = readFileSync(`public/moves/clips/${move}-male.bin`);
    const clip = readClip(new Uint8Array(file).buffer);
    const h = clip.header;
    const needs = [`rigs/${h.rig}`, ...[h.prop, h.stationary, ...(h.pieces ?? []).map((p) => p[0]), ...(h.rigid ?? [])].filter(Boolean).map((n) => `equipment/${n}`)];
    expect(needs.flatMap((n) => [`${n}.bin`, `${n}.json`]).filter((f) => !existsSync(`public/moves/${f}`))).toEqual([]);
    for (const name of Object.keys(h.layout)) expect(() => clip.array(name, Uint8Array)).not.toThrow();
    // one colour group per muscle, after the group for the rest of the body
    expect(moveMuscles(move)).toHaveLength(h.counts.length - 1);
  });
});
