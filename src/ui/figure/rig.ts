// A 2D posable anatomy figure for the exercise guides: a grey "textbook" body with
// its muscles drawn as separate shapes, so any of them can be coloured orange.
//
// Two rigs share the drawing code:
//  - side: the figure faces right (+x). Limb angles are degrees from hanging straight
//    down, positive = swung forward. Torso angle is the lean from upright, positive =
//    forward. The near (camera-side) limbs are drawn last, the far ones first and darker.
//  - front / back: the figure faces the viewer (or away). Limb angles are degrees from
//    straight down, positive = out to the side. `su`/`sf` shorten a segment to suggest it
//    pointing at the camera.
// Every segment is drawn in its own frame: origin at the joint, +y towards the next joint.

import type { BodyPart } from '../../shared/model';

export type Pt = [number, number];

export interface Shape {
  d: string;
  m?: BodyPart; // muscle shown in orange when targeted
  line?: boolean; // detail stroke only
}

// ---------- side view geometry (+x = front of the body) ----------

const TORSO_LEN = 49; // hip joint to shoulder joint
const NECK_Y = -55;
export const SEG = { upper: 30, fore: 26, thigh: 44, shin: 42 };

const SIDE_TORSO: Shape[] = [
  { d: 'M10,4 C12,-6 12,-14 11.5,-20 C12,-27 14,-33 14,-40 C14,-47 11,-52 6,-55 L-5,-55 C-9,-53 -12,-48 -12.5,-43 C-13,-36 -11,-28 -9,-21 C-9,-15 -12,-9 -13.5,-3 C-15,3 -13,9 -8,11 L4,10 C7,9 9,7 10,4 Z' },
  { d: 'M-4,-55 C-7,-53 -10,-50 -12,-46 C-9,-44 -6,-44 -3,-45 C-1,-48 0,-52 1,-55 Z', m: 'Traps' },
  { d: 'M-12.2,-44 C-12.6,-39 -12,-34 -11,-30 L-5,-33 C-4.5,-37 -4.5,-41 -4,-45 Z', m: 'Upper Back' },
  { d: 'M-11.8,-45 C-9,-46 -6,-46 -3,-45 L-4,-39 C-7,-38.5 -10,-39 -12,-40 Z', m: 'Rotator Cuff' },
  { d: 'M-10.8,-30 C-8,-34 -2,-38 3,-37 C3,-30 0,-22 -3,-14 C-5,-16 -7,-18 -9,-21 C-10,-24 -10.6,-27 -10.8,-30 Z', m: 'Lats' },
  { d: 'M-9.2,-25 C-8.6,-20 -9.4,-15 -11,-10 L-7.5,-9 C-6,-14 -5.5,-19 -5.6,-25 Z', m: 'Lower Back' },
  { d: 'M13.6,-33 C14.4,-39 13.5,-46 9,-50 C6,-50 3.5,-48 2.5,-45 C3,-40 5,-35 7,-32 C9,-31.5 11.5,-32 13.6,-33 Z', m: 'Chest' },
  { d: 'M11.8,-30 C11.6,-24 11.8,-17 11.6,-10 C11,-4 10.6,1 9.6,4 L6.5,4 C7.4,-3 7.6,-12 7.4,-20 C7.3,-24 7.2,-27 7,-30 Z', m: 'Abs' },
  { d: 'M7.6,-12 L11.7,-12 M7.5,-20 L11.6,-20 M7.2,-26 L11.7,-26', line: true },
  { d: 'M6.6,-31 C7.6,-24 7.6,-14 6.4,-4 C4,-3 1,-3 -2,-4 C-2,-12 -1,-20 1,-30 C3,-31 5,-31 6.6,-31 Z', m: 'Obliques' },
  { d: 'M-12.5,-8 C-14.6,-2 -14.2,5 -10,9.5 C-6,10.5 -3,9 -2,6 C-2,0 -3,-6 -5,-11 C-8,-12 -10.5,-11 -12.5,-8 Z', m: 'Glutes' },
];

