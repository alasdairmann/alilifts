import { bodyPartsFor } from './catalog';
import type { BodyPart } from './model';

// How-to guides for the exercises in Alasdair's library: a diagram (a pose pattern in
// src/ui/figure/patterns.ts), one lead sentence and three things to pay attention to.
// Looked up by exercise name, ignoring case. Custom exercises have none until one is
// written here; to add one, add a line with g(...) and pick or add a pattern.

export interface Guide {
  name: string;
  pattern: string;
  lead: string;
  tips: [string, string, string];
}

/**
 * Muscles that help but are not in the exercise's own body parts, per diagram pattern.
 * They are shaded light red in the diagram and listed as helpers in the legend. Kept
 * apart from the catalog so the weekly volume counts only the main movers.
 */
export const ALSO: Record<string, BodyPart[]> = {
  'cable-press': ['Abs'],
  'push-up': ['Abs'],
  'decline-push-up': ['Abs'],
  'one-arm-push-up': ['Front Delts', 'Obliques'],
  'chest-fly': ['Front Delts'],
  'cable-crossover': ['Front Delts'],
  'shoulder-press-db-one': ['Side Delts', 'Obliques'],
  'lateral-raise': ['Traps'],
  'lateral-raise-cable': ['Traps'],
  'lateral-raise-machine': ['Traps'],
  'lateral-raise-band': ['Traps'],
  'lateral-raise-seated': ['Traps'],
  'upright-row': ['Front Delts', 'Biceps'],
  'upright-row-band': ['Front Delts', 'Biceps'],
  'face-pull': ['Traps'],
  'face-pull-band': ['Rotator Cuff', 'Traps'],
  'reverse-fly-db': ['Traps', 'Rotator Cuff'],
  'reverse-fly-machine': ['Traps', 'Rotator Cuff'],
  'band-pull-apart': ['Traps', 'Rotator Cuff'],
  'rotator-cuff': ['Rear Delts', 'Side Delts'],
  'lat-pulldown': ['Upper Back', 'Rear Delts', 'Forearms'],
  'lat-pulldown-band': ['Upper Back', 'Rear Delts', 'Forearms'],
  'pull-up': ['Upper Back', 'Rear Delts', 'Forearms', 'Abs'],
  'pull-up-assisted': ['Upper Back', 'Rear Delts', 'Forearms'],
  'seated-row-cable': ['Rear Delts', 'Forearms'],
  'row-machine': ['Rear Delts', 'Forearms'],
  'cable-row-standing': ['Rear Delts', 'Forearms', 'Abs'],
  'seated-row-band': ['Rear Delts', 'Forearms'],
  'bent-row-db': ['Rear Delts', 'Lower Back', 'Forearms'],
  'bent-row-band': ['Rear Delts', 'Lower Back', 'Forearms'],
  'one-arm-row': ['Rear Delts', 'Forearms'],
  't-bar-row': ['Rear Delts', 'Lower Back', 'Forearms'],
  'incline-row': ['Biceps', 'Forearms'],
  'inverted-row': ['Rear Delts', 'Abs', 'Glutes'],
  'floor-back-extension': ['Hamstrings', 'Upper Back'],
  'good-morning': ['Adductors'],
  rdl: ['Adductors', 'Forearms', 'Traps'],
  'rdl-cable': ['Adductors', 'Forearms'],
  'shrug-db': ['Forearms'],
  'shrug-bar': ['Forearms'],
  'shrug-smith': ['Forearms'],
  'shrug-cable': ['Forearms'],
  'curl-db': ['Forearms'],
  'curl-cable': ['Forearms'],
  'curl-machine': ['Forearms'],
  'incline-curl': ['Forearms'],
  'atg-split-squat': ['Hamstrings', 'Adductors', 'Calves'],
  lunge: ['Hamstrings', 'Adductors', 'Calves'],
  'pistol-squat': ['Hamstrings', 'Adductors', 'Calves', 'Abs'],
  'heel-elevated-squat': ['Glutes', 'Adductors'],
  'hack-squat': ['Adductors', 'Hamstrings'],
  'leg-press-45': ['Adductors', 'Hamstrings'],
  'leg-press-seated': ['Adductors', 'Hamstrings'],
  'leg-curl-lying': ['Calves'],
  'leg-curl-seated': ['Calves'],
  'band-leg-curl': ['Glutes'],
  'nordic-curl': ['Glutes', 'Calves'],
  'hamstring-walkout': ['Glutes', 'Lower Back'],
  'hip-thrust': ['Adductors'],
  'glute-bridge-machine': ['Adductors'],
  'glute-kickback': ['Hamstrings'],
  'hanging-leg-raise': ['Obliques', 'Quads', 'Forearms', 'Lats'],
  'captains-chair': ['Obliques'],
  'armrest-leg-raise': ['Obliques', 'Triceps'],
  'flat-leg-raise': ['Obliques'],
  'dragon-flag': ['Obliques', 'Lats', 'Glutes'],
  'crunch-machine': ['Obliques'],
  'floor-crunch': ['Abs'],
  woodchop: ['Front Delts', 'Lats'],
  windmill: ['Lats', 'Forearms'],
  'side-plank-dip': ['Abs', 'Glutes'],
};


