import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/shared/catalog';
import { GUIDES, guideFor } from '../src/shared/guides';
import { PATTERNS } from '../src/ui/figure/patterns';

describe('exercise guides', () => {
  it('covers every exercise from the Strong history', () => {
    const missing = Object.keys(CATALOG).filter((n) => !guideFor(n));
    expect(missing).toEqual([]);
  });
  it('has a diagram, a lead and three tips for each', () => {
    for (const g of Object.values(GUIDES)) {
      expect(PATTERNS[g.pattern], g.name).toBeTruthy();
      expect(g.lead.length).toBeGreaterThan(10);
      expect(g.tips).toHaveLength(3);
    }
  });
  it('ignores case and spaces in the name', () => {
    expect(guideFor(' atg split squat ')?.pattern).toBe('atg-split-squat');
    expect(guideFor('My Custom Move')).toBeUndefined();
  });
});

describe('guide animations', () => {
  it('has a rendered animation for every guide', async () => {
    const { existsSync } = await import('node:fs');
    const missing = Object.values(GUIDES).filter((g) => !existsSync(`public/guides/${g.pattern}.webp`)).map((g) => g.pattern);
    expect(missing).toEqual([]);
  });
});