const SIDE_HEAD: Shape[] = [
  { d: 'M-4.5,2 L-4,-9 L4.5,-9 L5,2 Z' },
  { d: 'M4.8,1 L-1.5,-9.5 L1.5,-9.5 L5.2,-3 Z', m: 'Neck' },
  { d: 'M-3.8,0 L-3.6,-8 L-1,-9 L-1.6,-1 Z', m: 'Neck' },
  { d: 'M-7.6,-12 C-10.5,-22 -4,-30.5 3.5,-29.5 C9,-28.5 11,-24 10.6,-19.5 L12,-15.5 L10.5,-14.8 C10.8,-12 10.4,-9.5 8,-8.5 L5,-8.2 C3,-6.5 -1,-6.5 -4,-7.5 C-6,-8.5 -7,-10 -7.6,-12 Z' },
  { d: 'M-1.2,-19 C-2.6,-19 -2.8,-15 -1.2,-14.6', line: true },
];

const SIDE_UPPER: Shape[] = [
  { d: 'M-7,-3 C-8.5,-9 -3,-10.5 1,-10 C6,-9.5 8,-6 7,-1 C6,6 5.4,14 5,22 C4.8,27 4,30 3,31.5 L-4,31.5 C-5.2,26 -6,18 -6.3,10 C-6.6,6 -7.6,1 -7,-3 Z' },
  { d: 'M1,-10 C5.5,-9.6 8,-6 7,-1 C6.3,4 4,9 1,14 C0.4,6 0.4,-2 1,-10 Z', m: 'Front Delts' },
  { d: 'M-3.2,-10.2 C-1.6,-10.4 -0.4,-10.3 1,-10 C0.4,-2 0.4,6 1,14 C-1,10 -2.6,4 -3.2,-10.2 Z', m: 'Side Delts' },
  { d: 'M-3.2,-10.2 C-6.6,-9.4 -8.4,-6 -7.4,-1 C-6.6,4 -3,10 1,14 C-1,10 -2.6,4 -3.2,-10.2 Z', m: 'Rear Delts' },
  { d: 'M3.4,10 C6,14 6,22 3.6,29 L0.6,28.6 C1.6,22 1.8,15 1.4,11 Z', m: 'Biceps' },
  { d: 'M-6,7 C-6.8,14 -6,22 -4,29.6 L-0.8,29 C-1.8,21 -2,13 -1.6,9 Z', m: 'Triceps' },
];

const SIDE_FORE: Shape[] = [
  { d: 'M-4.2,-1 C-5.6,6 -4.6,15 -2.8,26 L2.6,26 C3.8,16 5.8,6 4.4,-1 C3,-4 -3,-4 -4.2,-1 Z' },
  { d: 'M4.3,0 C5.4,6 4.4,14 2.8,21 L-1.2,21 C-2.4,14 -3.6,7 -3.8,0 C-2,-2.4 2.4,-2.4 4.3,0 Z', m: 'Forearms' },
];

const SIDE_HAND: Shape[] = [
  { d: 'M-2.8,-0.5 C-3.6,3 -3.2,7 -1,8.8 C1,9.6 3.4,7.6 3.4,4 C3.6,1.5 3,-0.4 2.6,-0.5 Z' },
];

const SIDE_THIGH: Shape[] = [
  { d: 'M-9.5,-5 C-10.6,8 -8.4,26 -6.2,40 C-5.4,46 5,48 7.2,41 C9.2,28 11.4,10 9.6,-3 C7,-8 -6,-9 -9.5,-5 Z' },
  { d: 'M9.4,-2 C11,10 9.4,27 7,41 C5,44 3,44 1.6,41.6 C1.4,28 0.6,12 1.4,-3 C4,-4 7,-4 9.4,-2 Z', m: 'Quads' },
  { d: 'M-9.2,1 C-10,12 -8.4,28 -5.8,41 L-1.6,40.4 C-2.6,28 -3,14 -2,2 C-4,0 -7,0 -9.2,1 Z', m: 'Hamstrings' },
  { d: 'M2,8 C4,18 5,28 5.5,38', line: true },
];

const SIDE_SHIN: Shape[] = [
  { d: 'M6.4,-2 C6.2,12 4.4,30 3.2,41 L-3,41.5 C-4,32 -9.2,18 -7.2,3 C-6,-3.5 3,-4.5 6.4,-2 Z' },
  { d: 'M-7,2 C-9.6,13 -6.4,25 -3.6,32 L-0.8,30 C-1.6,22 -1.8,12 -1,2 C-3,0.6 -5,0.8 -7,2 Z', m: 'Calves' },
  { d: 'M5.8,3 C5.6,12 4.8,23 3.8,32 L1.6,30 C2,22 2.4,12 2.4,3 Z', m: 'Tibialis' },
];