const LIST: Guide[] = [];
const g = (name: string, pattern: string, lead: string, tips: [string, string, string]) => LIST.push({ name, pattern, lead, tips });

// ---------- Chest ----------
g('Chest Press (Machine)', 'chest-press-machine', 'A seated press that builds the chest, with the front delts and triceps helping.', [
  'Set the seat so the handles line up with the middle of the chest',
  'Keep the shoulder blades pinned back against the pad the whole rep',
  'Stop just short of locking the elbows, then lower slowly',
]);
g('Iso-Lateral Chest Press (Machine)', 'chest-press-machine', 'A chest press where each arm moves its own handle, so a weaker side cannot hide.', [
  'Handles level with the middle of the chest',
  'Push both sides evenly, or one at a time with the other held still',
  'Shoulder blades back and down; do not let the shoulders roll forward at the end',
]);
g('Kinesis Chest Press', 'cable-press', 'A standing cable press that trains the chest while the core keeps you steady.', [
  'Stagger the feet and brace, so the cables do not pull you backwards',
  'Press forward and slightly together, hands meeting in front of the chest',
  'Keep the ribs down; do not arch the lower back to finish the rep',
]);
g('Bench Press (Dumbbell)', 'bench-press-db', 'A flat dumbbell press for the chest, with the front delts and triceps assisting.', [
  'Feet flat, shoulder blades squeezed together into the bench',
  'Lower until the dumbbells are beside the chest, elbows about 45 degrees from the body',
  'Press up and slightly in, without clanking the dumbbells at the top',
]);
g('Incline Bench Press (Dumbbell)', 'incline-press-db', 'A press on an inclined bench that shifts the work towards the upper chest.', [
  'Bench at 30 to 45 degrees; steeper turns it into a shoulder press',
  'Lower the dumbbells to the upper chest with elbows slightly tucked',
  'Keep the shoulder blades pinned and the lower back on the pad',
]);
g('Push Up', 'push-up', 'The classic bodyweight press for the chest, front delts and triceps.', [
  'Body in one straight line from head to heels; squeeze the glutes',
  'Hands just outside the shoulders, elbows about 45 degrees from the body',
  'Lower until the chest nearly touches the floor, then push the floor away',
]);
g('Decline Push Up', 'decline-push-up', 'A push up with the feet raised, which puts more load on the upper chest and shoulders.', [
  'Keep the hips in line; do not let them pike up or sag',
  'Hands slightly wider than the shoulders',
  'Lower the forehead towards the floor in front of the hands, under control',
]);
g('One Handed Push Up', 'one-arm-push-up', 'A single-arm push up that trains the chest and triceps and demands strong anti-rotation from the core.', [
  'Feet wide for a stable base; the free hand behind the back',
  'Keep the shoulders and hips square to the floor, no twisting',
  'Hand under the chest, elbow close to the body as you lower',
]);
g('Chest Dip', 'dip', 'A dip with the torso leaned forward so the chest does most of the work, helped by the triceps.', [
  'Lean forward and let the elbows flare slightly',
  'Lower until the upper arms are about parallel to the floor, not deeper than is comfortable',
  'Keep the shoulders down away from the ears throughout',
]);
g('Very Wide Chest Dip', 'dip', 'A dip on wide bars that stretches and loads the chest more than a normal dip.', [
  'Go slower and shallower than a normal dip; wide bars stress the shoulder',
  'Lean forward with the chest proud',
  'Stop if you feel it at the front of the shoulder rather than in the chest',
]);
g('Chest Fly', 'chest-fly', 'A machine fly that isolates the chest by bringing the arms together in a hugging arc.', [
  'Slight, fixed bend in the elbows; do not turn it into a press',
  'Squeeze the handles together in front of the chest for a second',
  'Control the way back and stop when you feel a stretch, not pain',
]);
g('Cable Crossover', 'cable-crossover', 'A standing cable fly from high pulleys that works the chest, especially the lower fibres.', [
  'Step forward into a split stance with a slight forward lean',
  'Sweep the hands down and together, crossing them slightly at the bottom',
  'Keep the elbows softly bent and the shoulders down',
]);

