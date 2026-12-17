import type { Prop } from './ExerciseFigure';
import type { Pattern3D as Pattern } from '../figure3d/Figure3D';
import type { FrontPose, LimbF, SidePose } from './rig';

// One pattern per movement; several exercises can share one. The floor is y = 0.
// Side view: angles in degrees from hanging straight down, positive = forward; torso
// angle is the lean from upright. Standing, the ankle sits 5 above the floor.

type SideIn = Omit<SidePose, 'view' | 'anchor'> & { anchor?: SidePose['anchor'] };
const side = (p: SideIn): SidePose => ({ view: 'side', anchor: ['ankleN', 0, -5], ...p });

type FrontIn = Omit<FrontPose, 'view' | 'anchor' | 'arm' | 'leg'> & {
  anchor?: FrontPose['anchor'];
  arm: LimbF | [LimbF, LimbF];
  leg?: LimbF | [LimbF, LimbF];
};
const both = (l: LimbF | [LimbF, LimbF]): [LimbF, LimbF] => (Array.isArray(l) ? l : [l, { ...l }]);
const STAND_LEG: LimbF = { u: 5, f: 3 };
const SEAT_LEG: LimbF = { u: 8, f: 3, su: 0.28 };
const front = (p: FrontIn, view: 'front' | 'back' = 'front'): FrontPose => ({
  view,
  anchor: ['ankleL', -12, -5],
  ...p,
  arm: both(p.arm),
  leg: both(p.leg ?? STAND_LEG),
});
const back = (p: FrontIn) => front(p, 'back');

// ---- scenery ----
const rect = (x: number, y: number, w: number, h: number, a?: number): Prop => ({ k: 'rect', x, y, w, h, a });
const bench = (x0: number, x1: number, top: number): Prop[] => [
  rect(x0, top, x1 - x0, 5),
  rect((x0 + x1) / 2 - 2, top + 5, 4, -top - 5),
  rect((x0 + x1) / 2 - 12, -3, 24, 3),
];
const seat = (x: number, top: number, w = 34): Prop[] => [rect(x - w / 2, top, w, 5), rect(x - 2, top + 5, 4, -top - 5), rect(x - 12, -3, 24, 3)];
/** A pad along the back (or chest) at the torso's lean. */
const backrest = (lean: number, len = 58, at = 'back'): Prop => ({ k: 'pad', at, w: 6, h: len, a: lean });
const db = (at: string, frontLayer = true): Prop => ({ k: 'db', at, end: true, front: frontLayer });
const dbs = (a: string, b: string): Prop[] => [db(a, false), db(b)];
const grip = (at: string, frontLayer = true): Prop => ({ k: 'grip', at, front: frontLayer });
const cable = (from: string, to: [number, number]): Prop => ({ k: 'line', from, to, cable: true });
const pulley = (x: number, y: number): Prop => ({ k: 'pad', at: [x, y], w: 5, h: 5 });
const band = (from: string, to: string | [number, number]): Prop => ({ k: 'line', from, to, w: 1.3 });
const plate = (at: string, r = 11): Prop => ({ k: 'plate', at, r, front: true });
const pad = (at: string | [number, number], w: number, h: number, a = 0, frontLayer = false): Prop => ({ k: 'pad', at, w, h, a, front: frontLayer });
const bar = (y: number, x0 = -40, x1 = 40): Prop => ({ k: 'path', d: `M${x0},${y} L${x1},${y}` });

// ---- common poses ----
const STAND: SideIn = { t: 0, ua: [2, -2], fa: [4, 0], th: [0, 1], sh: [0, 1] };
const SEATED: SideIn = { t: -4, ua: [2, -2], fa: [4, 0], th: [86, 86], sh: [4, 4], anchor: ['hip', 0, -48] };
const SEATED_F: Pick<FrontIn, 'leg' | 'anchor'> = { leg: SEAT_LEG, anchor: ['hip', 0, -48] };

// ---- shared movements, built with props passed in ----

function lateral(props: Prop[], seated = false, one = false): Pattern {
  const at = seated ? SEATED_F : {};
  const down: LimbF = { u: 10, f: 12 };
  const up: LimbF = { u: 86, f: 90 };
  const rest: LimbF = { u: 8, f: 6 };
  return {
    floor: 0,
    frames: [front({ arm: one ? [down, rest] : down, ...at }), front({ arm: one ? [up, rest] : up, ...at })],
    props: seated ? [...seat(0, -42, 40), ...props] : props,
  };
}

function shoulderPress(props: Prop[], one = false): Pattern {
  const lo: LimbF = { u: 88, f: 172 };
  const hi: LimbF = { u: 162, f: 172 };
  const rest: LimbF = { u: 10, f: 30 };
  return {
    floor: 0,
    frames: [front({ arm: one ? [lo, rest] : lo, ...SEATED_F }), front({ arm: one ? [hi, rest] : hi, ...SEATED_F })],
    props: [...seat(0, -42, 40), rect(-14, -110, 28, 62), ...props],
  };
}

function curl(props: Prop[]): Pattern {
  return {
    floor: 0,
    frames: [side({ ...STAND, ua: [4, 2], fa: [8, 6] }), side({ ...STAND, ua: [10, 8], fa: [150, 148] })],
    props,
  };
}

function seatedRow(props: Prop[]): Pattern {
  const legs = { th: [76, 76] as [number, number], sh: [52, 52] as [number, number], ft: [-50, -50] as [number, number] };
  return {
    floor: 0,
    frames: [
      side({ t: 18, ua: [80, 80], fa: [82, 82], hd: [178, 178], ...legs, anchor: ['hip', 0, -14] }),
      side({ t: -6, ua: [-40, -40], fa: [86, 86], hd: [178, 178], ...legs, anchor: ['hip', 0, -14] }),
    ],
    props: [rect(-16, -9, 40, 5), rect(64, -30, 5, 30), ...props],
  };
}