const SIDE_FOOT: Shape[] = [
  { d: 'M-3.6,-3 C-6.4,-1.6 -6.6,3.6 -4.6,5 L18,5 C21,5 21.4,2 18.6,0.6 L6,-3.4 C2,-4.2 -1,-4 -3.6,-3 Z' },
];

// ---------- front / back geometry: left half only (x < 0); mirrored for the right ----------

const FRONT_TORSO: Shape[] = [
  { d: 'M0,-58 L-6,-58 C-10,-55 -16,-54 -20,-51 C-23.5,-48.5 -22.5,-42 -19,-38 C-16,-31 -14,-23 -14,-15 C-14,-8 -16,-2 -15.5,4 C-11,8.5 -5,10.5 0,11 Z' },
  { d: 'M-5.5,-57.5 C-9.5,-55 -14,-53.6 -18.5,-52 C-13.5,-51.8 -9,-52.6 -5.5,-54 Z', m: 'Traps' },
  { d: 'M-19.4,-40 C-17.2,-35 -15.8,-31 -14.6,-26 L-12.4,-30 C-13.6,-34 -15.2,-38 -16.4,-41.6 Z', m: 'Lats' },
  { d: 'M-0.6,-52.4 C-7.6,-53.4 -14.6,-51.6 -18.8,-47.4 C-18,-42 -15,-37.4 -11,-35.6 C-6,-34.2 -2,-35 -0.6,-37 Z', m: 'Chest' },
  { d: 'M-0.6,-34 C-4.8,-34 -8,-32.4 -8.2,-28 L-8.4,-5 C-6.4,1.6 -3.4,5.6 -0.6,7 Z', m: 'Abs' },
  { d: 'M-0.6,-26.4 L-8.2,-26 M-0.6,-18.6 L-8.3,-18.2 M-0.6,-11 L-8.4,-10.6', line: true },
  { d: 'M-9.2,-31 C-13,-30 -14.8,-24 -14.2,-15 C-14,-8.6 -15,-3 -14.4,2.4 C-11.4,0.6 -9.4,-3 -9.4,-8 Z', m: 'Obliques' },
];

const BACK_TORSO: Shape[] = [
  { d: 'M0,-58 L-6,-58 C-10,-55 -16,-54 -20,-51 C-23.5,-48.5 -22.5,-42 -19,-38 C-16,-31 -14,-23 -14,-15 C-14,-8 -16,-2 -15.5,4 C-11,8.5 -5,10.5 0,11 Z' },
  { d: 'M-0.4,-49 L-16.6,-47.4 C-17.6,-43.4 -15.4,-39.4 -12,-37.6 L-2.6,-36 Z', m: 'Upper Back' },
  { d: 'M-8.6,-47.4 C-12.6,-47.6 -16.6,-46.6 -17.8,-44.2 C-15.8,-40.6 -11.6,-39.4 -8.6,-40.4 Z', m: 'Rotator Cuff' },
  { d: 'M-4,-36.4 C-10,-38.2 -16,-41.2 -19.4,-40.2 C-18.2,-33.6 -15.4,-25.6 -14.2,-17.6 C-10.4,-16 -6,-18 -2,-22 Z', m: 'Lats' },
  { d: 'M-0.4,-58 L-6,-58 C-10,-55 -16,-54 -19.6,-51 C-14,-49.6 -8,-44 -3.4,-33.6 L-0.4,-29.6 Z', m: 'Traps' },
  { d: 'M-0.8,-29 C-3.8,-27.6 -5.8,-21.6 -5.8,-14 C-5.8,-8.4 -4.8,-4.4 -2,-2.2 L-0.8,-2.2 Z', m: 'Lower Back' },
  { d: 'M-0.4,-3.6 C-6.4,-5.8 -13,-5 -15.2,0.2 C-16.2,6.2 -12,12 -5,12.2 C-2,12.2 -0.4,10.2 -0.4,8.2 Z', m: 'Glutes' },
];