// ---------- Shoulders ----------
g('Shoulder Press (Machine)', 'shoulder-press-machine', 'A seated overhead press for the front and side delts, with the triceps helping.', [
  'Seat height so the handles start at about shoulder level',
  'Keep the back against the pad; no arching to finish the rep',
  'Press to just short of lockout, lower until the hands are near the shoulders',
]);
g('Shoulder Press (Plate Loaded)', 'shoulder-press-machine', 'A plate-loaded overhead press for the front and side delts and the triceps.', [
  'Start with the handles at shoulder level and the back against the pad',
  'Press up in the machine path without shrugging the shoulders',
  'Lower slowly; do not let the weight stack bounce at the bottom',
]);
g('One Arm Dumbbell Shoulder Press', 'shoulder-press-db-one', 'A single-arm overhead press that trains the front delt and triceps and challenges the core.', [
  'Brace hard so the torso does not lean away from the weight',
  'Start with the dumbbell at shoulder height, palm forward or slightly in',
  'Press straight up, finishing with the bicep near the ear',
]);
g('Arnold Press (Dumbbell)', 'arnold-press', 'A shoulder press that starts palms-in and rotates out as you press, hitting the front and side delts.', [
  'Start with the dumbbells in front of the face, palms facing you',
  'Rotate the palms forward as the elbows move out and up',
  'Reverse the rotation smoothly on the way down',
]);
g('Lateral Raise (Dumbbell)', 'lateral-raise', 'Raising the arms out to the side isolates the side delts, the part that gives the shoulders width.', [
  'Lead with the elbows and stop at shoulder height',
  'Slight bend in the elbows, kept the same throughout',
  'No shrugging or swinging; lower slower than you lift',
]);
g('Lateral Raise (Cable)', 'lateral-raise-cable', 'A one-arm lateral raise from a low pulley, which keeps tension on the side delt at the bottom.', [
  'Stand side-on with the cable crossing in front of the body',
  'Raise out to the side to shoulder height, leading with the elbow',
  'Keep the torso still; do not lean away to cheat the weight up',
]);
g('Lateral Raise (Machine)', 'lateral-raise-machine', 'A seated machine raise for the side delts, with pads on the upper arms.', [
  'Line the shoulder up with the machine pivot',
  'Push through the elbows, not the hands',
  'Stop at shoulder height and keep the shoulders down',
]);
g('Lateral Raise (Band)', 'lateral-raise-band', 'A lateral raise against a band under the feet, heaviest at the top where the side delts are strongest.', [
  'Stand on the middle of the band so both sides are even',
  'Raise to shoulder height with a soft bend in the elbows',
  'Lower slowly against the band, do not let it snap you down',
]);
g('Max Band Lateral Raise', 'lateral-raise-band', 'A lateral raise against a heavy band, working the side delts hardest at the top.', [
  'Stand on the band with feet hip-width for even tension',
  'Lift out to the sides, elbows leading, to shoulder height',
  'Keep the traps relaxed; the shoulders should not rise to the ears',
]);
g('Chair Lateral Raise', 'lateral-raise-seated', 'A seated lateral raise, which takes leg drive out of it so the side delts do all the work.', [
  'Sit tall without leaning back against the chair',
  'Raise to shoulder height with a soft bend in the elbows',
  'Pause at the top, then lower slowly',
]);
g('Upright Row (Cable)', 'upright-row', 'A pull up the front of the body that trains the side delts and upper traps.', [
  'Pull with the elbows leading, keeping them above the hands',
  'Stop when the elbows reach shoulder height; higher pinches the shoulder',
  'Use a grip at least shoulder-width',
]);
g('Standing Vertical Row (Band)', 'upright-row-band', 'A band upright row for the side delts and upper traps.', [
  'Stand on the band with feet hip-width',
  'Lead with the elbows and stop at shoulder height',
  'Keep the wrists straight and the band close to the body',
]);
g('Face Pull (Cable)', 'face-pull', 'A rope pull to the face that trains the rear delts, upper back and rotator cuff, good for shoulder health.', [
  'Set the pulley at about head height and pull towards the forehead',
  'Pull the rope apart and finish with the hands beside the ears, thumbs back',
  'Keep the elbows high and squeeze the shoulder blades',
]);
g('Max Band Face Pull', 'face-pull-band', 'A band face pull for the rear delts and upper back.', [
  'Anchor the band at about head height',
  'Pull towards the face with elbows high, hands finishing beside the ears',
  'Pause and squeeze the shoulder blades before returning',
]);
g('Reverse Fly (Dumbbell)', 'reverse-fly-db', 'A bent-over fly that isolates the rear delts and upper back.', [
  'Hinge forward with a flat back until the torso is close to horizontal',
  'Raise the arms out to the sides with a soft bend in the elbows',
  'Think of moving the hands wide rather than squeezing the shoulder blades hard',
]);
g('Reverse Fly (Machine)', 'reverse-fly-machine', 'A seated reverse fly on the pec deck that isolates the rear delts.', [
  'Chest against the pad, handles at shoulder height',
  'Sweep the arms back in a wide arc, elbows slightly bent',
  'Stop when the arms are in line with the body; going further shifts it to the traps',
]);
g('Band Pull Apart', 'band-pull-apart', 'Pulling a band apart in front of the chest trains the rear delts and upper back.', [
  'Arms straight in front at shoulder height, hands shoulder-width',
  'Pull the band apart until it touches the chest',
  'Keep the ribs down; do not arch back to finish',
]);
g('Rotator Cuff Dumbbell Raise', 'rotator-cuff', 'Standing with your back against a wall, elbows out at shoulder height, rotating the dumbbells from pointing forward to pointing up strengthens the rotator cuff behind the shoulder.', [
  'Back, head and upper arms against the wall the whole time',
  'Elbows stay at shoulder height and bent at 90 degrees; only the forearms rotate',
  'Go light and slow, and stop if the front of the shoulder pinches',
]);

