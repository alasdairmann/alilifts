// AliLifts data model. Kept independent of React and IndexedDB so that it can
// move to a native app later through the backup file.

export type Category = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'band' | 'cardio' | 'duration';

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'machine', label: 'Machine' },
  { id: 'cable', label: 'Cable' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'band', label: 'Resistance Band' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'duration', label: 'Duration' },
];

/** Muscle groups, grouped by region. An exercise lists the main ones it trains, primary first. */
export const BODY_PART_GROUPS = [
  { region: 'Chest', parts: ['Chest'] },
  { region: 'Shoulders', parts: ['Front Delts', 'Side Delts', 'Rear Delts', 'Rotator Cuff'] },
  { region: 'Back', parts: ['Lats', 'Upper Back', 'Traps', 'Lower Back'] },
  { region: 'Arms', parts: ['Biceps', 'Triceps', 'Forearms'] },
  { region: 'Core', parts: ['Abs', 'Obliques'] },
  { region: 'Legs', parts: ['Glutes', 'Quads', 'Hamstrings', 'Adductors', 'Calves', 'Tibialis'] },
  { region: 'Other', parts: ['Neck', 'Cardio'] },
] as const;
export const BODY_PARTS = BODY_PART_GROUPS.flatMap((g) => g.parts);
/** The broad group a muscle belongs to (Chest, Back, Legs ...). Neck and Cardio stand alone. */
export function regionOf(part: BodyPart): string {
  const g = BODY_PART_GROUPS.find((x) => (x.parts as readonly string[]).includes(part));
  return !g || g.region === 'Other' ? part : g.region;
}
export type BodyPart = (typeof BODY_PART_GROUPS)[number]['parts'][number];

/** Older records had one coarse body part and categories that were merged since. */
const LEGACY_PART: Record<string, BodyPart[]> = {
  Core: ['Abs'],
  Arms: ['Biceps'],
  Back: ['Lats', 'Upper Back'],
  Chest: ['Chest'],
  Legs: ['Quads', 'Glutes'],
  Shoulders: ['Side Delts'],
  Neck: ['Neck'],
  'Full Body': ['Quads', 'Chest', 'Lats'],
  Cardio: ['Cardio'],
  Other: [],
};
const LEGACY_CATEGORY: Record<string, Category> = {
  weighted_bodyweight: 'bodyweight',
  assisted_bodyweight: 'bodyweight',
  reps_only: 'bodyweight',
};
export function normalizeExercise<T extends Exercise>(e: T): T {
  const old = e as T & { bodyPart?: string };
  const bodyParts = Array.isArray(e.bodyParts) ? e.bodyParts : (LEGACY_PART[old.bodyPart ?? ''] ?? []);
  const category = LEGACY_CATEGORY[e.category as string] ?? e.category;
  if (bodyParts === e.bodyParts && category === e.category) return e;
  return { ...e, bodyParts, category };
}

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

/** Fields every synced record carries. */
export interface SyncFields {
  id: string;
  updatedAt: number; // ms since epoch, set on every local change
  deleted?: boolean; // tombstone, synced so deletions do not reappear
}

/** Heavy, medium and light work, or 'any' for cardio and timed exercises, which have no reps. */
export type RepRange = 'low' | 'mid' | 'high' | 'any';

/** A best set chosen by hand, for example after moving to a gym whose machine reads differently. */
export interface BestPick {
  set: Pick<SetEntry, 'weight' | 'reps' | 'distance' | 'seconds'>;
  /** Workouts started from here on can beat the pick. Earlier ones no longer count. */
  since: number;
}

export interface Exercise extends SyncFields {
  name: string;
  bodyParts: BodyPart[]; // primary first
  category: Category;
  isCustom: boolean;
  stickyNote?: string;
  restSeconds: number; // working sets
  warmupRestSeconds: number;
  /** Records only count workouts started at or after this time (set by Clear Records). */
  recordsFrom?: number;
  /** Best sets chosen by hand in the live workout, per rep range. */
  bestPicks?: Partial<Record<RepRange, BestPick>>;
  /** The same, for bests that only count one gym. */
  gymPicks?: Record<string, Partial<Record<RepRange, BestPick>>>;
}

