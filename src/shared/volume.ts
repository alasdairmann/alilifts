import { BODY_PART_GROUPS, BODY_PARTS, regionOf, type EntryExercise, type Exercise } from './model';

// Fixed order, so charts for different workouts line up: Chest, Shoulders, Back, Arms, Core, Legs, Neck, Cardio.
const ORDER = [...BODY_PART_GROUPS.filter((g) => g.region !== 'Other').map((g) => g.region as string), ...BODY_PARTS.filter((p) => regionOf(p) === p)];

export interface RegionSets {
  region: string;
  direct: number; // sets where this region holds the primary muscle
  indirect: number; // half a set for each set where it is only a secondary muscle
}

/**
 * Working sets per broad body region. A set counts fully for its primary muscle's region
 * and half for each other region it trains, a common way to count weekly volume.
 * Warm-ups never count; with `onlyDone`, unticked sets do not either.
 */
export function setsByRegion(entries: EntryExercise[], exercises: Map<string, Exercise>, onlyDone = false): RegionSets[] {
  const out = new Map<string, RegionSets>();
  const get = (region: string) => out.get(region) ?? out.set(region, { region, direct: 0, indirect: 0 }).get(region)!;
  for (const e of entries) {
    const parts = exercises.get(e.exerciseId)?.bodyParts ?? [];
    if (!parts.length) continue;
    const n = e.sets.filter((s) => s.type !== 'warmup' && (!onlyDone || s.done)).length;
    if (!n) continue;
    const primary = regionOf(parts[0]);
    get(primary).direct += n;
    const others = new Set(parts.slice(1).map(regionOf));
    others.delete(primary);
    for (const r of others) get(r).indirect += n / 2;
  }
  return [...out.values()].sort((a, b) => ORDER.indexOf(a.region) - ORDER.indexOf(b.region));
}