// ---------- Back ----------
g('Lat Pulldown (Cable)', 'lat-pulldown', 'A vertical pull that builds the lats, with the biceps and upper back assisting.', [
  'Pull the bar to the top of the chest, not behind the neck',
  'Drive the elbows down to the sides; think elbows to back pockets',
  'Let the arms straighten fully at the top for a full lat stretch',
]);
g('Lat Pulldown (Machine)', 'lat-pulldown', 'A machine pulldown for the lats, with the biceps assisting.', [
  'Thighs snug under the pad so you do not lift off the seat',
  'Pull the elbows down and back towards the hips',
  'Control the return until the arms are straight',
]);
g('Lat Pulldown - Underhand (Band)', 'lat-pulldown-band', 'An underhand band pulldown that trains the lats with more biceps involvement.', [
  'Anchor the band high and kneel or stand far enough back for tension',
  'Palms facing you; pull the elbows down to the ribs',
  'Keep the chest up and avoid rocking back',
]);
g('Max Band Pull Down', 'lat-pulldown-band', 'A band pulldown for the lats.', [
  'Anchor the band high and start with arms fully extended',
  'Pull the elbows down and back, squeezing the lats at the bottom',
  'Return slowly so the band does not yank the arms up',
]);
g('Pull Up', 'pull-up', 'Pulling your bodyweight up to a bar, one of the best lat and upper back builders, with the biceps helping.', [
  'Start from a dead hang with the shoulders engaged, not shrugged',
  'Pull the chest towards the bar, chin over it at the top',
  'No kipping or swinging; lower all the way under control',
]);
g('Pull Up (Assisted)', 'pull-up-assisted', 'A pull up with a pad or band taking part of your weight, for the lats and biceps.', [
  'Use the least assistance that still lets you hit your reps',
  'Full range: arms straight at the bottom, chin over the bar at the top',
  'Keep the body still on the pad and pull the elbows down',
]);
g('Door Frame Pull Up', 'pull-up', 'A pull up on a door frame bar, training the lats and biceps.', [
  'Check the bar is secure before putting full weight on it',
  'Bend the knees so the feet clear the floor',
  'Pull the chest up to the bar and lower fully',
]);
g('Seated Row (Cable)', 'seated-row-cable', 'A seated cable row for the lats and mid back, with the biceps assisting.', [
  'Sit tall with a slight bend in the knees',
  'Pull the handle to the belly, elbows close to the body',
  'Let the shoulders reach forward at the start, but do not round the lower back',
]);
g('Seated Row (Machine)', 'row-machine', 'A chest-supported machine row for the lats and upper back.', [
  'Chest against the pad so the lower back stays out of it',
  'Pull the elbows back past the torso and squeeze the shoulder blades',
  'Let the arms straighten fully on the way back',
]);
g('Iso-Lateral Row (Machine)', 'row-machine', 'A machine row with independent handles, for the lats and upper back one side at a time.', [
  'Chest on the pad, handles at arm length',
  'Drive each elbow back and slightly down towards the hip',
  'Match the range on both sides',
]);
g('Kinesis Row', 'cable-row-standing', 'A standing cable row that trains the lats and upper back while the core stabilises.', [
  'Stagger the feet and brace so the cable does not pull you forward',
  'Pull the handles to the lower ribs with elbows close',
  'Keep the torso still; do not lean back to finish the rep',
]);
g('Max Band Row', 'seated-row-band', 'A seated band row for the lats and mid back.', [
  'Loop the band around the feet and sit tall',
  'Row to the belly with the elbows tucked',
  'Squeeze the shoulder blades together at the end',
]);
g('Bent Over Row (Dumbbell)', 'bent-row-db', 'A hinged two-dumbbell row for the lats and upper back.', [
  'Hinge to about 45 degrees with a flat back and soft knees',
  'Row the dumbbells towards the hips, not the chest',
  'Keep the torso angle fixed; no jerking up',
]);
g('Bent Over Row (Band)', 'bent-row-band', 'A bent-over row against a band under the feet, for the lats and upper back.', [
  'Stand on the band and hinge with a flat back',
  'Pull the elbows back towards the hips',
  'Pause at the top where the band is tightest',
]);
g('Bent Over One Arm Row (Dumbbell)', 'one-arm-row', 'A supported one-arm row that lets you go heavy on the lats with little lower back strain.', [
  'Hand and knee on the bench, back flat and parallel to the floor',
  'Pull the dumbbell towards the hip, elbow close to the body',
  'Do not twist the torso open to lift the weight',
]);
g('T Bar Row', 't-bar-row', 'A heavy bent-over row on a landmine bar for the lats and the whole upper back.', [
  'Hinge with a flat back, chest over the bar',
  'Pull the handle to the lower chest, elbows back',
  'Keep the hips still; the legs do not help',
]);
g('Incline Row (Dumbbell)', 'incline-row', 'A chest-supported row on an incline bench that isolates the upper back and lats.', [
  'Chest on the pad, feet planted',
  'Row the dumbbells back with elbows out to about 45 degrees',
  'Keep the chest on the pad; do not lift off to finish',
]);
g('Chair Body Row', 'inverted-row', 'An inverted row under a sturdy chair or table, a bodyweight pull for the lats and upper back.', [
  'Make sure the chair or table cannot tip before you pull',
  'Body straight from shoulders to heels, glutes tight',
  'Pull the chest to the edge and lower all the way',
]);
g('Back Extension', 'back-extension', 'A hip hinge on the 45 degree bench that trains the lower back, glutes and hamstrings.', [
  'Pad just below the hip bones so the hips can bend',
  'Lower with a neutral spine, then rise until the body is in a straight line',
  'Do not hyperextend at the top',
]);
g('Floor Back Extensions', 'floor-back-extension', 'Lying face down and lifting the chest strengthens the lower back and glutes.', [
  'Lift the chest just a few centimetres; height is not the goal',
  'Squeeze the glutes and keep the neck in line, eyes on the floor',
  'Pause at the top, lower slowly',
]);
g('Good Morning (Barbell)', 'good-morning', 'A barbell hip hinge that loads the hamstrings, lower back and glutes.', [
  'Bar on the upper back, knees soft and fixed',
  'Push the hips back with a flat back until you feel the hamstrings stretch',
  'Go light; stop before the lower back rounds',
]);
g('Romanian Deadlift (Dumbbell)', 'rdl', 'A hip hinge with dumbbells that builds the hamstrings and glutes.', [
  'Push the hips back, keeping the dumbbells close to the legs',
  'Flat back and soft knees; lower until the hamstrings are stretched',
  'Squeeze the glutes to stand up, without leaning back at the top',
]);
g('Kinesis Romanian Deadlift', 'rdl-cable', 'A cable Romanian deadlift for the hamstrings and glutes, with constant tension.', [
  'Hinge at the hips with a flat back and soft knees',
  'Keep the handle close to the body throughout',
  'Drive the hips forward to stand tall',
]);
g('Shrug (Dumbbell)', 'shrug-db', 'Lifting the shoulders straight up towards the ears builds the upper traps.', [
  'Lift straight up; do not roll the shoulders',
  'Pause for a second at the top',
  'Arms stay straight; it is not a row',
]);
g('Shrug (Barbell)', 'shrug-bar', 'A barbell shrug for the upper traps.', [
  'Hold the bar just outside the thighs',
  'Shrug straight up and hold briefly at the top',
  'Lower all the way for a full stretch',
]);
g('Shrug (Smith Machine)', 'shrug-smith', 'A Smith machine shrug for the upper traps, on a fixed path.', [
  'Stand close so the bar runs up the front of the thighs',
  'Shrug straight up, pause, lower fully',
  'Keep the neck neutral; do not jut the chin forward',
]);
g('Shrug (Cable)', 'shrug-cable', 'A cable shrug that keeps tension on the upper traps through the whole range.', [
  'Stand between the low pulleys or hold a bar from one',
  'Shrug straight up towards the ears',
  'Pause at the top and lower slowly',
]);