function machineRow(props: Prop[]): Pattern {
  return {
    floor: 0,
    frames: [
      side({ ...SEATED, t: 6, ua: [78, 78], fa: [80, 80], hd: [178, 178] }),
      side({ ...SEATED, t: 0, ua: [-42, -42], fa: [80, 80], hd: [178, 178] }),
    ],
    props: [...seat(4, -42), rect(18, -100, 6, 40), ...props],
  };
}

function bentRow(props: Prop[]): Pattern {
  const base = { t: 62, th: [32, 32] as [number, number], sh: [-14, -14] as [number, number] };
  return {
    floor: 0,
    frames: [side({ ...base, ua: [0, 0], fa: [0, 0] }), side({ ...base, ua: [-62, -62], fa: [-6, -6] })],
    props,
  };
}

function pulldown(props: Prop[], seated = true): Pattern {
  const at = seated ? { leg: SEAT_LEG, anchor: ['hip', 0, -46] as FrontPose['anchor'] } : {};
  return {
    floor: 0,
    dur: 3.2,
    frames: [back({ arm: { u: 150, f: 172 }, ...at }), back({ arm: { u: 40, f: 178 }, ...at })],
    props: [...(seated ? [rect(-20, -42, 40, 6), rect(-2, -36, 4, 36), rect(-26, -30, 52, 5)] : []), ...props],
  };
}

function standingCalf(props: Prop[], arms: Partial<SideIn> = {}): Pattern {
  return {
    floor: 0,
    frames: [side({ ...STAND, ...arms, ft: [0, 0], anchor: ['toeN', 10, 0] }), side({ ...STAND, ...arms, ft: [34, 34], anchor: ['toeN', 10, 0] })],
    props,
  };
}

function seatedCalf(props: Prop[]): Pattern {
  const base = { ...SEATED, ua: [30, 30] as [number, number], fa: [60, 60] as [number, number], th: [88, 88] as [number, number], sh: [0, 0] as [number, number] };
  return {
    floor: 0,
    frames: [side({ ...base, ft: [-12, -12], anchor: ['toeN', 22, -6] }), side({ ...base, ft: [28, 28], anchor: ['toeN', 22, -6] })],
    props: [...seat(0, -42, 36), rect(12, -6, 26, 6), ...props],
  };
}

function shrug(props: Prop[]): Pattern {
  const arm: LimbF = { u: 7, f: 4 };
  return { floor: 0, dur: 2.4, frames: [back({ arm, elev: 0 }), back({ arm, elev: 1 })], props };
}

function overheadTriceps(props: Prop[], one = false): Pattern {
  return {
    floor: 0,
    frames: [
      side({ ...SEATED, ua: [172, one ? 2 : 172], fa: [-12, one ? 6 : -12] }),
      side({ ...SEATED, ua: [172, one ? 2 : 172], fa: [-176, one ? 6 : -176] }),
    ],
    props: [...seat(2, -42), ...props],
  };
}

function faceRow(props: Prop[]): Pattern {
  const legs = { th: [6, -6] as [number, number], sh: [0, -8] as [number, number] };
  return {
    floor: 0,
    frames: [
      side({ t: -4, ...legs, ua: [84, 84], fa: [86, 86], hd: [178, 178] }),
      side({ t: -4, ...legs, ua: [92, 92], us: [-0.22, -0.22], fa: [178, 178] }),
    ],
    props,
  };
}

// ATG split squat: both feet stay planted (front ankle fixed, rear foot on its toes 88 cm
// behind). Keyframes are solved with two-bone IK so neither foot slides: the front knee
// travels past the toes until the hamstring meets the calf, the rear knee drops to just
// above the floor. Thigh 44, shin 38.9 (the 3D rig's lengths).
function atgSplit(props: Prop[]): Pattern {
  return {
    floor: 0,
    dur: 3.6,
    frames: [
      side({ t: 4, ua: [-2, 2], us: [0.97, 0.97], fa: [0, 3], fs: [0.97, 0.97], th: [25.6, -39.2], sh: [16.4, -40.8], ft: [0, 55] }),
      side({ t: 7, ua: [-2, 2], us: [0.97, 0.97], fa: [0, 3], fs: [0.97, 0.97], th: [56.3, -43.4], sh: [-16.6, -56], ft: [0, 55] }),
      side({ t: 10, ua: [-2, 2], us: [0.97, 0.97], fa: [0, 3], fs: [0.97, 0.97], th: [72, -40.2], sh: [-32.4, -82.9], ft: [0, 55] }),
      side({ t: 13, ua: [-2, 2], us: [0.97, 0.97], fa: [0, 3], fs: [0.97, 0.97], th: [83.3, -46.9], sh: [-42.8, -96.6], ft: [0, 55] }),
      side({ t: 15, ua: [-2, 2], us: [0.97, 0.97], fa: [0, 3], fs: [0.97, 0.97], th: [89.9, -52.8], sh: [-48.2, -102.8], ft: [0, 55] }),
    ],
    props,
  };
}

function split(props: Prop[], deep: boolean): Pattern {
  return {
    floor: 0,
    dur: 3.4,
    frames: deep
      ? [
          side({ t: 4, ua: [20, -10], fa: [30, -5], th: [28, -22], sh: [-12, -40], ft: [0, 30] }),
          side({ t: 12, ua: [45, 10], fa: [55, 15], th: [82, -25], sh: [-42, -112], ft: [0, 75] }),
        ]
      : [
          side({ t: 2, ua: [2, 0], fa: [4, 2], th: [30, -24], sh: [0, -34], ft: [0, 30] }),
          side({ t: 4, ua: [2, 0], fa: [4, 2], th: [84, -18], sh: [-14, -100], ft: [0, 70] }),
        ],
    props,
  };
}