const FRONT_HEAD: Shape[] = [
  { d: 'M-5,2 L-4.6,-9 L0,-9 L0,2 Z' },
  { d: 'M-4.6,1 L-2.2,-9 L-0.8,-9 L-2.6,1.4 Z', m: 'Neck' },
  { d: 'M0,-6.6 C-4,-6.6 -7.6,-9 -8.6,-14 C-10,-21 -8,-30 0,-30.4 Z' },
];
const BACK_HEAD: Shape[] = [
  { d: 'M-5,2 L-4.6,-9 L0,-9 L0,2 Z' },
  { d: 'M-4.8,1 L-4.2,-8.6 L-0.6,-8.6 L-0.6,1.4 Z', m: 'Neck' },
  { d: 'M0,-6.6 C-4,-6.6 -7.6,-9 -8.6,-14 C-10,-21 -8,-30 0,-30.4 Z' },
];

// Left limbs: -x is the outside of the body.
const FRONT_UPPER: Shape[] = [
  { d: 'M-7.6,-3 C-9,-9 -4,-10.6 0,-10.4 C4,-10 6,-7 5.6,-2 C5.4,6 4.8,14 4.4,22 C4.2,27 3.6,30 2.8,31.5 L-4,31.5 C-5.2,26 -6,18 -6.4,10 C-6.8,6 -8,1 -7.6,-3 Z' },
  { d: 'M-8,-3.4 C-8.6,-8 -5,-10.4 -1.6,-10.4 L-1.4,13 C-4.4,9 -7,4 -8,-3.4 Z', m: 'Side Delts' },
  { d: 'M-1.6,-10.4 C2.6,-10.4 5.4,-7.8 5.4,-3 C4.6,3 2,9 -1.4,13 Z', m: 'Front Delts' },
  { d: 'M-3.6,11 C-4.6,17 -3.6,24 -1,29.4 L2.6,29.2 C4,22 4,15.6 3,10 Z', m: 'Biceps' },
  { d: 'M-6.4,10 C-6.8,16 -6,22 -4.6,28 L-3.4,26 C-4,20 -4.2,15 -4.2,10.4 Z', m: 'Triceps' },
];
const BACK_UPPER: Shape[] = [
  FRONT_UPPER[0],
  FRONT_UPPER[1],
  { d: 'M-1.6,-10.4 C2.6,-10.4 5.4,-7.8 5.4,-3 C4.6,3 2,9 -1.4,13 Z', m: 'Rear Delts' },
  { d: 'M-5.6,10 C-6.4,17 -5.4,24 -3,29.6 L2.4,29.4 C3.8,22 4,15.6 3,10 C0,8.6 -3,8.8 -5.6,10 Z', m: 'Triceps' },
];
const FRONT_FORE: Shape[] = [
  { d: 'M-4.4,-1 C-5.8,6 -4.6,15 -2.8,26 L2.6,26 C3.8,16 5.6,6 4.4,-1 C3,-4 -3,-4 -4.4,-1 Z' },
  { d: 'M-4,0 C-5,7 -4,14 -2.4,21 L2.2,21 C3.4,14 4.8,7 4,0 C2,-2.4 -2.2,-2.4 -4,0 Z', m: 'Forearms' },
];
const FRONT_HAND = SIDE_HAND;
const FRONT_THIGH: Shape[] = [
  { d: 'M-8.6,-3 C-10.8,10 -9,28 -6.2,40 C-5.2,46 4.2,47 5.2,41 C6.2,30 8.4,14 8,0 C4,-5 -6,-5 -8.6,-3 Z' },
  { d: 'M-8.6,0 C-10.2,12 -8.4,28 -5.4,40.6 C-2,43 1.6,43 3.2,40.6 C4,30 4.8,16 3.8,2 C0,-1 -5,-1.4 -8.6,0 Z', m: 'Quads' },
  { d: 'M4.4,1 C6.6,6 8,12 6.4,21 C4.6,15 3.4,8 2.6,1.4 Z', m: 'Adductors' },
  { d: 'M-2.6,4 C-3.4,16 -2.4,28 -0.4,38', line: true },
];
const BACK_THIGH: Shape[] = [
  FRONT_THIGH[0],
  { d: 'M-8,4 C-9.4,16 -7.4,28 -5,40.4 L3,40.4 C4,28 4.4,14 3.2,4 C0,2.4 -4,2.6 -8,4 Z', m: 'Hamstrings' },
  { d: 'M4.4,1 C6.6,6 8,12 6.4,21 C4.6,15 3.8,8 3.4,1.4 Z', m: 'Adductors' },
];
const FRONT_SHIN: Shape[] = [
  { d: 'M-6.2,-1 C-8,10 -6,25 -4,40 L3.4,40 C4.4,26 6.4,12 5.4,-1 C3,-4 -4,-4 -6.2,-1 Z' },
  { d: 'M-5.8,3 C-6.8,12 -5.2,22 -3.6,31 L-1.2,30 C-1.6,22 -1.6,12 -1.2,3 Z', m: 'Tibialis' },
  { d: 'M5,3 C6.2,10 5.2,18 3.2,24.6 L2.2,4 Z', m: 'Calves' },
  { d: 'M-6.4,5 C-7.4,10 -6.8,15 -6,19 L-5.2,6 Z', m: 'Calves' },
];
const BACK_SHIN: Shape[] = [
  FRONT_SHIN[0],
  { d: 'M-6.6,2 C-8.2,10 -6.2,20 -3.2,28 L2.6,28 C5,20 6.2,10 4.6,2 C1,-0.4 -3,-0.4 -6.6,2 Z', m: 'Calves' },
];
const FRONT_FOOT: Shape[] = [{ d: 'M-3.8,-1 L3.4,-1 C5.4,1 6.4,3 6,5 L-6.4,5 C-6.6,3 -5.6,1 -3.8,-1 Z' }];