// ---------- Arms ----------
g('Bicep Curl (Dumbbell)', 'curl-db', 'The standard curl for the biceps.', [
  'Elbows stay pinned to the sides',
  'Turn the palms up as you lift and squeeze at the top',
  'No swinging the body; lower slowly to straight arms',
]);
g('Bicep Curl (Cable)', 'curl-cable', 'A cable curl that keeps tension on the biceps at the bottom of the rep.', [
  'Stand close to the low pulley with the elbows by your sides',
  'Curl up without the elbows drifting forward',
  'Lower until the arms are fully straight',
]);
g('Bicep Curl (Machine)', 'curl-machine', 'A preacher-style machine curl that isolates the biceps.', [
  'Armpits snug to the pad, elbows lined up with the pivot',
  'Curl up and squeeze, without lifting the elbows off the pad',
  'Lower under control almost to straight arms',
]);
g('Chair Bicep Curl', 'curl-machine', 'A seated curl with the arms braced, which stops any swing so the biceps do all the work.', [
  'Brace the back of the upper arm on the support',
  'Curl up and squeeze the biceps',
  'Lower slowly to nearly straight',
]);
g('Hammer Curl (Dumbbell)', 'curl-db', 'A neutral-grip curl that trains the biceps and the brachioradialis in the forearm.', [
  'Palms face each other throughout',
  'Elbows stay by the sides',
  'Lift to the shoulder and lower slowly',
]);
g('Hammer Curl (Band)', 'curl-band', 'A neutral-grip band curl for the biceps and forearms.', [
  'Stand on the band, thumbs pointing up',
  'Keep the elbows pinned and curl to the shoulders',
  'Control the band on the way down',
]);
g('Incline Curl (Dumbbell)', 'incline-curl', 'A curl lying back on an incline bench, which stretches the biceps and works the long head hard.', [
  'Bench at about 45 to 60 degrees, arms hanging straight down',
  'Keep the elbows back; do not let them swing forward',
  'Go lighter than a standing curl and use the full stretch',
]);
g('Triceps Extension (Dumbbell)', 'triceps-overhead', 'An overhead extension holding one dumbbell in both hands, stretching and building the triceps, especially the long head.', [
  'Elbows point up and stay close to the head',
  'Lower the dumbbell behind the head until the forearms pass parallel',
  'Keep the ribs down; do not arch the back',
]);
g('One Arm Dumbbell Tricep Extension', 'triceps-overhead-one', 'A single-arm overhead extension for the triceps.', [
  'Support the working elbow with the other hand if needed',
  'Lower behind the head with the elbow pointing to the ceiling',
  'Straighten fully without the elbow flaring out',
]);
g('Triceps Extension (Cable)', 'triceps-overhead-cable', 'An overhead cable extension facing away from the stack, for the triceps long head.', [
  'Lean forward with a split stance, elbows by the ears',
  'Straighten the arms forward and up without moving the elbows',
  'Let the hands come back behind the head for a deep stretch',
]);
g('Triceps Extension (Band)', 'triceps-overhead-band', 'An overhead band extension for the triceps.', [
  'Anchor the band under the back foot',
  'Elbows by the ears; only the forearms move',
  'Lock out at the top and return slowly',
]);
g('Triceps Extension (Machine)', 'triceps-machine', 'A seated machine extension that isolates the triceps.', [
  'Line the elbows up with the machine pivot',
  'Push until the arms are straight and squeeze',
  'Keep the upper arms on the pad throughout',
]);
g('Triceps Extension', 'triceps-machine', 'A seated triceps extension machine for the triceps.', [
  'Elbows on the pad and in line with the pivot',
  'Extend fully and squeeze the triceps',
  'Let the handles come back slowly',
]);
g('Triceps Pushdown (Cable - Straight Bar)', 'pushdown', 'A cable pushdown with a straight bar for the triceps.', [
  'Elbows pinned at the sides; only the forearms move',
  'Push down until the arms are straight',
  'Let the bar rise to about chest height, no higher',
]);
g('Forearm Curl', 'wrist-curl', 'A wrist curl that builds the forearm flexors and grip.', [
  'Forearms supported, wrists just past the edge',
  'Let the hand roll down, then curl the wrist as high as it goes',
  'Slow and controlled; no bouncing',
]);
g('Dumbbell Bent Over Forearm Curl (Regular)', 'wrist-curl', 'A palms-up wrist curl with the forearm supported, for the forearm flexors.', [
  'Rest the forearm on the thigh or bench, palm up',
  'Curl only at the wrist; the forearm stays down',
  'Use the full range: low stretch, high squeeze',
]);
g('Dumbbell Bent Over Forearm Curl (Reverse)', 'wrist-curl', 'A palms-down wrist curl that trains the forearm extensors on the back of the forearm.', [
  'Palm down, forearm supported',
  'Lift the back of the hand towards the ceiling',
  'Go lighter than the palms-up version',
]);
g('Dumbbell Bent Over Forearm Curl (2 Sides)', 'wrist-curl', 'A wrist curl done both palms-up and palms-down, for the front and back of the forearms.', [
  'Keep the forearm supported and still',
  'Move only at the wrist, through the full range',
  'Match the reps on both grips',
]);

