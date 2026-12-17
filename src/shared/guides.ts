// How-to guides for the exercises in Alasdair's library: a diagram (a pose pattern in
// src/ui/figure/patterns.ts), one lead sentence and three things to pay attention to.
// Looked up by exercise name, ignoring case. Custom exercises have none until one is
// written here.

export interface Guide {
  name: string;
  pattern: string;
  lead: string;
  tips: [string, string, string];
}

const LIST: Guide[] = [];
const g = (name: string, pattern: string, lead: string, tips: [string, string, string]) => LIST.push({ name, pattern, lead, tips });

// ---------- Legs ----------
g('ATG Split Squat', 'atg-split-squat', 'A knees-over-toes split squat that takes the front knee far past the toes to build the quads and glutes through their full range.', [
  'Keep the whole front foot flat, heel down, as the knee travels forward',
  'Sink until the back of the front thigh rests on the calf',
  'Hips square to the front, no twisting towards the front leg',
]);

// ---------- Chest ----------
g('Chest Press (Machine)', 'chest-press-machine', 'A seated press that trains the chest, with the front delts and triceps helping.', [
  'Set the seat so the handles line up with the middle of the chest',
  'Shoulder blades pinned back against the pad the whole rep',
  'Stop just short of locking the elbows, then lower slowly',
]);

// ---------- Shoulders ----------
g('Lateral Raise (Dumbbell)', 'lateral-raise', 'Raising the arms out to the side isolates the side delts, the part that gives the shoulders width.', [
  'Lead with the elbows and stop at shoulder height',
  'Slight bend in the elbows, kept the same throughout',
  'No shrugging or swinging; lower slower than you lift',
]);

// ---------- Back ----------
g('Lat Pulldown (Cable)', 'lat-pulldown', 'A vertical pull that builds the lats, with the biceps and upper back assisting.', [
  'Pull the bar to the top of the chest, not behind the neck',
  'Drive the elbows down to the sides; think elbows to back pockets',
  'Let the arms straighten fully at the top for a full lat stretch',
]);

export const GUIDES: Record<string, Guide> = Object.fromEntries(LIST.map((x) => [x.name.toLowerCase(), x]));

export function guideFor(name: string): Guide | undefined {
  return GUIDES[name.trim().toLowerCase()];
}
