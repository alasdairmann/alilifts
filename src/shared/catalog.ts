import type { BodyPart, Category } from './model';

/**
 * Category and muscles for every exercise name in Alasdair's Strong export, primary
 * muscle first. Strong's CSV has neither column, so this table was prepared by hand.
 * Names not listed fall back to keyword rules below.
 */
export const CATALOG: Record<string, [Category, BodyPart[]]> = {
  'Armrest Leg Raise': ['bodyweight', ['Abs']],
  'Arnold Press (Dumbbell)': ['dumbbell', ['Front Delts', 'Side Delts', 'Triceps']],
  'Atg Split Squat': ['bodyweight', ['Quads', 'Glutes']],
  'Atg Split Squat Lunge': ['bodyweight', ['Quads', 'Glutes']],
  'ATG Split Squat': ['bodyweight', ['Quads', 'Glutes']],
  'Back Extension': ['bodyweight', ['Lower Back', 'Glutes', 'Hamstrings']],
  'Band Pull Apart': ['band', ['Rear Delts', 'Upper Back']],
  'Band Straight Leg Curl': ['band', ['Hamstrings']],
  'Bench Press (Dumbbell)': ['dumbbell', ['Chest', 'Front Delts', 'Triceps']],
  'Bent Over One Arm Row (Dumbbell)': ['dumbbell', ['Lats', 'Upper Back', 'Biceps']],
  'Bent Over Row (Band)': ['band', ['Lats', 'Upper Back', 'Biceps']],
  'Bent Over Row (Dumbbell)': ['dumbbell', ['Lats', 'Upper Back', 'Biceps']],
  'Bicep Curl (Cable)': ['cable', ['Biceps']],
  'Bicep Curl (Dumbbell)': ['dumbbell', ['Biceps']],
  'Bicep Curl (Machine)': ['machine', ['Biceps']],
  'Cable Crossover': ['cable', ['Chest']],
  'Cable Woodchop': ['cable', ['Obliques', 'Abs']],
  'Calf Press on Seated Leg Press': ['machine', ['Calves']],
  'Chair Bicep Curl': ['machine', ['Biceps']],
  'Chair Body Row': ['bodyweight', ['Lats', 'Upper Back', 'Biceps']],
  'Chair Lateral Raise': ['machine', ['Side Delts']],
  'Chest Dip': ['bodyweight', ['Chest', 'Triceps', 'Front Delts']],
  'Chest Fly': ['machine', ['Chest']],
  'Chest Press (Machine)': ['machine', ['Chest', 'Front Delts', 'Triceps']],
  'Cross Body Crunch': ['bodyweight', ['Abs', 'Obliques']],
  'Crunch (Machine)': ['machine', ['Abs']],
  'Decline Push Up': ['bodyweight', ['Chest', 'Front Delts', 'Triceps']],
  'Dip Stand Leg Raise': ['bodyweight', ['Abs']],
  'Door Frame Pull Up': ['bodyweight', ['Lats', 'Biceps']],
  'Dragonflag': ['bodyweight', ['Abs']],
  'Dragonfly': ['bodyweight', ['Abs']],
  'Dumbbell Bent Over Forearm Curl (2 Sides)': ['dumbbell', ['Forearms']],
  'Dumbbell Bent Over Forearm Curl (Regular)': ['dumbbell', ['Forearms']],
  'Dumbbell Bent Over Forearm Curl (Reverse)': ['dumbbell', ['Forearms']],
  'Face Pull (Cable)': ['cable', ['Rear Delts', 'Upper Back', 'Rotator Cuff']],
  'Flat Leg Raise': ['bodyweight', ['Abs']],
  'Floor Back Extensions': ['bodyweight', ['Lower Back', 'Glutes']],
  'Forearm Curl': ['machine', ['Forearms']],
  'Glute Bridge': ['machine', ['Glutes', 'Hamstrings']],
  'Glute Kickback (Machine)': ['machine', ['Glutes']],
  'Good Morning (Barbell)': ['barbell', ['Hamstrings', 'Lower Back', 'Glutes']],
  'Hack Squat': ['machine', ['Quads', 'Glutes']],
  'Hammer Curl (Band)': ['band', ['Biceps', 'Forearms']],
  'Hammer Curl (Dumbbell)': ['dumbbell', ['Biceps', 'Forearms']],
  'Hamstring Extension (Band)': ['band', ['Hamstrings']],
  'Hamstring Walkout': ['bodyweight', ['Hamstrings']],
  'Hanging Leg Raise': ['bodyweight', ['Abs']],
  'Hip Thrust (Barbell)': ['barbell', ['Glutes', 'Hamstrings']],
  'Incline Bench Press (Dumbbell)': ['dumbbell', ['Chest', 'Front Delts', 'Triceps']],
  'Incline Curl (Dumbbell)': ['dumbbell', ['Biceps']],
  'Incline Row (Dumbbell)': ['dumbbell', ['Upper Back', 'Lats', 'Rear Delts']],
  'Iso-Lateral Chest Press (Machine)': ['machine', ['Chest', 'Front Delts', 'Triceps']],
  'Iso-Lateral Row (Machine)': ['machine', ['Lats', 'Upper Back', 'Biceps']],
  'Kinesis Chest Press': ['cable', ['Chest', 'Front Delts', 'Triceps']],
  'Kinesis Romanian Deadlift': ['cable', ['Hamstrings', 'Glutes', 'Lower Back']],
  'Kinesis Row': ['cable', ['Lats', 'Upper Back', 'Biceps']],
  'Lat Pulldown (Cable)': ['cable', ['Lats', 'Biceps']],
  'Lat Pulldown (Machine)': ['machine', ['Lats', 'Biceps']],
  'Lat Pulldown - Underhand (Band)': ['band', ['Lats', 'Biceps']],
  'Lateral Raise (Band)': ['band', ['Side Delts']],
  'Lateral Raise (Cable)': ['cable', ['Side Delts']],
  'Lateral Raise (Dumbbell)': ['dumbbell', ['Side Delts']],
  'Lateral Raise (Machine)': ['machine', ['Side Delts']],
  'Leg Extension (Machine)': ['machine', ['Quads']],
  'Leg Press': ['machine', ['Quads', 'Glutes']],
  'Lied Back Leg Extension (Machine)': ['machine', ['Quads']],
  'Lunge (Dumbbell)': ['dumbbell', ['Quads', 'Glutes']],
  'Lying Leg Curl (Machine)': ['machine', ['Hamstrings']],
  'Max Band Face Pull': ['band', ['Rear Delts', 'Upper Back']],
  'Max Band Lateral Raise': ['band', ['Side Delts']],
  'Max Band Pull Down': ['band', ['Lats', 'Biceps']],
  'Max Band Row': ['band', ['Lats', 'Upper Back', 'Biceps']],
  'Neck Routine': ['bodyweight', ['Neck']],
  'Nordic Curl (Assisted)': ['bodyweight', ['Hamstrings']],
  'Oblique Crunch': ['bodyweight', ['Obliques']],
  'One Arm Dumbbell Shoulder Press': ['dumbbell', ['Front Delts', 'Triceps']],
  'One Arm Dumbbell Tricep Extension': ['dumbbell', ['Triceps']],
  'One Handed Push Up': ['bodyweight', ['Chest', 'Triceps', 'Abs']],
  'Pistol Squat': ['bodyweight', ['Quads', 'Glutes']],
  'Pull Up': ['bodyweight', ['Lats', 'Biceps']],
  'Pull Up (Assisted)': ['bodyweight', ['Lats', 'Biceps']],
  'Push Up': ['bodyweight', ['Chest', 'Front Delts', 'Triceps']],
  'Reverse Fly (Dumbbell)': ['dumbbell', ['Rear Delts', 'Upper Back']],
  'Reverse Fly (Machine)': ['machine', ['Rear Delts', 'Upper Back']],
  'Romanian Deadlift (Dumbbell)': ['dumbbell', ['Hamstrings', 'Glutes', 'Lower Back']],
  'Rotator Cuff Dumbbell Raise': ['dumbbell', ['Rotator Cuff']],
  'Running (Treadmill)': ['cardio', ['Cardio']],
  'Seated Calf Raise (Dumbbell)': ['dumbbell', ['Calves']],
  'Seated Calf Raise (Plate Loaded)': ['machine', ['Calves']],
  'Seated Leg Curl (Machine)': ['machine', ['Hamstrings']],
  'Seated Leg Press (Machine)': ['machine', ['Quads', 'Glutes']],
  'Seated Row (Cable)': ['cable', ['Lats', 'Upper Back', 'Biceps']],
  'Seated Row (Machine)': ['machine', ['Lats', 'Upper Back', 'Biceps']],
  'Shoulder Press (Machine)': ['machine', ['Front Delts', 'Side Delts', 'Triceps']],
  'Shoulder Press (Plate Loaded)': ['machine', ['Front Delts', 'Side Delts', 'Triceps']],
  'Shrug (Barbell)': ['barbell', ['Traps']],
  'Shrug (Cable)': ['cable', ['Traps']],
  'Shrug (Dumbbell)': ['dumbbell', ['Traps']],
  'Shrug (Smith Machine)': ['machine', ['Traps']],
  'Side Plank Hip Dip': ['bodyweight', ['Obliques']],
  'Slanted Board Squat': ['bodyweight', ['Quads']],
  'Standing Calf Raise (Barbell)': ['barbell', ['Calves']],
  'Standing Calf Raise (Bodyweight)': ['bodyweight', ['Calves']],
  'Standing Calf Raise (Dumbbell)': ['dumbbell', ['Calves']],
  'Standing Calf Raise (Machine)': ['machine', ['Calves']],
  'Standing Calf Raise (Smith Machine)': ['machine', ['Calves']],
  'Standing Vertical Row (Band)': ['band', ['Side Delts', 'Traps']],
  'T Bar Row': ['machine', ['Lats', 'Upper Back', 'Biceps']],
  'Tibialis Raise': ['bodyweight', ['Tibialis']],
  'Triceps Extension': ['machine', ['Triceps']],
  'Triceps Extension (Band)': ['band', ['Triceps']],
  'Triceps Extension (Cable)': ['cable', ['Triceps']],
  'Triceps Extension (Dumbbell)': ['dumbbell', ['Triceps']],
  'Triceps Extension (Machine)': ['machine', ['Triceps']],
  'Triceps Pushdown (Cable - Straight Bar)': ['cable', ['Triceps']],
  'Upright Row (Cable)': ['cable', ['Side Delts', 'Traps']],
  'Very Wide Chest Dip': ['bodyweight', ['Chest', 'Triceps']],
  'Windmill': ['bodyweight', ['Obliques', 'Abs']],
};

