import { bodyPartsFor, inferCategory } from './catalog';
import {
  DEFAULT_REST,
  type EntryExercise,
  type Exercise,
  type SetEntry,
  type SetType,
  type Template,
  type Workout,
  uid,
} from './model';

/** Durations at or above this are treated as workouts left running. */
export const RUNAWAY_MINUTES = 4 * 60;

export interface ImportResult {
  exercises: Exercise[];
  workouts: Workout[];
  warnings: string[];
  stats: { rows: number; setRows: number; restRows: number; workouts: number; sets: number; exercises: number };
  /** Pairs that look like one exercise renamed: [older name, newer name]. */
  likelyDuplicates: [string, string][];
}

/** RFC 4180 CSV parser: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

/** "1h 17m", "58m", "2h", "45s" -> minutes. */
export function parseDuration(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  let minutes = 0;
  let matched = false;
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*([hms])/g)) {
    matched = true;
    const v = parseFloat(m[1]);
    minutes += m[2] === 'h' ? v * 60 : m[2] === 'm' ? v : v / 60;
  }
  return matched ? Math.round(minutes) : null;
}

/** Strong writes local time with no zone: "2026-12-15 12:29:31". */
export function parseLocalDate(s: string): number {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)).getTime();
}

function setTypeFrom(order: string, warnings: string[]): SetType | null {
  if (/^\d+$/.test(order)) return 'normal';
  const k = order.trim().toUpperCase();
  if (k === 'W') return 'warmup';
  if (k === 'D') return 'drop';
  if (k === 'F') return 'failure';
  warnings.push(`Unrecognised set order "${order}", imported as a normal set`);
  return 'normal';
}

const num = (s: string | undefined): number => {
  const v = parseFloat(s ?? '');
  return Number.isFinite(v) ? v : 0;
};

export const workoutIdFor = (date: string) => `strong:${date.trim()}`;
export const exerciseIdFor = (name: string) => `strong:${name}`;

/**
 * Turn a Strong CSV export into AliLifts records.
 * `existing` maps exercise name -> id so imported sets point at exercises already in the library.
 */