// ---------- poses ----------

export type Joint = string;

export interface SidePose {
  view: 'side';
  t: number; // torso lean
  tw?: number; // torso twist about the spine, positive turns the chest to the body's left (3D only)
  h?: number; // head angle (defaults to the torso's)
  ua: [number, number]; // upper arm [near, far]
  fa: [number, number]; // forearm
  hd?: [number, number]; // hand (defaults to forearm)
  us?: [number, number]; // upper arm foreshortening, negative flips it (pointing at the camera)
  fs?: [number, number]; // forearm foreshortening
  th: [number, number]; // thigh
  sh: [number, number]; // shin
  ft?: [number, number]; // foot: degrees from flat, positive = toes down
  anchor: [Joint, number, number]; // e.g. ['ankleN', 0, 0]: put that joint there
}

export interface LimbF {
  u: number; // upper arm / thigh, degrees out from straight down
  f: number; // forearm / shin
  su?: number; // foreshortening 0..1
  sf?: number;
  hd?: number; // hand
}

export interface FrontPose {
  view: 'front' | 'back';
  tilt?: number; // torso lean sideways
  tw?: number; // torso twist about the spine, positive turns the chest to the body's left (3D only)
  pt?: number; // pelvis twist under a still chest, same sign (3D only)
  rot?: number; // whole-body rotation (e.g. lying on the side)
  elev?: number; // shoulder shrug 0..1
  head?: number; // head tilt
  arm: [LimbF, LimbF]; // [left, right] as seen
  leg: [LimbF, LimbF];
  anchor: [Joint, number, number];
}

export type Pose = SidePose | FrontPose;

// ---------- maths ----------

const rad = (a: number) => (a * Math.PI) / 180;
function rot([x, y]: Pt, a: number): Pt {
  const c = Math.cos(rad(a));
  const s = Math.sin(rad(a));
  return [x * c - y * s, x * s + y * c];
}
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

export interface Placed {
  shapes: Shape[];
  at: Pt;
  rot: number; // svg rotate
  sx?: number; // mirror
  sy?: number; // foreshortening along the segment
  far?: boolean;
}

export interface Solved {
  parts: Placed[];
  joints: Record<Joint, Pt>;
}

// Side limb angle (from down, + forward) to svg rotation.
const lr = (a: number) => -a;