const KEYWORDS: [RegExp, BodyPart[]][] = [
  [/lat pull|pulldown|pull ?up|chin/i, ['Lats', 'Biceps']],
  [/lateral raise|upright row/i, ['Side Delts']],
  [/row/i, ['Lats', 'Upper Back', 'Biceps']],
  [/shrug/i, ['Traps']],
  [/face pull|reverse fly|rear delt/i, ['Rear Delts', 'Upper Back']],
  [/shoulder press|overhead press|military|arnold/i, ['Front Delts', 'Side Delts', 'Triceps']],
  [/bench|chest|push ?up|fly|dip/i, ['Chest', 'Front Delts', 'Triceps']],
  [/tricep|pushdown|skull/i, ['Triceps']],
  [/leg curl|nordic|hamstring/i, ['Hamstrings']],
  [/curl/i, ['Biceps']],
  [/calf/i, ['Calves']],
  [/romanian|deadlift|good morning/i, ['Hamstrings', 'Glutes', 'Lower Back']],
  [/hip thrust|glute|bridge/i, ['Glutes', 'Hamstrings']],
  [/squat|lunge|leg press|leg extension/i, ['Quads', 'Glutes']],
  [/back extension|hyperextension/i, ['Lower Back', 'Glutes']],
  [/oblique|woodchop|side plank|russian twist/i, ['Obliques']],
  [/crunch|plank|leg raise|sit ?up|ab /i, ['Abs']],
  [/neck/i, ['Neck']],
  [/run|cycl|bike|elliptical|swim|rowing machine/i, ['Cardio']],
];