export function importStrongCsv(text: string, existing: Map<string, string> = new Map()): ImportResult {
  const rows = parseCsv(text);
  const header = rows.shift() ?? [];
  const col = (name: string) => {
    const i = header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
    if (i < 0) throw new Error(`Not a Strong export: missing column "${name}"`);
    return i;
  };
  const C = {
    date: col('Date'),
    workout: col('Workout Name'),
    duration: col('Duration'),
    exercise: col('Exercise Name'),
    order: col('Set Order'),
    weight: col('Weight'),
    reps: col('Reps'),
    distance: col('Distance'),
    seconds: col('Seconds'),
    notes: col('Notes'),
    workoutNotes: col('Workout Notes'),
  };
  const rpeCol = header.findIndex((h) => h.trim() === 'RPE');

  const warnings: string[] = [];
  const workouts = new Map<string, Workout>();
  const usage = new Map<string, { anyWeight: boolean; anyDistance: boolean; anySeconds: boolean; anyReps: boolean; first: number; last: number; sets: number }>();
  const now = Date.now();
  let setRows = 0;
  let restRows = 0;
  let lastSet: SetEntry | null = null;
  let lastBlock: { workoutKey: string; name: string; entry: EntryExercise } | null = null;

  for (const r of rows) {
    const date = r[C.date]?.trim();
    if (!date) continue;
    let w = workouts.get(date);
    const startedAt = parseLocalDate(date);
    if (!w) {
      const mins = parseDuration(r[C.duration] ?? '');
      const known = mins != null && mins < RUNAWAY_MINUTES;
      w = {
        id: workoutIdFor(date),
        updatedAt: now,
        name: r[C.workout] || 'Workout',
        startedAt,
        endedAt: startedAt + (known ? mins! * 60000 : 0),
        durationMinutes: known ? mins : null,
        imported: true,
        exercises: [],
      };
      const wn = r[C.workoutNotes]?.trim();
      if (wn) w.note = wn;
      workouts.set(date, w);
      lastBlock = null;
      lastSet = null;
    } else if (!w.note && r[C.workoutNotes]?.trim()) {
      w.note = r[C.workoutNotes].trim();
    }

    const order = (r[C.order] ?? '').trim();
    if (/^rest timer$/i.test(order)) {
      restRows++;
      const secs = num(r[C.seconds]);
      if (lastSet && secs > 0) lastSet.restSeconds = Math.round(secs);
      continue;
    }

    setRows++;
    const name = r[C.exercise].trim();
    const weight = num(r[C.weight]);
    const reps = Math.round(num(r[C.reps]));
    const distance = num(r[C.distance]);
    const seconds = num(r[C.seconds]);
    const rpeRaw = rpeCol >= 0 ? r[rpeCol]?.trim() : '';

    const u = usage.get(name) ?? { anyWeight: false, anyDistance: false, anySeconds: false, anyReps: false, first: startedAt, last: startedAt, sets: 0 };
    u.anyWeight ||= weight !== 0;
    u.anyDistance ||= distance !== 0;
    u.anySeconds ||= seconds !== 0;
    u.anyReps ||= reps !== 0;
    u.first = Math.min(u.first, startedAt);
    u.last = Math.max(u.last, startedAt);
    u.sets++;
    usage.set(name, u);

    // A new block starts whenever the exercise changes, so an exercise repeated later
    // in the same workout stays a separate entry in its original position.
    if (!lastBlock || lastBlock.workoutKey !== date || lastBlock.name !== name) {
      const entry: EntryExercise = {
        id: uid(),
        exerciseId: existing.get(name) ?? exerciseIdFor(name),
        restSeconds: DEFAULT_REST,
        sets: [],
      };
      w.exercises.push(entry);
      lastBlock = { workoutKey: date, name, entry };
    }
    const note = r[C.notes]?.trim();
    if (note && !lastBlock.entry.note) lastBlock.entry.note = note;

    const set: SetEntry = {
      id: uid(),
      type: setTypeFrom(order, warnings) ?? 'normal',
      // Strong logs assistance as a positive weight; AliLifts stores it as negative.
      weight: /\(assisted\)/i.test(name) && weight ? -weight : weight,
      reps,
      restSeconds: DEFAULT_REST,
      done: true,
      doneAt: startedAt,
    };
    if (distance) set.distance = distance;
    if (seconds) set.seconds = seconds;
    if (rpeRaw) set.rpe = num(rpeRaw);
    lastBlock.entry.sets.push(set);
    lastSet = set;
  }

  // Exercise rest time = rest after its last working set, as Strong shows "+ Add Set (2:00)".
  for (const w of workouts.values())
    for (const e of w.exercises) e.restSeconds = e.sets[e.sets.length - 1]?.restSeconds ?? DEFAULT_REST;

  const exercises: Exercise[] = [];
  for (const [name, u] of usage) {
    if (existing.has(name)) continue;
    exercises.push({
      id: exerciseIdFor(name),
      updatedAt: now,
      name,
      bodyParts: bodyPartsFor(name),
      category: inferCategory(name, u),
      isCustom: false,
      restSeconds: DEFAULT_REST,
      warmupRestSeconds: 60,
    });
  }
  exercises.sort((a, b) => a.name.localeCompare(b.name));

  const list = [...workouts.values()];
  return {
    exercises,
    workouts: list,
    warnings: [...new Set(warnings)],
    stats: {
      rows: rows.length,
      setRows,
      restRows,
      workouts: list.length,
      sets: list.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.length, 0), 0),
      exercises: usage.size,
    },
    likelyDuplicates: findLikelyRenames(usage),
  };
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Near-identical names whose use does not overlap in time: one was probably renamed to the other. */
function findLikelyRenames(usage: Map<string, { first: number; last: number }>): [string, string][] {
  const names = [...usage.keys()];
  const out: [string, string][] = [];
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const a = names[i];
      const b = names[j];
      if (Math.min(a.length, b.length) < 6) continue;
      if (levenshtein(a.toLowerCase(), b.toLowerCase()) > 2) continue;
      const ua = usage.get(a)!;
      const ub = usage.get(b)!;
      if (ua.last < ub.first) out.push([a, b]);
      else if (ub.last < ua.first) out.push([b, a]);
    }
  return out;
}

/** Rewrite every reference to `fromId` so it points at `toId`. */
export function mergeExerciseInto(workouts: Workout[], fromId: string, toId: string): void {
  for (const w of workouts) for (const e of w.exercises) if (e.exerciseId === fromId) e.exerciseId = toId;
}

/** Build a template from a workout as performed: same exercises, sets, targets and rests. */
export function templateFromWorkout(w: Workout, name = w.name, id: string = uid(), sortOrder = 0): Template {
  return {
    id,
    updatedAt: Date.now(),
    name,
    sortOrder,
    note: w.note,
    exercises: w.exercises.map((e) => ({
      id: uid(),
      exerciseId: e.exerciseId,
      restSeconds: e.restSeconds,
      note: e.note,
      supersetGroup: e.supersetGroup,
      sets: e.sets.map((s) => ({
        id: uid(),
        type: s.type,
        weight: s.weight,
        reps: s.reps,
        distance: s.distance,
        seconds: s.seconds,
        restSeconds: s.restSeconds,
      })),
    })),
  };
}

/** For each name, the template rebuilt from the most recent workout carrying it. */
export function templatesFromLatest(workouts: Workout[], names: string[]): Template[] {
  const out: Template[] = [];
  names.forEach((name, i) => {
    const latest = workouts
      .filter((w) => w.name === name && !w.deleted)
      .sort((a, b) => b.startedAt - a.startedAt)[0];
    if (latest) out.push(templateFromWorkout(latest, name, `strong-template:${name}`, i));
  });
  return out;
}