function solveSide(p: SidePose): Solved {
  const j: Record<Joint, Pt> = {};
  const hip: Pt = [0, 0];
  j.hip = hip;
  j.shoulder = add(hip, rot([0, -TORSO_LEN], p.t));
  j.neck = add(hip, rot([0, NECK_Y], p.t));
  j.head = add(j.neck, rot([1, -18], p.h ?? p.t));
  j.back = add(hip, rot([-16, -30], p.t)); // just behind the back, for backrests
  j.chest = add(hip, rot([17, -32], p.t)); // just in front of the chest, for chest pads
  const parts: Placed[] = [];
  const order: ['F' | 'N', 0 | 1][] = [
    ['F', 1],
    ['N', 0],
  ];
  const limbs: Record<string, Placed[]> = { F: [], N: [] };
  for (const [tag, i] of order) {
    const far = tag === 'F';
    const sh = add(j.shoulder, far ? [-1.5, -0.5] : [0, 0]);
    const us = p.us?.[i] ?? 1;
    const fs = p.fs?.[i] ?? 1;
    const el = add(sh, rot([0, SEG.upper * us], lr(p.ua[i])));
    const wr = add(el, rot([0, SEG.fore * fs], lr(p.fa[i])));
    const ha = p.hd?.[i] ?? p.fa[i];
    j['shoulder' + tag] = sh;
    j['elbow' + tag] = el;
    j['wrist' + tag] = wr;
    j['hand' + tag] = add(wr, rot([0, 4.5], lr(ha)));
    const hp = add(hip, far ? [-1.5, -0.5] : [0, 0]);
    const kn = add(hp, rot([0, SEG.thigh], lr(p.th[i])));
    const an = add(kn, rot([0, SEG.shin], lr(p.sh[i])));
    const fa = p.ft?.[i] ?? 0;
    j['knee' + tag] = kn;
    j['ankle' + tag] = an;
    j['toe' + tag] = add(an, rot([19.5, 5], fa));
    j['heel' + tag] = add(an, rot([-4.5, 5], fa));
    const leg: Placed[] = [
      { shapes: SIDE_THIGH, at: hp, rot: lr(p.th[i]), far },
      { shapes: SIDE_SHIN, at: kn, rot: lr(p.sh[i]), far },
      { shapes: SIDE_FOOT, at: an, rot: fa, far },
    ];
    const arm: Placed[] = [
      { shapes: SIDE_UPPER, at: sh, rot: lr(p.ua[i]), far, sy: us },
      { shapes: SIDE_FORE, at: el, rot: lr(p.fa[i]), far, sy: fs },
      { shapes: SIDE_HAND, at: wr, rot: lr(ha), far },
    ];
    // Forearm over upper arm when the elbow bends towards the body's front.
    if (p.fa[i] > p.ua[i] + 20) arm.splice(0, 2, arm[1], arm[0]);
    limbs[tag] = [...leg, ...arm];
  }
  // far arm, far leg, torso, head, near leg, near arm
  const far = limbs.F;
  const near = limbs.N;
  parts.push(...far.slice(3), ...far.slice(0, 3));
  parts.push({ shapes: SIDE_TORSO, at: hip, rot: p.t });
  parts.push({ shapes: SIDE_HEAD, at: j.neck, rot: p.h ?? p.t });
  parts.push(...near.slice(0, 3), ...near.slice(3));
  j.handMid = mid(j.handN, j.handF);
  return { parts, joints: j };
}