function windmill(): Pattern {
  const base = back({ arm: { u: 162, f: 172 }, anchor: ['handL', -22, -205] });
  const n = 8;
  const axis = [0, 0.5, 0.866];
  const e2 = [0, 0.866, -0.5];
  const c = (38 * Math.PI) / 180;
  const extra = Array.from({ length: n }, (_, i) => {
    const f = (i / n) * Math.PI * 2;
    const d: [number, number, number] = [0, 1, 2].map(
      (k) => axis[k] * Math.cos(c) + (Math.cos(f) * (k === 0 ? 1 : 0) + Math.sin(f) * e2[k]) * Math.sin(c),
    ) as [number, number, number];
    return { dir: { ThL: d, ThR: d, SL: d, SR: d } };
  });
  return { loop: true, dur: 4, az: 35, frames: extra.map(() => base), extra, props: [bar(-205, -45, 45)] };
}

// ---- the patterns ----

export const PATTERNS: Record<string, Pattern> = {
  // ---------- chest ----------
  'chest-press-machine': {
    floor: 0,
    frames: [
      side({ ...SEATED, t: -10, ua: [-40, -40], fa: [88, 88], hd: [175, 175] }),
      side({ ...SEATED, t: -10, ua: [84, 84], fa: [88, 88], hd: [175, 175] }),
    ],
    props: [...seat(8, -42, 36), backrest(-10), grip('handN')],
  },
  'cable-press': {
    floor: 0,
    frames: [
      side({ t: 8, th: [18, -14], sh: [-4, -14], ua: [-40, -40], fa: [88, 88], hd: [175, 175] }),
      side({ t: 8, th: [18, -14], sh: [-4, -14], ua: [84, 84], fa: [88, 88], hd: [175, 175] }),
    ],
    props: [cable('handN', [-70, -118]), cable('handF', [-70, -118]), pulley(-70, -118), rect(-74, -150, 5, 150), grip('handN')],
  },
  'bench-press-db': {
    floor: 0,
    frames: [
      side({ t: -90, ua: [225, 225], us: [-0.45, -0.45], fa: [180, 180], th: [80, 80], sh: [0, 0], ft: [0, 0], anchor: ['hip', 10, -57] }),
      side({ t: -90, ua: [180, 180], us: [1, 1], fa: [180, 180], th: [80, 80], sh: [0, 0], ft: [0, 0], anchor: ['hip', 10, -57] }),
    ],
    props: [...bench(-62, 18, -45), db('handF', false), db('handN')],
  },
  'incline-press-db': {
    floor: 0,
    frames: [
      side({ t: -55, h: -40, ua: [175, 175], us: [-0.3, -0.3], fa: [178, 178], th: [80, 80], sh: [0, 0], anchor: ['hip', 10, -48] }),
      side({ t: -55, h: -40, ua: [175, 175], us: [1, 1], fa: [178, 178], th: [80, 80], sh: [0, 0], anchor: ['hip', 10, -48] }),
    ],
    props: [rect(-8, -43, 30, 5), backrest(-55, 64), rect(4, -38, 4, 38), db('handF', false), db('handN')],
  },
  'push-up': {
    floor: 0,
    frames: [side({ t: 73, h: 83, ua: [0, 0], fa: [0, 0], hd: [90, 90], th: [-73, -73], sh: [-73, -73], ft: [73, 73], anchor: ['handN', 60, -4] }), side({ t: 90, h: 100, ua: [-112, -112], fa: [2, 2], hd: [90, 90], th: [-90, -90], sh: [-90, -90], ft: [90, 90], anchor: ['handN', 60, -4] })],
  },

  'decline-push-up': {
    floor: 0,
    frames: [side({ t: 90, h: 100, ua: [0, 0], fa: [0, 0], hd: [90, 90], th: [-90, -90], sh: [-90, -90], ft: [90, 90], anchor: ['handN', 60, -4] }), side({ t: 108, h: 118, ua: [-118, -118], fa: [6, 6], hd: [90, 90], th: [-108, -108], sh: [-108, -108], ft: [108, 108], anchor: ['handN', 60, -4] })],
    props: bench(-100, -50, -40),
  },

  'one-arm-push-up': {
    floor: 0,
    frames: [side({ t: 73, h: 83, ua: [0, -96], fa: [0, -60], hd: [90, 90], th: [-73, -73], sh: [-73, -73], ft: [73, 73], anchor: ['handN', 60, -4] }), side({ t: 89, h: 99, ua: [-104, -96], fa: [2, -60], hd: [90, 90], th: [-89, -89], sh: [-89, -89], ft: [89, 89], anchor: ['handN', 60, -4] })],
  },

  dip: {
    floor: 0,
    frames: [
      side({ t: 18, ua: [-4, -4], fa: [2, 2], th: [30, 30], sh: [-60, -60], anchor: ['wristN', 0, -100] }),
      side({ t: 28, ua: [-78, -78], fa: [0, 0], th: [40, 40], sh: [-50, -50], anchor: ['wristN', 0, -100] }),
    ],
    props: [{ k: 'dipbars' }],
  },
  'chest-fly': {
    floor: 0,
    frames: [front({ arm: { u: 88, f: 88, su: 0.9, sf: 0.8 }, ...SEATED_F }), front({ arm: { u: 85, su: 0.15, f: -85, sf: 0.7 }, ...SEATED_F })],
    props: [...seat(0, -42, 40), rect(-14, -110, 28, 62), grip('handL'), grip('handR')],
  },
  'cable-crossover': {
    floor: 0,
    frames: [front({ arm: { u: 118, f: 112 } }), front({ arm: { u: 22, f: -18 } })],
    props: [cable('handL', [-80, -150]), cable('handR', [56, -150]), pulley(-80, -150), pulley(56, -150), grip('handL'), grip('handR')],
  },

  // ---------- shoulders ----------
  'shoulder-press-machine': shoulderPress([grip('handL'), grip('handR')]),
  'shoulder-press-db-one': shoulderPress([db('handL')], true),
  'arnold-press': {
    floor: 0,
    frames: [
      front({ arm: { u: 16, su: 0.45, f: 176 }, ...SEATED_F }),
      front({ arm: { u: 88, f: 172 }, ...SEATED_F }),
      front({ arm: { u: 162, f: 172 }, ...SEATED_F }),
    ],
    props: [...seat(0, -42, 40), rect(-14, -110, 28, 62), db('handL'), db('handR')],
  },
  'lateral-raise': lateral([db('handL'), db('handR')]),
  'lateral-raise-cable': lateral([cable('handL', [12, -2]), pulley(12, -2), grip('handL')], false, true),
  'lateral-raise-machine': lateral([pad('elbowL', 7, 12, 0, true), pad('elbowR', 7, 12, 0, true)], true),
  'lateral-raise-band': lateral([band('handL', 'ankleL'), band('handR', 'ankleR')]),
  'lateral-raise-seated': lateral([], true),
  'upright-row': {
    floor: 0,
    frames: [front({ arm: { u: 8, f: -14 } }), front({ arm: { u: 85, su: 0.85, f: -65 } })],
    props: [{ k: 'line', from: 'handL', to: 'handR', w: 2.2, front: true }, cable('handMid', [-12, -1])],
  },
  'upright-row-band': {
    floor: 0,
    frames: [front({ arm: { u: 8, f: -14 } }), front({ arm: { u: 85, su: 0.85, f: -65 } })],
    props: [band('handL', [-12, -1]), band('handR', [-12, -1])],
  },
  'face-pull': faceRow([cable('handN', [80, -128]), cable('handF', [80, -128]), pulley(80, -128), rect(84, -160, 5, 160)]),
  'face-pull-band': faceRow([band('handN', [80, -128]), band('handF', [80, -128]), rect(84, -160, 5, 160)]),
  'reverse-fly-db': {
    floor: 0,
    frames: [
      side({ t: 70, h: 60, th: [26, 26], sh: [-12, -12], ua: [0, 0], fa: [2, 2], us: [1, 1], fs: [1, 1] }),
      side({ t: 70, h: 60, th: [26, 26], sh: [-12, -12], ua: [0, 0], fa: [2, 2], us: [0.08, 0.08], fs: [0.08, 0.08] }),
    ],
    props: dbs('handF', 'handN'),
  },
  'reverse-fly-machine': {
    floor: 0,
    frames: [back({ arm: { u: 82, su: 0.3, f: 84, sf: 0.3 }, ...SEATED_F }), back({ arm: { u: 88, f: 90 }, ...SEATED_F })],
    props: [...seat(0, -42, 40), grip('handL'), grip('handR')],
  },
  'band-pull-apart': {
    floor: 0,
    frames: [front({ arm: { u: 88, su: 0.25, f: 90, sf: 0.25 } }), front({ arm: { u: 90, f: 90 } })],
    props: [{ k: 'line', from: 'handL', to: 'handR', w: 1.3, front: true }],
  },
  // External rotation with the back against a wall: elbows out at shoulder height,
  // forearms turn from pointing forward to pointing up.
  'rotator-cuff': {
    floor: 0,
    az: 62,
    frames: [front({ arm: { u: 88, f: 180, sf: 0.06 } }), front({ arm: { u: 88, f: 180, sf: 1 } })],
    props: [{ k: 'wall' }, db('handL'), db('handR')],
  },


  // ---------- back ----------
  'lat-pulldown': pulldown([cable('handMid', [0, -170]), { k: 'line', from: 'handL', to: 'handR', w: 2.2, front: true }, bar(-170, -10, 10)]),
  'lat-pulldown-band': pulldown([band('handL', [0, -170]), band('handR', [0, -170]), bar(-170, -10, 10)], false),
  'pull-up': {
    dur: 3.2,
    frames: [
      back({ arm: { u: 160, f: 168 }, leg: { u: 2, f: -14 }, anchor: ['handL', -25, -205] }),
      back({ arm: { u: 40, f: 176 }, leg: { u: 2, f: -14 }, anchor: ['handL', -25, -205] }),
    ],
    props: [bar(-205, -45, 45)],
  },
  'pull-up-assisted': {
    dur: 3.2,
    frames: [
      back({ arm: { u: 160, f: 168 }, leg: { u: 2, f: 0, sf: 0.3 }, anchor: ['handL', -25, -205] }),
      back({ arm: { u: 40, f: 176 }, leg: { u: 2, f: 0, sf: 0.3 }, anchor: ['handL', -25, -205] }),
    ],
    props: [bar(-205, -45, 45), pad('kneeL', 34, 6, 0, false)],
  },
  'seated-row-cable': seatedRow([cable('handN', [66, -26]), grip('handN')]),
  'seated-row-band': seatedRow([band('handN', 'ankleN'), band('handF', 'ankleF')]),
  'row-machine': machineRow([grip('handN')]),
  'cable-row-standing': {
    floor: 0,
    frames: [
      side({ t: 10, th: [18, -14], sh: [-4, -14], ua: [80, 80], fa: [82, 82], hd: [178, 178] }),
      side({ t: 2, th: [18, -14], sh: [-4, -14], ua: [-42, -42], fa: [86, 86], hd: [178, 178] }),
    ],
    props: [cable('handN', [90, -100]), cable('handF', [90, -100]), pulley(90, -100), rect(94, -150, 5, 150), grip('handN')],
  },
  'bent-row-db': bentRow(dbs('handF', 'handN')),
  'bent-row-band': bentRow([band('handN', 'ankleN'), band('handF', 'ankleF')]),
  't-bar-row': bentRow([{ k: 'line', from: 'handMid', to: [-80, -4], w: 2.4 }, plate('handMid', 12)]),
  'one-arm-row': {
    floor: 0,
    frames: [
      side({ t: 84, h: 80, ua: [0, 32], fa: [0, 32], th: [10, 0], sh: [-4, -90], ft: [0, 80], anchor: ['ankleN', -40, -5] }),
      side({ t: 84, h: 80, ua: [-70, 32], fa: [-4, 32], th: [10, 0], sh: [-4, -90], ft: [0, 80], anchor: ['ankleN', -40, -5] }),
    ],
    props: [...bench(-70, 30, -46), db('handN')],
  },
  'incline-row': {
    floor: 0,
    frames: [
      side({ t: 50, h: 40, ua: [0, 0], fa: [0, 0], th: [-14, -14], sh: [-14, -14], ft: [20, 20], anchor: ['hip', 0, -66] }),
      side({ t: 50, h: 40, ua: [-70, -70], fa: [-6, -6], th: [-14, -14], sh: [-14, -14], ft: [20, 20], anchor: ['hip', 0, -66] }),
    ],
    props: [backrest(50, 60, 'chest'), rect(-2, -60, 4, 60), ...dbs('handF', 'handN')],
  },
  'inverted-row': {
    floor: 0,
    frames: [
      side({ t: -78, h: -76, ua: [178, 178], fa: [180, 180], hd: [180, 180], th: [78, 78], sh: [78, 78], ft: [-78, -78], anchor: ['handN', -66, -94] }),
      side({ t: -55, h: -50, ua: [-45, -45], fa: [178, 178], hd: [180, 180], th: [55, 55], sh: [55, 55], ft: [-55, -55], anchor: ['handN', -66, -94] }),
    ],
    props: [rect(-110, -96, 48, 5), rect(-108, -91, 4, 91), rect(-70, -91, 4, 91)],
  },
  'back-extension': {
    floor: 0,
    frames: [
      side({ t: 150, h: 150, ua: [150, 150], fa: [-20, -20], th: [-45, -45], sh: [-45, -45], ft: [45, 45], anchor: ['hip', 0, -70] }),
      side({ t: 46, h: 40, ua: [150, 150], fa: [-120, -120], th: [-45, -45], sh: [-45, -45], ft: [45, 45], anchor: ['hip', 0, -70] }),
    ],
    props: [pad([8, -64], 20, 7, -45), pad('ankleN', 7, 7), rect(-54, -40, 4, 40), rect(-4, -60, 4, 60)],
  },
  'floor-back-extension': {
    floor: 0,
    frames: [
      side({ t: 92, h: 92, ua: [-88, -88], fa: [-88, -88], th: [-91, -91], sh: [-91, -91], ft: [90, 90], anchor: ['hip', 0, -10] }),
      side({ t: 70, h: 64, ua: [-74, -74], fa: [-74, -74], th: [-80, -80], sh: [-82, -82], ft: [84, 84], anchor: ['hip', 0, -10] }),
    ],
  },
  'good-morning': {
    floor: 0,
    frames: [
      side({ t: 0, ua: [-40, -40], fa: [140, 140], th: [4, 4], sh: [-2, -2] }),
      side({ t: 78, h: 70, ua: [38, 38], fa: [220, 220], th: [-16, -16], sh: [-8, -8] }),
    ],
    props: [plate('neck', 10)],
  },
  rdl: {
    floor: 0,
    frames: [side({ t: 0, ua: [0, 0], fa: [0, 0], th: [2, 2], sh: [-2, -2] }), side({ t: 80, h: 70, ua: [0, 0], fa: [0, 0], th: [-14, -14], sh: [-8, -8] })],
    props: dbs('handF', 'handN'),
  },
  'rdl-cable': {
    floor: 0,
    frames: [side({ t: 0, ua: [6, 6], fa: [6, 6], th: [2, 2], sh: [-2, -2] }), side({ t: 80, h: 70, ua: [10, 10], fa: [10, 10], th: [-14, -14], sh: [-8, -8] })],
    props: [cable('handN', [50, -6]), pulley(50, -6), grip('handN')],
  },
  'shrug-db': shrug([db('handL'), db('handR')]),
  'shrug-bar': shrug([{ k: 'line', from: 'handL', to: 'handR', w: 2.4 }]),
  'shrug-smith': shrug([{ k: 'line', from: 'handL', to: 'handR', w: 2.4 }, rect(-62, -180, 4, 180), rect(34, -180, 4, 180)]),
  'shrug-cable': shrug([cable('handL', [-30, -2]), cable('handR', [6, -2]), grip('handL'), grip('handR')]),

  // ---------- arms ----------
  'curl-db': curl(dbs('handF', 'handN')),
  'curl-cable': curl([cable('handN', [24, -4]), pulley(24, -4), grip('handN')]),
  'curl-band': curl([band('handN', 'toeN'), band('handF', 'toeF')]),
  'curl-machine': {
    floor: 0,
    frames: [side({ ...SEATED, t: 14, ua: [52, 52], fa: [62, 62] }), side({ ...SEATED, t: 14, ua: [52, 52], fa: [160, 160] })],
    props: [...seat(4, -42), pad([20, -78], 10, 26, 45), grip('handN')],
  },
  'incline-curl': {
    floor: 0,
    frames: [
      side({ t: -45, h: -30, ua: [-6, -6], fa: [-4, -4], th: [84, 84], sh: [0, 0], anchor: ['hip', 8, -48] }),
      side({ t: -45, h: -30, ua: [-2, -2], fa: [140, 140], th: [84, 84], sh: [0, 0], anchor: ['hip', 8, -48] }),
    ],
    props: [rect(-6, -43, 30, 5), backrest(-45, 64), rect(4, -38, 4, 38), ...dbs('handF', 'handN')],
  },
  'triceps-overhead': overheadTriceps([db('handN')]),
  'triceps-overhead-one': overheadTriceps([db('handN')], true),
  'triceps-overhead-cable': {
    floor: 0,
    frames: [
      side({ t: 26, th: [22, -12], sh: [-2, -12], ua: [160, 160], fa: [22, 22], hd: [40, 40] }),
      side({ t: 26, th: [22, -12], sh: [-2, -12], ua: [160, 160], fa: [158, 158] }),
    ],
    props: [cable('handN', [-70, -40]), pulley(-70, -40), rect(-76, -150, 5, 150), grip('handN')],
  },
  'triceps-overhead-band': overheadTriceps([band('handN', 'heelN')]),
  'triceps-machine': {
    floor: 0,
    frames: [side({ ...SEATED, ua: [56, 56], fa: [176, 176] }), side({ ...SEATED, ua: [56, 56], fa: [62, 62] })],
    props: [...seat(4, -42), pad([22, -74], 9, 28, 56), grip('handN')],
  },
  pushdown: {
    floor: 0,
    frames: [side({ ...STAND, t: 8, ua: [-6, -6], fa: [110, 110] }), side({ ...STAND, t: 8, ua: [-4, -4], fa: [4, 4] })],
    props: [cable('handMid', [26, -170]), pulley(26, -170), grip('handN')],
  },
  'wrist-curl': {
    floor: 0,
    frames: [
      side({ ...SEATED, t: 30, h: 40, ua: [26, 26], fa: [90, 90], hd: [52, 52] }),
      side({ ...SEATED, t: 30, h: 40, ua: [26, 26], fa: [90, 90], hd: [130, 130] }),
    ],
    props: [...seat(4, -42), db('handN')],
  },

  // ---------- legs ----------
  'atg-split-squat': atgSplit(dbs('handF', 'handN')),
  lunge: split(dbs('handF', 'handN'), false),
  'pistol-squat': {
    floor: 0,
    dur: 3.4,
    frames: [
      side({ t: 0, ua: [70, 70], fa: [80, 80], th: [0, 30], sh: [0, 30], ft: [0, -10] }),
      side({ t: 40, h: 30, ua: [88, 88], fa: [90, 90], th: [118, 84], sh: [-38, 84], ft: [0, -20] }),
    ],
  },
  'heel-elevated-squat': {
    floor: 0,
    dur: 3,
    frames: [
      side({ t: 0, ua: [70, 70], fa: [80, 80], th: [0, 0], sh: [0, 0], ft: [20, 20], anchor: ['toeN', 14, 0] }),
      side({ t: 16, ua: [80, 80], fa: [86, 86], th: [108, 108], sh: [-50, -50], ft: [20, 20], anchor: ['toeN', 14, 0] }),
    ],
    props: [{ k: 'path', d: 'M-12,0 L-12,-8.5 L18,0 Z', fill: true }],
  },
  'leg-press-seated': {
    floor: 0,
    frames: [
      side({ t: -38, h: -30, ua: [20, 20], fa: [60, 60], th: [140, 140], sh: [36, 36], ft: [-60, -60], anchor: ['hip', 0, -46] }),
      side({ t: -38, h: -30, ua: [20, 20], fa: [60, 60], th: [100, 100], sh: [96, 96], ft: [-100, -100], anchor: ['hip', 0, -46] }),
    ],
    props: [rect(-16, -41, 32, 5), backrest(-38, 60), rect(-2, -36, 4, 36), pad('toeN', 5, 34, 0, true)],
  },
  'leg-press-45': {
    floor: 0,
    frames: [
      side({ t: -60, h: -50, ua: [30, 30], fa: [80, 80], th: [160, 160], sh: [60, 60], ft: [-80, -80], anchor: ['hip', 0, -30] }),
      side({ t: -60, h: -50, ua: [30, 30], fa: [80, 80], th: [132, 132], sh: [130, 130], ft: [-130, -130], anchor: ['hip', 0, -30] }),
    ],
    props: [backrest(-60, 70), rect(-10, -26, 20, 26), pad('toeN', 5, 34, -45, true)],
  },
  'calf-press': {
    floor: 0,
    frames: [
      side({ t: -38, h: -30, ua: [20, 20], fa: [60, 60], th: [100, 100], sh: [100, 100], ft: [-114, -114], anchor: ['hip', 0, -46] }),
      side({ t: -38, h: -30, ua: [20, 20], fa: [60, 60], th: [100, 100], sh: [100, 100], ft: [-70, -70], anchor: ['hip', 0, -46] }),
    ],
    props: [rect(-16, -41, 32, 5), backrest(-38, 60), rect(-2, -36, 4, 36), pad('toeN', 5, 30, 0, true)],
  },
  'hack-squat': {
    floor: 0,
    dur: 3.2,
    frames: [
      side({ t: -22, h: -10, ua: [30, 30], fa: [160, 160], th: [-4, -4], sh: [-14, -14], ft: [-8, -8], anchor: ['ankleN', 10, -10] }),
      side({ t: -22, h: -10, ua: [30, 30], fa: [160, 160], th: [96, 96], sh: [-40, -40], ft: [-8, -8], anchor: ['ankleN', 10, -10] }),
    ],
    props: [rect(-2, -10, 40, 5, -8), backrest(-22, 90)],
  },
  'leg-extension': {
    floor: 0,
    frames: [
      side({ ...SEATED, t: -10, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [2, 2] }),
      side({ ...SEATED, t: -10, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [86, 86], ft: [-86, -86] }),
    ],
    props: [...seat(6, -42), backrest(-10), pad('ankleN', 8, 8, 0, false)],
  },
  'leg-extension-reclined': {
    floor: 0,
    frames: [
      side({ ...SEATED, t: -45, h: -35, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [2, 2] }),
      side({ ...SEATED, t: -45, h: -35, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [86, 86], ft: [-86, -86] }),
    ],
    props: [...seat(6, -42), backrest(-45, 60), pad('ankleN', 8, 8, 0, false)],
  },
  'leg-curl-lying': {
    floor: 0,
    frames: [
      side({ t: 90, h: 70, ua: [140, 140], fa: [100, 100], th: [-88, -88], sh: [-88, -88], ft: [80, 80], anchor: ['hip', 0, -52] }),
      side({ t: 90, h: 70, ua: [140, 140], fa: [100, 100], th: [-88, -88], sh: [-176, -176], ft: [176, 176], anchor: ['hip', 0, -52] }),
    ],
    props: [rect(-60, -45, 110, 5), rect(-6, -40, 4, 40), pad('ankleN', 8, 8, 0, true)],
  },
  'leg-curl-seated': {
    floor: 0,
    frames: [
      side({ ...SEATED, t: -10, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [86, 86], ft: [-86, -86] }),
      side({ ...SEATED, t: -10, ua: [10, 10], fa: [40, 40], th: [88, 88], sh: [-8, -8] }),
    ],
    props: [...seat(6, -42), backrest(-10), pad('ankleN', 8, 8, 0, false), pad('kneeN', 22, 6, 0, true)],
  },
  'band-leg-curl': {
    floor: 0,
    frames: [side({ ...STAND, t: 6, th: [0, 2], sh: [0, 2], anchor: ['ankleF', 0, -5] }), side({ ...STAND, t: 12, th: [-30, 2], sh: [-30, 2], ft: [20, 0], anchor: ['ankleF', 0, -5] })],
    props: [band('ankleN', [40, -6]), rect(42, -20, 5, 20)],
  },
  'nordic-curl': {
    floor: 0,
    dur: 4,
    frames: [
      side({ t: 0, ua: [20, 20], fa: [60, 60], th: [0, 0], sh: [-90, -90], ft: [165, 165], anchor: ['kneeN', 0, -4] }),
      side({ t: 62, h: 60, ua: [70, 70], fa: [70, 70], th: [-62, -62], sh: [-90, -90], ft: [165, 165], anchor: ['kneeN', 0, -4] }),
    ],
    props: [pad('ankleN', 9, 9, 0, true), pad([0, -2], 18, 4)],
  },
  'hamstring-walkout': {
    floor: 0,
    frames: [
      side({ t: -112, h: -100, ua: [70, 70], fa: [80, 80], th: [64, 64], sh: [-24, -24], ft: [0, 0], anchor: ['shoulder', -40, -10] }),
      side({ t: -100, h: -95, ua: [70, 70], fa: [80, 80], th: [84, 84], sh: [46, 46], ft: [-60, -60], anchor: ['shoulder', -40, -10] }),
    ],
  },
  'hip-thrust': {
    floor: 0,
    frames: [
      side({ t: -50, h: -40, ua: [-50, -50], fa: [60, 60], th: [56, 56], sh: [-8, -8], anchor: ['shoulder', -24, -44] }),
      side({ t: -92, h: -70, ua: [-50, -50], fa: [70, 70], th: [92, 92], sh: [2, 2], anchor: ['shoulder', -24, -44] }),
    ],
    props: [...bench(-70, -24, -44), plate('hip', 11)],
  },
  'glute-bridge-machine': {
    floor: 0,
    frames: [
      side({ t: -50, h: -40, ua: [10, 10], fa: [90, 90], th: [56, 56], sh: [-8, -8], anchor: ['shoulder', -24, -44] }),
      side({ t: -92, h: -70, ua: [40, 40], fa: [90, 90], th: [92, 92], sh: [2, 2], anchor: ['shoulder', -24, -44] }),
    ],
    props: [...bench(-70, -24, -44), pad('hip', 22, 6, 0, true)],
  },
  'glute-kickback': {
    floor: 0,
    frames: [
      side({ t: 46, h: 40, ua: [70, 70], fa: [80, 80], th: [30, 8], sh: [-40, -8], anchor: ['ankleF', 0, -5] }),
      side({ t: 46, h: 40, ua: [70, 70], fa: [80, 80], th: [-40, 8], sh: [-60, -8], anchor: ['ankleF', 0, -5] }),
    ],
    props: [pad('ankleN', 7, 7, 0, true), rect(55, -100, 6, 100), grip('handN')],
  },
  'calf-raise-machine': standingCalf([pad('shoulder', 12, 6, 0, true), rect(-2, -160, 4, 20)], { ua: [-30, -30], fa: [150, 150] }),
  'calf-raise-db': standingCalf(dbs('handF', 'handN')),
  'calf-raise-barbell': standingCalf([plate('neck', 10)], { ua: [-40, -40], fa: [140, 140] }),
  'calf-raise-smith': standingCalf([plate('neck', 6), rect(-26, -180, 4, 180)], { ua: [-40, -40], fa: [140, 140] }),
  'calf-raise-bodyweight': standingCalf([rect(-6, -6, 26, 6)]),
  'seated-calf-db': seatedCalf([db('kneeN')]),
  'seated-calf-machine': seatedCalf([pad('kneeN', 16, 6, 0, true)]),
  'tibialis-raise': {
    floor: 0,
    frames: [
      side({ t: -2, ua: [0, 0], fa: [0, 0], th: [16, 16], sh: [16, 16], ft: [0, 0], anchor: ['heelN', 30, 0] }),
      side({ t: -2, ua: [0, 0], fa: [0, 0], th: [16, 16], sh: [16, 16], ft: [-36, -36], anchor: ['heelN', 30, 0] }),
    ],
    props: [rect(-14, -180, 5, 180)],
  },

  // ---------- core ----------
  'hanging-leg-raise': {
    floor: 0,
    frames: [
      side({ t: 0, ua: [178, 178], fa: [178, 178], th: [2, 2], sh: [2, 2], ft: [20, 20], anchor: ['handN', 0, -210] }),
      side({ t: -12, ua: [178, 178], fa: [178, 178], th: [104, 104], sh: [104, 104], ft: [-80, -80], anchor: ['handN', 0, -210] }),
    ],
    props: [bar(-210, -30, 30)],
  },
  'captains-chair': {
    floor: 0,
    frames: [
      side({ t: 0, ua: [0, 0], fa: [90, 90], th: [4, 4], sh: [2, 2], anchor: ['elbowN', 0, -118] }),
      side({ t: -6, ua: [0, 0], fa: [90, 90], th: [110, 110], sh: [20, 20], anchor: ['elbowN', 0, -118] }),
    ],
    props: [pad('elbowN', 30, 5, 0, false), rect(-22, -150, 6, 80), rect(-20, -118, 4, 118)],
  },
  'armrest-leg-raise': {
    floor: 0,
    frames: [
      side({ t: 0, ua: [0, 0], fa: [0, 0], hd: [90, 90], th: [60, 60], sh: [0, 0], anchor: ['wristN', 0, -70] }),
      side({ t: -6, ua: [0, 0], fa: [0, 0], hd: [90, 90], th: [112, 112], sh: [24, 24], anchor: ['wristN', 0, -70] }),
    ],
    props: [rect(-18, -70, 32, 4), rect(-14, -42, 30, 5), rect(-18, -70, 4, 70), rect(12, -66, 4, 66)],
  },
  'flat-leg-raise': {
    floor: 0,
    frames: [
      side({ t: -90, h: -90, ua: [90, 90], fa: [90, 90], th: [86, 86], sh: [86, 86], ft: [-86, -86], anchor: ['hip', 0, -9] }),
      side({ t: -90, h: -90, ua: [90, 90], fa: [90, 90], th: [172, 172], sh: [172, 172], ft: [-172, -172], anchor: ['hip', 0, -9] }),
    ],
  },
  'dragon-flag': {
    floor: 0,
    dur: 3.6,
    frames: [
      side({ t: -100, h: -90, ua: [-94, -94], fa: [-80, -80], th: [100, 100], sh: [100, 100], ft: [-100, -100], anchor: ['shoulder', -10, -55] }),
      side({ t: -168, h: -110, ua: [-94, -94], fa: [-80, -80], th: [168, 168], sh: [168, 168], ft: [-168, -168], anchor: ['shoulder', -10, -55] }),
    ],
    props: [...bench(-70, 30, -50), grip('handN')],
  },

  'crunch-machine': {
    floor: 0,
    frames: [side({ ...SEATED, t: -6, ua: [30, 30], fa: [160, 160] }), side({ ...SEATED, t: 28, h: 60, ua: [60, 60], fa: [190, 190] })],
    props: [...seat(4, -42), grip('handN')],
  },
  'floor-crunch': {
    floor: 0,
    frames: [
      side({ t: -90, h: -80, ua: [-150, -150], fa: [40, 40], th: [140, 140], sh: [30, 30], ft: [-10, -10], anchor: ['hip', 0, -9] }),
      side({ t: -50, h: -30, ua: [-150, -150], fa: [40, 40], th: [140, 140], sh: [30, 30], ft: [-10, -10], anchor: ['hip', 0, -9] }),
    ],
  },
  'cross-crunch': {
    floor: 0,
    frames: [
      side({ t: -90, h: -80, ua: [-150, -150], fa: [40, 40], th: [140, 90], sh: [30, 90], ft: [-10, -90], anchor: ['hip', 0, -9] }),
      side({ t: -50, h: -30, ua: [-150, -150], fa: [40, 40], th: [170, 90], sh: [80, 90], ft: [-60, -90], anchor: ['hip', 0, -9] }),
    ],
  },
  woodchop: {
    floor: 0,
    frames: [
      front({ tilt: 14, arm: [{ u: -136, f: -136 }, { u: 167, f: 167 }], leg: { u: 12, f: 8 }, anchor: ['ankleL', -18, -5] }),
      front({ tilt: -18, arm: [{ u: 14, f: 12 }, { u: -58, f: -58 }], leg: { u: 12, f: 8 }, anchor: ['ankleL', -18, -5] }),
    ],
    props: [cable('handR', [60, -170]), pulley(60, -170), grip('handR')],
  },
  // Hanging windshield wipers in a full circle: straight legs raised, tracing a cone.
  windmill: windmill(),

  'side-plank-dip': {
    floor: 0,
    frames: [
      front({ rot: -80, arm: [{ u: 74, f: 74, sf: 0.25 }, { u: 4, f: 4 }], leg: [{ u: 10, f: 10 }, { u: -10, f: -10 }], anchor: ['elbowL', -70, -4] }),
      front({ rot: -66, arm: [{ u: 74, f: 74, sf: 0.25 }, { u: 4, f: 4 }], leg: [{ u: -12, f: -12 }, { u: 12, f: 12 }], anchor: ['elbowL', -70, -4] }),
    ],
  },

  'neck-routine': {
    floor: 0,
    frames: [side({ ...SEATED, h: -28 }), side({ ...SEATED, h: 30 })],
    props: seat(4, -42),
  },

  // ---------- cardio ----------
  running: {
    floor: 0,
    loop: true,
    dur: 1.1,
    frames: [
      side({ t: 12, ua: [-40, 40], fa: [60, 120], th: [40, -20], sh: [-10, -70], ft: [0, 30], anchor: ['hip', 0, -96] }),
      side({ t: 12, ua: [40, -40], fa: [120, 60], th: [-20, 40], sh: [-70, -10], ft: [30, 0], anchor: ['hip', 0, -96] }),
    ],
    props: [rect(-60, -4, 120, 4), rect(40, -100, 4, 96, -10)],
  },
};