// ---------- Legs ----------
g('ATG Split Squat', 'atg-split-squat', 'A knees-over-toes split squat that takes the front knee far past the toes to build the quads and glutes through their full range.', [
  'Keep the whole front foot flat, heel down, as the knee travels forward',
  'Sink until the back of the front thigh rests on the calf',
  'Hips square to the front, no twisting towards the front leg',
]);
g('Atg Split Squat Lunge', 'atg-split-squat', 'A deep knees-over-toes split squat for the quads and glutes.', [
  'Front heel stays flat as the knee drives past the toes',
  'Back knee drops towards the floor; go as low as you can control',
  'Stay tall with the hips square',
]);
g('Lunge (Dumbbell)', 'lunge', 'A dumbbell lunge for the quads and glutes.', [
  'Step long enough that both knees reach about 90 degrees',
  'Front heel down; push through it to come up',
  'Torso upright, back knee just above the floor',
]);
g('Pistol Squat', 'pistol-squat', 'A single-leg squat to full depth that needs strength, balance and mobility in the quads and glutes.', [
  'Free leg straight out in front, arms forward for balance',
  'Keep the standing heel on the floor all the way down',
  'Knee tracks over the toes, not caving inward',
]);
g('Slanted Board Squat', 'heel-elevated-squat', 'A squat with the heels raised on a slant board, which lets the knees travel forward to focus on the quads.', [
  'Heels on the high end, feet about hip-width',
  'Sink straight down with the torso upright and knees forward',
  'Full depth; drive up through the whole foot',
]);
g('Hack Squat', 'hack-squat', 'A machine squat with the back on a sled that targets the quads.', [
  'Feet mid-platform, shoulder-width',
  'Lower until the thighs are at least parallel, back flat on the pad',
  'Do not lock the knees hard at the top',
]);
g('Leg Press', 'leg-press-45', 'A sled leg press for the quads and glutes.', [
  'Feet shoulder-width in the middle of the platform',
  'Lower until the knees are near the chest without the lower back lifting off',
  'Push through the heels and do not lock the knees at the top',
]);
g('Seated Leg Press (Machine)', 'leg-press-seated', 'A seated leg press for the quads and glutes.', [
  'Back and hips flat against the seat',
  'Bring the knees towards the chest, then press out',
  'Stop just short of locking the knees',
]);
g('Calf Press on Seated Leg Press', 'calf-press', 'Calf raises done on the leg press platform, for the calves.', [
  'Balls of the feet on the bottom edge of the platform, knees straight but soft',
  'Let the heels drop for a full stretch, then press as far as you can',
  'Pause at the top; no bouncing',
]);
g('Leg Extension (Machine)', 'leg-extension', 'A machine extension that isolates the quads.', [
  'Knee lined up with the machine pivot, pad just above the ankle',
  'Straighten the legs fully and squeeze for a second',
  'Lower slowly; do not let the stack slam',
]);
g('Lied Back Leg Extension (Machine)', 'leg-extension-reclined', 'A leg extension with the back reclined, which stretches the rectus femoris for more quad work.', [
  'Recline the seat and line the knee up with the pivot',
  'Extend fully and hold the squeeze',
  'Keep the hips down on the seat',
]);
g('Lying Leg Curl (Machine)', 'leg-curl-lying', 'A face-down machine curl that isolates the hamstrings.', [
  'Knees just off the end of the pad, pad above the heels',
  'Keep the hips pressed into the bench as you curl',
  'Curl the heels to the glutes and lower slowly',
]);
g('Seated Leg Curl (Machine)', 'leg-curl-seated', 'A seated machine curl that works the hamstrings from a stretched hip position.', [
  'Thigh pad locked down firmly above the knees',
  'Knee lined up with the pivot',
  'Curl down fully, then let the legs come back slowly',
]);
g('Band Straight Leg Curl', 'band-leg-curl', 'A straight-leg kick back against a band, for the hamstrings and glutes.', [
  'Keep the working leg straight',
  'Move from the hip, not the lower back',
  'Hold onto something for balance',
]);
g('Hamstring Extension (Band)', 'band-leg-curl', 'A band hip extension that trains the hamstrings and glutes.', [
  'Band around the ankle, anchored low in front',
  'Swing the leg back from the hip with the knee nearly straight',
  'Squeeze at the end without arching the back',
]);
g('Nordic Curl (Assisted)', 'nordic-curl', 'A kneeling eccentric curl that builds very strong hamstrings, assisted so you can control the way down.', [
  'Ankles locked under something solid, hips straight',
  'Lower as slowly as you can, keeping a straight line from knees to head',
  'Use the hands or band to push back up',
]);
g('Hamstring Walkout', 'hamstring-walkout', 'From a glute bridge, walking the feet out and back trains the hamstrings.', [
  'Keep the hips lifted the whole time',
  'Small steps out until the legs are nearly straight',
  'Walk back in before the hips sag',
]);
g('Hip Thrust (Barbell)', 'hip-thrust', 'A barbell hip thrust with the upper back on a bench, one of the best glute builders.', [
  'Bench just below the shoulder blades, bar over the hip crease with a pad',
  'Drive through the heels until the body is flat from shoulders to knees',
  'Tuck the chin and ribs; do not arch the lower back at the top',
]);
g('Glute Bridge', 'glute-bridge-machine', 'A machine bridge that loads the glutes, with the hamstrings helping.', [
  'Feet flat, shins vertical at the top',
  'Squeeze the glutes to lift; finish with a straight line from shoulders to knees',
  'Pause at the top and keep the ribs down',
]);
g('Glute Kickback (Machine)', 'glute-kickback', 'A machine kickback that isolates the glutes.', [
  'Brace the torso and keep the hips square',
  'Push back through the heel until the hip is fully extended',
  'Do not arch the lower back to get extra range',
]);
g('Standing Calf Raise (Machine)', 'calf-raise-machine', 'A standing machine calf raise for the calves.', [
  'Balls of the feet on the edge, knees straight but not locked',
  'Lower the heels for a deep stretch',
  'Rise as high as possible and pause',
]);
g('Standing Calf Raise (Dumbbell)', 'calf-raise-db', 'A calf raise holding dumbbells, for the calves.', [
  'Stand on a step if you can for a bigger stretch',
  'Rise straight up onto the big toe, not rolling out',
  'Pause top and bottom',
]);
g('Standing Calf Raise (Barbell)', 'calf-raise-barbell', 'A calf raise with a barbell on the back, for the calves.', [
  'Bar on the upper back, core braced',
  'Rise high onto the balls of the feet',
  'Lower slowly under control',
]);
g('Standing Calf Raise (Smith Machine)', 'calf-raise-smith', 'A Smith machine calf raise, a stable way to load the calves heavily.', [
  'Balls of the feet on a plate or step under the bar',
  'Full stretch at the bottom, full squeeze at the top',
  'Keep the knees straight but soft',
]);
g('Standing Calf Raise (Bodyweight)', 'calf-raise-bodyweight', 'A bodyweight calf raise for the calves.', [
  'Use a step for a full range',
  'Rise high and pause for a second',
  'Go slow on the way down; one leg at a time when it gets easy',
]);
g('Seated Calf Raise (Dumbbell)', 'seated-calf-db', 'A seated calf raise with a dumbbell on the knee, which targets the soleus under the calf.', [
  'Balls of the feet on a raised edge, dumbbell on the knee',
  'Drop the heels as low as you can',
  'Push up high and hold',
]);
g('Seated Calf Raise (Plate Loaded)', 'seated-calf-machine', 'A seated calf raise machine that targets the soleus.', [
  'Pad snug on the lower thighs, balls of the feet on the platform',
  'Lower the heels fully for a stretch',
  'Pause at the top; no bouncing',
]);
g('Tibialis Raise', 'tibialis-raise', 'Lifting the toes with the back against a wall trains the tibialis at the front of the shin, good for knee and ankle health.', [
  'Back on the wall, heels about a foot out',
  'Pull the toes up as high as they go',
  'Lower slowly; walk the feet further out to make it harder',
]);