export interface SetEntry {
  id: string;
  type: SetType;
  weight: number | null; // kg; for assisted bodyweight this is the assistance, stored positive
  reps: number | null;
  distance?: number | null; // km
  seconds?: number | null;
  rpe?: number | null;
  restSeconds: number; // rest that follows this set
  done?: boolean; // workouts only
  doneAt?: number;
}

export interface EntryExercise {
  id: string;
  exerciseId: string;
  note?: string;
  restSeconds: number;
  supersetGroup?: string;
  sets: SetEntry[];
}

export interface Template extends SyncFields {
  name: string;
  note?: string;
  sortOrder: number;
  folder?: string;
  exercises: EntryExercise[];
}

export interface Workout extends SyncFields {
  name: string;
  startedAt: number;
  endedAt: number | null; // null while in progress
  /** Duration in minutes when known; imported runaway durations are stored as null. */
  durationMinutes?: number | null;
  note?: string;
  templateId?: string;
  /** Name of the gym it was done at. */
  gym?: string;
  imported?: boolean;
  exercises: EntryExercise[];
}

export type Collection = 'exercises' | 'templates' | 'workouts';
export type RecordOf<C extends Collection> = C extends 'exercises'
  ? Exercise
  : C extends 'templates'
    ? Template
    : Workout;

export const COLLECTIONS: Collection[] = ['exercises', 'templates', 'workouts'];

export const DEFAULT_REST = 120;

export function uid(): string {
  // 128 bits, URL safe. crypto.randomUUID exists in all target browsers and Workers.
  return crypto.randomUUID();
}

export function newSet(partial: Partial<SetEntry> = {}): SetEntry {
  return {
    id: uid(),
    type: 'normal',
    weight: null,
    reps: null,
    restSeconds: DEFAULT_REST,
    ...partial,
  };
}

export function formatRest(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Which input columns a set row shows, decided by the exercise category. */
export function columnsFor(category: Category): ('weight' | 'reps' | 'distance' | 'seconds')[] {
  switch (category) {
    case 'cardio':
      return ['distance', 'seconds'];
    case 'duration':
      return ['seconds'];
    default:
      return ['weight', 'reps'];
  }
}

/** Bodyweight sets store added weight as positive and assistance as negative. */
export function formatWeight(kg: number, category: Category, unit: 'kg' | 'lb' = 'kg'): string {
  const v = unit === 'lb' ? Math.round(kg * 2.20462 * 10) / 10 : kg;
  const prefix = category === 'bodyweight' && v > 0 ? '+' : '';
  return `${prefix}${trimNum(v)} ${unit}`;
}

export function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function formatSet(s: SetEntry, category: Category, unit: 'kg' | 'lb' = 'kg'): string {
  switch (category) {
    case 'bodyweight':
      if (!s.weight) return `${s.reps ?? 0} rep${s.reps === 1 ? '' : 's'}`;
      return `${formatWeight(s.weight, category, unit)} x ${s.reps ?? 0}`;
    case 'cardio':
      return [s.distance ? `${trimNum(s.distance)} km` : null, s.seconds ? formatDuration(s.seconds) : null]
        .filter(Boolean)
        .join(' | ') || '-';
    case 'duration':
      return formatDuration(s.seconds ?? 0);
    default:
      return `${formatWeight(s.weight ?? 0, category, unit)} x ${s.reps ?? 0}`;
  }
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Typed rest time, entered like a microwave: the last two digits are seconds and any
 * before them are minutes ("45" = 0:45, "130" = 1:30). Seconds over 59 roll into minutes,
 * so "261" (2:61) is 3:01.
 */
export function restFromDigits(digits: string): number {
  const d = digits.replace(/\D/g, '');
  if (!d) return 0;
  const sec = parseInt(d.slice(-2), 10);
  const min = d.length > 2 ? parseInt(d.slice(0, -2), 10) : 0;
  return min * 60 + sec;
}

/** How digits show while typing: plain seconds until a third digit, then m:ss. */
export function formatRestDigits(digits: string): string {
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, -2)}:${digits.slice(-2)}`;
}
