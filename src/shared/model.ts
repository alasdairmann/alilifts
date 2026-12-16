// AliLifts data model. Kept independent of React and IndexedDB so that it can
// move to a native app later through the backup file.

export type Category =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'weighted_bodyweight'
  | 'assisted_bodyweight'
  | 'reps_only'
  | 'cardio'
  | 'duration';

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbell', label: 'Dumbbell' },
  { id: 'machine', label: 'Machine / Other' },
  { id: 'weighted_bodyweight', label: 'Weighted Bodyweight' },
  { id: 'assisted_bodyweight', label: 'Assisted Bodyweight' },
  { id: 'reps_only', label: 'Reps Only' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'duration', label: 'Duration' },
];

export const BODY_PARTS = [
  'Core',
  'Arms',
  'Back',
  'Chest',
  'Legs',
  'Shoulders',
  'Neck',
  'Full Body',
  'Cardio',
  'Other',
] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

/** Fields every synced record carries. */
export interface SyncFields {
  id: string;
  updatedAt: number; // ms since epoch, set on every local change
  deleted?: boolean; // tombstone, synced so deletions do not reappear
}

export interface Exercise extends SyncFields {
  name: string;
  bodyPart: BodyPart;
  category: Category;
  isCustom: boolean;
  stickyNote?: string;
  restSeconds: number; // working sets
  warmupRestSeconds: number;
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
    case 'reps_only':
      return ['reps'];
    case 'cardio':
      return ['distance', 'seconds'];
    case 'duration':
      return ['seconds'];
    default:
      return ['weight', 'reps'];
  }
}

export function formatWeight(kg: number, category: Category, unit: 'kg' | 'lb' = 'kg'): string {
  const v = unit === 'lb' ? Math.round(kg * 2.20462 * 10) / 10 : kg;
  const sign = category === 'assisted_bodyweight' && v !== 0 ? '-' : '';
  const prefix = category === 'weighted_bodyweight' && v !== 0 ? '+' : '';
  return `${sign}${prefix}${trimNum(v)} ${unit}`;
}

export function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function formatSet(s: SetEntry, category: Category, unit: 'kg' | 'lb' = 'kg'): string {
  switch (category) {
    case 'reps_only':
      return `${s.reps ?? 0} rep${s.reps === 1 ? "" : "s"}`;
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