function solveFront(p: FrontPose): Solved {
  const back = p.view === 'back';
  const j: Record<Joint, Pt> = {};
  const tilt = p.tilt ?? 0;
  const t = (pt: Pt): Pt => rot(pt, tilt);
  j.hip = [0, 0];
  const elev = (p.elev ?? 0) * 5;
  const parts: Placed[] = [];
  const torso = back ? BACK_TORSO : FRONT_TORSO;
  const head = back ? BACK_HEAD : FRONT_HEAD;
  const upper = back ? BACK_UPPER : FRONT_UPPER;
  const thigh = back ? BACK_THIGH : FRONT_THIGH;
  const shin = back ? BACK_SHIN : FRONT_SHIN;
  j.neck = t([0, -56 - elev * 0.3]);
  j.head = add(j.neck, rot([0, -18], tilt + (p.head ?? 0)));
  const legs: Placed[] = [];
  const arms: Placed[] = [];
  const heads: Placed[] = [];
  const torsos: Placed[] = [];
  for (const side of [0, 1] as const) {
    const m = side === 0 ? 1 : -1; // mirror for the right
    const tag = side === 0 ? 'L' : 'R';
    const a = p.arm[side];
    const l = p.leg[side];
    const sh = t([-18.5 * m, -48 - elev]);
    const el = add(sh, rot([0, SEG.upper * (a.su ?? 1)], (a.u + tilt * m) * m));
    const wr = add(el, rot([0, SEG.fore * (a.sf ?? 1)], (a.f + tilt * m) * m));
    const ha = (a.hd ?? a.f) + tilt * m;
    j['shoulder' + tag] = sh;
    j['elbow' + tag] = el;
    j['wrist' + tag] = wr;
    j['hand' + tag] = add(wr, rot([0, 4.5], ha * m));
    const hp = t([-8.5 * m, 1]);
    const kn = add(hp, rot([0, SEG.thigh * (l.su ?? 1)], (l.u + tilt * m) * m));
    const an = add(kn, rot([0, SEG.shin * (l.sf ?? 1)], (l.f + tilt * m) * m));
    j['knee' + tag] = kn;
    j['ankle' + tag] = an;
    j['toe' + tag] = add(an, [0, 5]);
    torsos.push({ shapes: torso, at: [0, 0], rot: tilt, sx: m });
    heads.push({ shapes: head, at: j.neck, rot: tilt + (p.head ?? 0), sx: m });
    legs.push(
      { shapes: thigh, at: hp, rot: (l.u + tilt * m) * m, sx: m, sy: l.su },
      { shapes: shin, at: kn, rot: (l.f + tilt * m) * m, sx: m, sy: l.sf },
      { shapes: FRONT_FOOT, at: an, rot: 0, sx: m },
    );
    arms.push(
      { shapes: upper, at: sh, rot: (a.u + tilt * m) * m, sx: m, sy: a.su },
      { shapes: FRONT_FORE, at: el, rot: (a.f + tilt * m) * m, sx: m, sy: a.sf },
      { shapes: FRONT_HAND, at: wr, rot: ha * m, sx: m },
    );
  }
  parts.push(...heads, ...legs, ...torsos, ...arms);
  j.handMid = mid(j.handL, j.handR);
  return { parts, joints: j };
}

/** Solve a pose and move it so its anchor joint sits on the anchor point. */
export function solve(p: Pose): Solved {
  const s = p.view === 'side' ? solveSide(p) : solveFront(p);
  const r = p.view === 'side' ? 0 : (p.rot ?? 0);
  const [name, ax, ay] = p.anchor;
  const rotated = (pt: Pt) => rot(pt, r);
  const a = rotated(s.joints[name] ?? [0, 0]);
  const off: Pt = [ax - a[0], ay - a[1]];
  const move = (pt: Pt) => add(rotated(pt), off);
  for (const k of Object.keys(s.joints)) s.joints[k] = move(s.joints[k]);
  for (const part of s.parts) {
    part.at = move(part.at);
    part.rot += r;
  }
  return s;
}

// ---------- interpolation ----------

function lerp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}
const ONE = new Set(['su', 'sf']);
const ONES = new Set(['us', 'fs']);
const ZEROS = new Set(['ft']);
const ZERO = new Set(['tilt', 'rot', 'head', 'elev', 'tw', 'pt']);
/** The value a pose means when it leaves a key out (see the pose interfaces). */
function fallback(o: Record<string, unknown>, key: string, other: unknown): unknown {
  if (ONE.has(key)) return 1;
  if (ONES.has(key)) return [1, 1];
  if (ZEROS.has(key)) return [0, 0];
  if (ZERO.has(key)) return 0;
  if (key === 'h' && typeof o.t === 'number') return o.t;
  if (key === 'hd' && Array.isArray(o.fa)) return o.fa;
  if (key === 'hd' && typeof o.f === 'number') return o.f;
  return other;
}
function lerpAny<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, k) as T;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => (typeof x === 'string' ? x : lerpAny(x, b[i], k))) as T;
  if (a && typeof a === 'object' && b && typeof b === 'object') {
    const out: Record<string, unknown> = {};
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      const x = (a as Record<string, unknown>)[key];
      const y = (b as Record<string, unknown>)[key];
      // a key one frame leaves out takes that frame's default, so it still moves
      const dx = x === undefined ? fallback(a as Record<string, unknown>, key, y) : x;
      const dy = y === undefined ? fallback(b as Record<string, unknown>, key, x) : y;
      out[key] = dx === undefined ? dy : dy === undefined ? dx : lerpAny(dx, dy, k);
    }
    return out as T;
  }
  return a;
}
export const lerpPose = (a: Pose, b: Pose, k: number): Pose => lerpAny(a, b, k);
