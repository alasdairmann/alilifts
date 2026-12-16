import type { BodyPart, Category } from './model';

/**
 * Body part for every exercise name in Alasdair's Strong export. Strong's CSV
 * has no body part column, so this table was prepared at build time.
 * Names not listed fall back to keyword rules in bodyPartFor().
 */
export const BODY_PART_BY_NAME: Record<string, BodyPart> = {
  'Armrest Leg Raise': 'Core',
  'Arnold Press (Dumbbell)': 'Shoulders',
  'Atg Split Squat': 'Legs',
  'Atg Split Squat Lunge': 'Legs',
  'Back Extension': 'Back',
  'Band Pull Apart': 'Shoulders',
  'Band Straight Leg Curl': 'Legs',
  'Bench Press (Dumbbell)': 'Chest',
  'Bent Over One Arm Row (Dumbbell)': 'Back',
  'Bent Over Row (Band)': 'Back',
  'Bent Over Row (Dumbbell)': 'Back',
  'Bicep Curl (Cable)': 'Arms',
  'Bicep Curl (Dumbbell)': 'Arms',
  'Bicep Curl (Machine)': 'Arms',
  'Cable Crossover': 'Chest',
  'Cable Woodchop': 'Core',
  'Calf Press on Seated Leg Press': 'Legs',
  'Chair Bicep Curl': 'Arms',
  'Chair Body Row': 'Back',
  'Chair Lateral Raise': 'Shoulders',
  'Chest Dip': 'Chest',
  'Chest Fly': 'Chest',
  'Chest Press (Machine)': 'Chest',
  'Cross Body Crunch': 'Core',
  'Crunch (Machine)': 'Core',
  'Decline Push Up': 'Chest',
  'Dip Stand Leg Raise': 'Core',
  'Door Frame Pull Up': 'Back',
  Dragonflag: 'Core',
  Dragonfly: 'Core',
  'Dumbbell Bent Over Forearm Curl (2 Sides)': 'Arms',
  'Dumbbell Bent Over Forearm Curl (Regular)': 'Arms',
  'Dumbbell Bent Over Forearm Curl (Reverse)': 'Arms',
  'Face Pull (Cable)': 'Shoulders',
  'Flat Leg Raise': 'Core',
  'Floor Back Extensions': 'Back',
  'Forearm Curl': 'Arms',
  'Glute Bridge': 'Legs',
  'Glute Kickback (Machine)': 'Legs',
  'Good Morning (Barbell)': 'Legs',
  'Hack Squat': 'Legs',
  'Hammer Curl (Band)': 'Arms',
  'Hammer Curl (Dumbbell)': 'Arms',
  'Hamstring Extension (Band)': 'Legs',
  'Hamstring Walkout': 'Legs',
  'Hanging Leg Raise': 'Core',
  'Hip Thrust (Barbell)': 'Legs',
  'Incline Bench Press (Dumbbell)': 'Chest',
  'Incline Curl (Dumbbell)': 'Arms',
  'Incline Row (Dumbbell)': 'Back',
  'Iso-Lateral Chest Press (Machine)': 'Chest',
  'Iso-Lateral Row (Machine)': 'Back',
  'Kinesis Chest Press': 'Chest',
  'Kinesis Romanian Deadlift': 'Legs',
  'Kinesis Row': 'Back',
  'Lat Pulldown (Cable)': 'Back',
  'Lat Pulldown (Machine)': 'Back',
  'Lat Pulldown - Underhand (Band)': 'Back',
  'Lateral Raise (Band)': 'Shoulders',
  'Lateral Raise (Cable)': 'Shoulders',
  'Lateral Raise (Dumbbell)': 'Shoulders',
  'Lateral Raise (Machine)': 'Shoulders',
  'Leg Extension (Machine)': 'Legs',
  'Leg Press': 'Legs',
  'Lied Back Leg Extension (Machine)': 'Legs',
  'Lunge (Dumbbell)': 'Legs',
  'Lying Leg Curl (Machine)': 'Legs',
  'Max Band Face Pull': 'Shoulders',
  'Max Band Lateral Raise': 'Shoulders',
  'Max Band Pull Down': 'Back',
  'Max Band Row': 'Back',
  'Neck Routine': 'Neck',
  'Nordic Curl (Assisted)': 'Legs',
  'Oblique Crunch': 'Core',
  'One Arm Dumbbell Shoulder Press': 'Shoulders',
  'One Arm Dumbbell Tricep Extension': 'Arms',
  'One Handed Push Up': 'Chest',
  'Pistol Squat': 'Legs',
  'Pull Up': 'Back',
  'Pull Up (Assisted)': 'Back',
  'Push Up': 'Chest',
  'Reverse Fly (Dumbbell)': 'Shoulders',
  'Reverse Fly (Machine)': 'Shoulders',
  'Romanian Deadlift (Dumbbell)': 'Legs',
  'Rotator Cuff Dumbbell Raise': 'Shoulders',
  'Running (Treadmill)': 'Cardio',
  'Seated Calf Raise (Dumbbell)': 'Legs',
  'Seated Calf Raise (Plate Loaded)': 'Legs',
  'Seated Leg Curl (Machine)': 'Legs',
  'Seated Leg Press (Machine)': 'Legs',
  'Seated Row (Cable)': 'Back',
  'Seated Row (Machine)': 'Back',
  'Shoulder Press (Machine)': 'Shoulders',
  'Shoulder Press (Plate Loaded)': 'Shoulders',
  'Shrug (Barbell)': 'Back',
  'Shrug (Cable)': 'Back',
  'Shrug (Dumbbell)': 'Back',
  'Shrug (Smith Machine)': 'Back',
  'Side Plank Hip Dip': 'Core',
  'Slanted Board Squat': 'Legs',
  'Standing Calf Raise (Barbell)': 'Legs',
  'Standing Calf Raise (Bodyweight)': 'Legs',
  'Standing Calf Raise (Dumbbell)': 'Legs',
  'Standing Calf Raise (Machine)': 'Legs',
  'Standing Calf Raise (Smith Machine)': 'Legs',
  'Standing Vertical Row (Band)': 'Shoulders',
  'T Bar Row': 'Back',
  'Tibialis Raise': 'Legs',
  'Triceps Extension': 'Arms',
  'Triceps Extension (Band)': 'Arms',
  'Triceps Extension (Cable)': 'Arms',
  'Triceps Extension (Dumbbell)': 'Arms',
  'Triceps Extension (Machine)': 'Arms',
  'Triceps Pushdown (Cable - Straight Bar)': 'Arms',
  'Upright Row (Cable)': 'Shoulders',
  'Very Wide Chest Dip': 'Chest',
  Windmill: 'Core',
};