// camera angles (degrees from the front toward the figure's left) where the automatic
// choice hides the worked muscles or the movement
const AZ: Record<string, number> = {
  'atg-split-squat': 76, 'bench-press-db': 65, 'push-up': 65, 'decline-push-up': 70, 'cable-press': 60, 'chest-fly': 35,
  'reverse-fly-db': 25, 'band-pull-apart': 150, 'face-pull': 140, 'face-pull-band': 140, 'rotator-cuff': 150, 'cable-row-standing': 115,
  'one-arm-row': 75, 'back-extension': 80, 'rdl-cable': 105, 'shrug-bar': 30, 'incline-curl': 40, 'curl-cable': 60,
  'curl-machine': 45, 'triceps-overhead': 100, 'triceps-overhead-cable': 110, 'triceps-overhead-band': 100,
  'triceps-machine': 105, pushdown: 110, 'pistol-squat': 80, 'leg-press-45': 65, 'leg-press-seated': 70,
  'calf-press': 90, 'leg-curl-lying': 120, 'leg-curl-seated': 90, 'hamstring-walkout': 105, 'hip-thrust': 115,
  'glute-bridge-machine': 115, 'calf-raise-machine': 125, 'calf-raise-db': 125, 'calf-raise-barbell': 125,
  'calf-raise-smith': 125, 'calf-raise-bodyweight': 125, 'seated-calf-db': 118, 'seated-calf-machine': 118,
  'captains-chair': 40, 'armrest-leg-raise': 75, 'floor-crunch': 40, windmill: 62, 'side-plank-dip': 20, running: 85,
};
for (const [k, a] of Object.entries(AZ)) PATTERNS[k].az = a;