export function bodyPartsFor(name: string): BodyPart[] {
  const known = CATALOG[name];
  if (known) return known[1];
  for (const [re, parts] of KEYWORDS) if (re.test(name)) return parts;
  return [];
}

/**
 * Category for an imported exercise. Known names come from the table; otherwise from
 * the name suffix Strong uses, then from how it was logged.
 */
export function inferCategory(
  name: string,
  usage: { anyWeight: boolean; anyDistance: boolean; anySeconds: boolean; anyReps: boolean },
): Category {
  const known = CATALOG[name];
  if (known) return known[0];
  if (usage.anyDistance || /running|treadmill|cycling|bike|elliptical/i.test(name)) return 'cardio';
  if (/\((assisted|bodyweight)\)/i.test(name)) return 'bodyweight';
  if (/\(barbell\)/i.test(name)) return 'barbell';
  if (/\(dumbbell\)|dumbbell/i.test(name)) return 'dumbbell';
  if (/\(cable/i.test(name)) return 'cable';
  if (/\(band\)|band/i.test(name)) return 'band';
  if (/\((machine|smith machine|plate loaded)\)/i.test(name)) return 'machine';
  if (!usage.anyWeight) {
    if (usage.anySeconds && !usage.anyReps) return 'duration';
    return 'bodyweight';
  }
  return 'machine';
}