const KEYWORDS: [RegExp, BodyPart][] = [
  [/curl|tricep|bicep|forearm/i, 'Arms'],
  [/row|pull ?up|pulldown|chin|shrug|back/i, 'Back'],
  [/bench|chest|push ?up|fly|dip/i, 'Chest'],
  [/squat|lunge|leg|calf|deadlift|hip|glute|hamstring/i, 'Legs'],
  [/press|raise|delt|shoulder/i, 'Shoulders'],
  [/crunch|plank|ab |sit ?up|core/i, 'Core'],
  [/run|cycl|bike|row(ing)? machine|elliptical|swim/i, 'Cardio'],
];

export function bodyPartFor(name: string): BodyPart {
  const known = BODY_PART_BY_NAME[name];
  if (known) return known;
  for (const [re, part] of KEYWORDS) if (re.test(name)) return part;
  return 'Other';
}

/**
 * Infer category from a name and how it was used. Strong's CSV has no category column.
 * - name suffix: (Barbell), (Dumbbell), (Machine), (Cable), (Band), (Assisted) ...
 * - distance logged: cardio
 * - weight always zero: reps only (or duration when only seconds were logged)
 */
export function inferCategory(
  name: string,
  usage: { anyWeight: boolean; anyDistance: boolean; anySeconds: boolean; anyReps: boolean },
): Category {
  if (usage.anyDistance || /running|treadmill|cycling|bike|elliptical/i.test(name)) return 'cardio';
  if (/\(assisted\)/i.test(name)) return 'assisted_bodyweight';
  if (/\((barbell|smith machine)\)/i.test(name)) return usage.anyWeight ? 'barbell' : 'reps_only';
  if (/\(dumbbell\)|dumbbell/i.test(name)) return 'dumbbell';
  if (/\((machine|cable|band|plate loaded)\)/i.test(name)) return 'machine';
  if (!usage.anyWeight) {
    if (usage.anySeconds && !usage.anyReps) return 'duration';
    return 'reps_only';
  }
  return 'machine';
}