// ---------- Core ----------
g('Hanging Leg Raise', 'hanging-leg-raise', 'Raising the legs while hanging from a bar trains the abs and hip flexors.', [
  'Start from a still hang; no swinging',
  'Curl the pelvis up at the top, not just the legs',
  'Lower slowly without letting the body swing',
]);
g('Dip Stand Leg Raise', 'captains-chair', "A leg raise supported on the forearms in a captain's chair, for the abs.", [
  'Back against the pad, shoulders down',
  'Bring the knees up towards the chest and tilt the pelvis',
  'Lower slowly to straight legs',
]);
g('Armrest Leg Raise', 'armrest-leg-raise', 'A leg raise supported on the armrests of a chair, for the abs.', [
  'Make sure the chair is stable before taking your weight',
  'Lock the arms and keep the shoulders down',
  'Lift the knees towards the chest and lower slowly',
]);
g('Flat Leg Raise', 'flat-leg-raise', 'Lying leg raises for the lower abs.', [
  'Press the lower back into the floor the whole time',
  'Raise straight legs to vertical',
  'Lower slowly and stop before the back lifts off',
]);
g('Dragonflag', 'dragon-flag', 'An advanced move where the body stays rigid from the shoulders down while it lowers and lifts, hammering the abs.', [
  'Grip the bench behind the head; only the upper back stays on it',
  'Keep a straight line from shoulders to toes, no bending at the hips',
  'Lower as slowly as you can control',
]);
g('Dragonfly', 'dragon-flag', 'A dragon flag with straight legs: the body stays rigid from the shoulders down as it lowers and lifts, for the abs.', [
  'Only the upper back stays on the bench; grip firmly behind the head',
  'Legs straight and together, no bend at the hips or knees',
  'Lower slowly and stop before the lower back touches',
]);
g('Crunch (Machine)', 'crunch-machine', 'A machine crunch for the abs.', [
  'Curl the ribs towards the hips; do not pull with the arms',
  'Exhale hard at the bottom of the crunch',
  'Return slowly to a full stretch',
]);
g('Cross Body Crunch', 'cross-crunch', 'A crunch bringing one elbow to the opposite knee, for the abs and obliques.', [
  'Rotate from the ribs, not by yanking the neck',
  'Bring the knee in to meet the elbow',
  'Alternate sides and keep the lower back down',
]);
g('Oblique Crunch', 'floor-crunch', 'A crunch with a twist that targets the obliques.', [
  'Hands light behind the head; do not pull on it',
  'Lift and rotate the shoulder towards the opposite hip',
  'Short range is fine; focus on the squeeze at the side',
]);
g('Cable Woodchop', 'woodchop', 'A diagonal cable chop from high to low that trains the obliques and abs in rotation.', [
  'Rotate through the trunk with the arms mostly straight',
  'Pivot the back foot so the hips can turn',
  'Control the return; do not let the cable whip you back',
]);
g('Windmill', 'windmill', 'Hanging windshield wipers in a full circle: straight legs raised and traced round in a big circle, for the obliques and abs.', [
  'Legs straight and together; draw the biggest circle you can control',
  'Keep the shoulders engaged so the body does not swing',
  'Alternate the direction each set',
]);
g('Side Plank Hip Dip', 'side-plank-dip', 'A side plank with the hips dipping and lifting, for the obliques.', [
  'Elbow under the shoulder, body in a straight line',
  'Lower the hips towards the floor, then lift higher than the start',
  'Do not let the top hip roll forward',
]);
g('Neck Routine', 'neck-routine', 'Controlled neck flexion and extension that strengthens the neck muscles.', [
  'Move slowly through a comfortable range only',
  'Keep the shoulders still; only the head moves',
  'Start light; neck muscles tire quickly',
]);

// ---------- Cardio ----------
g('Running (Treadmill)', 'running', 'Treadmill running for cardio fitness.', [
  'Land under the hips, not out in front',
  'Quick, light steps; aim for around 170 to 180 per minute',
  'Relaxed shoulders and a slight forward lean',
]);

export const GUIDES: Record<string, Guide> = Object.fromEntries(LIST.map((x) => [x.name.toLowerCase(), x]));

export function guideFor(name: string): Guide | undefined {
  return GUIDES[name.trim().toLowerCase()];
}

/**
 * The muscles a pattern's animation shades, main mover first: the catalog body parts of the
 * first exercise that uses the pattern, then its helpers from ALSO. The renderer and the
 * legend both read this, so they always agree.
 */
export function diagramMuscles(pattern: string): BodyPart[] {
  const first = LIST.find((x) => x.pattern === pattern);
  const own = first ? bodyPartsFor(first.name) : [];
  return [...own, ...(ALSO[pattern] ?? []).filter((p) => !own.includes(p))];
}
