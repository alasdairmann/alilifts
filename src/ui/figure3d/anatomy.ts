// A 3D écorché figure: grey bones and body forms, with every muscle built as a bundle of
// spindles stretched between its real attachment points on two bones. When a joint moves
// the spindles lengthen or shorten and get thinner or fatter (volume stays about the
// same), so the fibres visibly stretch and contract. Units are roughly centimetres.
//
// Axes: +Y up, +Z the way the body faces, +X the body's left. Points are written for the
// left side and mirrored for the right.

import * as THREE from 'three';
import type { BodyPart } from '../../shared/model';

export type Side = 'L' | 'R';
export type BoneKey = 'P' | 'T' | 'H' | 'U' | 'F' | 'N' | 'Th' | 'S' | 'Ft';
type V3 = [number, number, number];

// segment lengths measured from the BodyParts3D skeleton (cm)
export const LEN = { torso: 49.7, neck: 65.8, upper: 27.3, fore: 25.1, thigh: 44, shin: 38.9 };
export const SHOULDER: V3 = [15, 49.7, 0];
export const HIP: V3 = [8.15, 0, 0];

// ---------- muscles ----------

interface MuscleDef {
  part: BodyPart;
  a: [BoneKey, V3]; // origin
  b: [BoneKey, V3]; // insertion
  r: number; // belly radius
  flat?: number; // squash across the body surface (0..1)
  n?: V3; // outward normal for flat muscles, in the origin bone's frame
  peak?: number; // where along the muscle the belly is widest (0..1)
}

const M: MuscleDef[] = [];
const BULK = 1.32;
const add = (part: BodyPart, a: [BoneKey, V3], b: [BoneKey, V3], r: number, o: Partial<MuscleDef> = {}) => M.push({ part, a, b, r: r * BULK, ...o });
/** A fan: several fibres from points along an origin line to one insertion (or a line). */
function fan(part: BodyPart, from: [BoneKey, V3[]], to: [BoneKey, V3[]], r: number, o: Partial<MuscleDef> = {}) {
  const [fa, fp] = from;
  const [ta, tp] = to;
  fp.forEach((p, i) => add(part, [fa, p], [ta, tp[Math.min(i, tp.length - 1)] ?? tp[0]], r, o));
}

// Neck
add('Neck', ['H', [4.6, 14, -1.5]], ['T', [2, 51, 8]], 1.7, { peak: 0.45 });
add('Neck', ['H', [2.5, 14, -6]], ['T', [3, 52, -6]], 2.2);
// Trapezius: upper fibres = Traps, middle and lower = Upper Back
fan('Traps', ['H', [[1.5, 15, -6.5]]], ['T', [[15, 52, -3]]], 2.4, { flat: 0.55, n: [0, 0.4, -1] });
fan('Traps', ['T', [[1, 53, -8], [1, 49, -10.5]]], ['T', [[13, 51.5, -6], [11, 49.5, -9]]], 2.4, { flat: 0.5, n: [0, 0.6, -1] });
fan('Upper Back', ['T', [[1, 44, -11.5], [1, 38, -11.5], [1, 31, -11]]], ['T', [[9.5, 48, -10.5], [9, 47, -10.8], [8.5, 46, -11]]], 2.0, { flat: 0.45, n: [0, 0, -1] });
// Rhomboids and teres major
fan('Upper Back', ['T', [[1, 46.5, -10.5], [1, 42, -11]]], ['T', [[7.5, 44, -10.5], [8, 38, -10.5]]], 1.6, { flat: 0.6, n: [0, 0, -1] });
add('Upper Back', ['T', [10.5, 34.5, -9]], ['U', [-1.2, -6, -0.5]], 2.0);
// Rotator cuff (infraspinatus / teres minor)
fan('Rotator Cuff', ['T', [[9, 43, -10], [10, 38.5, -9.5]]], ['U', [[1, -0.5, -3], [1.5, -2, -2.6]]], 1.9, { flat: 0.6, n: [0, 0, -1] });
// Deltoid
add('Front Delts', ['T', [10.5, 52, 5.5]], ['U', [2.2, -15, 1.4]], 3.0, { peak: 0.38, flat: 0.75, n: [0.5, 0.2, 1] });
add('Side Delts', ['T', [18.5, 52.5, 0.5]], ['U', [2.9, -15, 0]], 3.3, { peak: 0.38, flat: 0.75, n: [1, 0.3, 0] });
add('Rear Delts', ['T', [14.5, 51, -6.5]], ['U', [2.2, -15, -1.4]], 3.0, { peak: 0.38, flat: 0.75, n: [0.5, 0.2, -1] });
// Pectoralis major: clavicular to abdominal fibres
fan(
  'Chest',
  ['T', [[6, 52.2, 7.5], [1.5, 49, 10], [1.5, 44.5, 11.5], [1.5, 40, 12.2], [2, 35.5, 12.2], [5, 32, 11.5]]],
  ['U', [[1.8, -7, 2.6], [1.8, -6.5, 2.6], [1.6, -6, 2.6], [1.4, -5.5, 2.4], [1.2, -5, 2.2], [1, -4.5, 2]]],
  2.6,
  { flat: 0.42, n: [0.1, 0, 1], peak: 0.4 },
);
// Latissimus dorsi
fan(
  'Lats',
  ['T', [[1, 36, -11.2], [1, 29, -10.8], [1, 22, -10], [6, 14, -9], [11, 13, -6]]],
  ['U', [[-1, -6, 1.4], [-1, -6.3, 1.4], [-1, -6.6, 1.3], [-0.8, -6.9, 1.2], [-0.6, -7.2, 1.1]]],
  2.8,
  { flat: 0.42, n: [0.55, 0, -1], peak: 0.45 },
);
// Abs: rectus abdominis in four blocks, then the obliques
const ABS: V3[] = [
  [3.6, 2, 9.2],
  [3.9, 9, 10.8],
  [4.1, 16, 11.6],
  [4.1, 23, 12],
  [4.4, 30.5, 11.2],
];
for (let i = 0; i < 4; i++) add('Abs', ['T', ABS[i]], ['T', ABS[i + 1]], 3.0, { flat: 0.38, n: [0, 0, 1] });
fan('Obliques', ['T', [[11.8, 30, 5], [12.8, 25, 3], [12.5, 20, 1]]], ['T', [[8.5, 6, 8.5], [11, 8, 5], [12.5, 9, 0.5]]], 2.6, { flat: 0.5, n: [1, 0, 0.5] });
// Erector spinae
add('Lower Back', ['P', [3, 5, -10]], ['T', [3.2, 24, -11]], 2.5, { flat: 0.7, n: [0, 0, -1] });
add('Lower Back', ['T', [3.2, 18, -10.5]], ['T', [3.4, 38, -11.3]], 2.0, { flat: 0.7, n: [0, 0, -1] });
// Glutes: maximus fan, then medius
fan('Glutes', ['P', [[2, 4, -10.5], [6.5, 8.5, -9.5], [11, 7.5, -6]]], ['Th', [[2.5, -9, -3], [3.5, -7, -2], [4.5, -3.5, -0.5]]], 3.6, { flat: 0.7, n: [0.4, 0, -1], peak: 0.45 });
add('Glutes', ['P', [12.5, 8, -2]], ['Th', [4.5, -1, -0.5]], 2.8, { flat: 0.7, n: [1, 0, 0] });
// Quads: rectus femoris crosses the hip, vasti start on the femur
add('Quads', ['P', [6.5, 2, 6.5]], ['S', [0, -3, 3.8]], 3.4, { peak: 0.5 });
add('Quads', ['Th', [4.6, -6, 0.5]], ['S', [1.2, -2, 3.6]], 3.6, { peak: 0.45 });
add('Quads', ['Th', [-2.5, -16, 1.5]], ['S', [-1.2, -2, 3.6]], 3.2, { peak: 0.68 });
// Hamstrings
add('Hamstrings', ['P', [5, -4.5, -6.5]], ['S', [3, -4, -2]], 3.2);
add('Hamstrings', ['P', [4, -4.5, -6.5]], ['S', [-2.5, -5, -2]], 3.0);
// Adductors
fan('Adductors', ['P', [[2.5, -3, 5.5], [4, -5, 2]]], ['Th', [[-2.5, -18, 0], [-2.5, -30, -0.5]]], 2.8, { peak: 0.35 });
// Calves: two gastrocnemius heads and the soleus underneath
add('Calves', ['Th', [-2.6, -41.5, -2]], ['Ft', [0, -1, -4.6]], 3.3, { peak: 0.3 });
add('Calves', ['Th', [2.6, -41.5, -2]], ['Ft', [0, -1, -4.6]], 3.0, { peak: 0.3 });
add('Calves', ['S', [0, -12, -2.2]], ['Ft', [0, -0.5, -4]], 2.6, { peak: 0.5 });
// Tibialis anterior
add('Tibialis', ['S', [2, -4, 2.4]], ['Ft', [-0.8, -2.8, 6.5]], 1.9, { peak: 0.35 });
// Biceps: long and short head from the shoulder blade to the forearm
add('Biceps', ['T', [15, 50, 1]], ['F', [0, -3, 1.6]], 2.4, { peak: 0.62 });
add('Biceps', ['T', [12, 47.5, 4.5]], ['F', [-0.4, -3, 1.6]], 2.3, { peak: 0.62 });
// Triceps: long head from the shoulder blade, lateral and medial heads from the humerus
add('Triceps', ['T', [14.5, 45, -4]], ['F', [0, 1.5, -2.6]], 2.6, { peak: 0.5 });
add('Triceps', ['U', [2.2, -6, -2]], ['F', [0.4, 1.2, -2.4]], 2.4, { peak: 0.45 });
add('Triceps', ['U', [-1.6, -11, -2]], ['F', [-0.4, 1.2, -2.4]], 2.2, { peak: 0.5 });
// Forearm: flexors, brachioradialis, extensors
add('Forearms', ['U', [-2.6, -29, 0.6]], ['F', [-0.6, -22, 1.2]], 2.1, { peak: 0.25 });
add('Forearms', ['U', [2.6, -21, 1]], ['F', [1.6, -23, 0.6]], 2.1, { peak: 0.35 });
add('Forearms', ['U', [2.6, -29, -0.6]], ['F', [0.6, -22, -1.4]], 2.0, { peak: 0.25 });

// ---------- materials ----------

let fibreTex: THREE.Texture | null = null;
function fibres(): THREE.Texture {
  if (fibreTex) return fibreTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2f2f2';
  g.fillRect(0, 0, 128, 256);
  // fine fibres running along the muscle
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * 128 + rnd() * 1.5;
    const shade = 110 + Math.floor(rnd() * 70);
    g.strokeStyle = `rgba(${shade},${shade},${shade},${0.5 + rnd() * 0.4})`;
    g.lineWidth = 0.6 + rnd() * 1.1;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + rnd() * 2 - 1, 85, x + rnd() * 2 - 1, 170, x, 256);
    g.stroke();
  }
  // pale tendons at both ends
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.07, 'rgba(255,255,255,0)');
  grad.addColorStop(0.93, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.95)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);
  fibreTex = new THREE.CanvasTexture(c);
  fibreTex.colorSpace = THREE.SRGBColorSpace;
  fibreTex.anisotropy = 4;
  return fibreTex;
}

export interface Mats {
  idle: THREE.Material;
  hot: THREE.Material;
  warm: THREE.Material;
  bone: THREE.Material;
  skin: THREE.Material;
  kit: THREE.Material;
  kitDark: THREE.Material;
  band: THREE.Material;
}

export function makeMaterials(): Mats {
  const tex = fibres();
  const muscle = (color: string, emissive = '#000000') =>
    new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.55, metalness: 0, emissive, emissiveIntensity: 0.18 });
  return {
    idle: muscle('#c9ccd2'),
    hot: muscle('#ff7a00', '#ff5a00'),
    warm: muscle('#ffb35c', '#ff8a2a'),
    bone: new THREE.MeshStandardMaterial({ color: '#a7acb4', roughness: 0.75 }),
    skin: new THREE.MeshStandardMaterial({ color: '#b9bdc4', roughness: 0.7 }),
    kit: new THREE.MeshStandardMaterial({ color: '#7b818a', roughness: 0.5, metalness: 0.35 }),
    kitDark: new THREE.MeshStandardMaterial({ color: '#3f444b', roughness: 0.45, metalness: 0.5 }),
    band: new THREE.MeshStandardMaterial({ color: '#4c8bf5', roughness: 0.6 }),
  };
}

// ---------- geometry ----------

/** Unit spindle: length 1 along +Y, radius 1 at the belly, tapering to tendons. */
function spindle(peak: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 22;
  const p = Math.log(0.5) / Math.log(peak);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = Math.max(0.12, Math.pow(Math.sin(Math.PI * Math.pow(t, p)), 0.85));
    pts.push(new THREE.Vector2(i === 0 || i === n ? 0.05 : r, t));
  }
  return new THREE.LatheGeometry(pts, 18);
}
const spindleCache = new Map<number, THREE.BufferGeometry>();
const spindleFor = (peak: number) => {
  const k = Math.round(peak * 20) / 20;
  if (!spindleCache.has(k)) spindleCache.set(k, spindle(k));
  return spindleCache.get(k)!;
};

function ellipsoid(mat: THREE.Material, c: V3, r: V3): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  m.position.set(...c);
  m.scale.set(...r);
  return m;
}
function capsule(mat: THREE.Material, len: number, r0: number, r1 = r0): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r0, r1, len, 14, 1);
  const m = new THREE.Mesh(g, mat);
  m.position.y = -len / 2;
  return m;
}

// ---------- the rig ----------

export interface Bones {
  root: THREE.Group;
  P: THREE.Group;
  T: THREE.Group;
  H: THREE.Group;
  U: Record<Side, THREE.Group>;
  F: Record<Side, THREE.Group>;
  N: Record<Side, THREE.Group>;
  Th: Record<Side, THREE.Group>;
  S: Record<Side, THREE.Group>;
  Ft: Record<Side, THREE.Group>;
}

interface MuscleInst {
  def: MuscleDef;
  side: Side;
  mesh: THREE.Mesh;
  rest: number;
  a: THREE.Vector3;
  b: THREE.Vector3;
  n: THREE.Vector3;
}

export interface Figure {
  bones: Bones;
  setTargets(parts: BodyPart[]): void;
  /** Re-fit every muscle between its attachments; call after moving bones. */
  update(): void;
  joint(name: string): THREE.Vector3;
}

const mirror = (v: V3, side: Side): V3 => (side === 'L' ? v : [-v[0], v[1], v[2]]);

export function buildFigure(mats: Mats): Figure {
  const g = () => new THREE.Group();
  const root = g();
  const P = g();
  const T = g();
  const H = g();
  root.add(P);
  P.add(T);
  H.position.set(0, LEN.neck, 0);
  T.add(H);
  const sides = (fn: (s: Side) => THREE.Group) => ({ L: fn('L'), R: fn('R') });
  const U = sides((s) => {
    const b = g();
    b.position.set(...mirror(SHOULDER, s));
    T.add(b);
    return b;
  });
  const F = sides((s) => {
    const b = g();
    b.position.set(0, -LEN.upper, 0);
    U[s].add(b);
    return b;
  });
  const N = sides((s) => {
    const b = g();
    b.position.set(0, -LEN.fore, 0);
    F[s].add(b);
    return b;
  });
  const Th = sides((s) => {
    const b = g();
    b.position.set(...mirror(HIP, s));
    P.add(b);
    return b;
  });
  const S = sides((s) => {
    const b = g();
    b.position.set(0, -LEN.thigh, 0);
    Th[s].add(b);
    return b;
  });
  const Ft = sides((s) => {
    const b = g();
    b.position.set(0, -LEN.shin, 0);
    S[s].add(b);
    return b;
  });
  const bones: Bones = { root, P, T, H, U, F, N, Th, S, Ft };

  // body forms under the muscles
  const { skin } = mats;
  T.add(ellipsoid(skin, [0, 38, -0.5], [12, 14, 9.8]));
  T.add(ellipsoid(skin, [0, 21, 0.5], [11, 11, 9]));
  P.add(ellipsoid(skin, [0, 3, -1], [13.2, 8.5, 9.6]));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5, 11, 14), skin);
  neck.position.set(0, 4, 0);
  H.add(neck);
  H.add(ellipsoid(skin, [0, 19, 1], [7.8, 10.2, 9.2]));
  H.add(ellipsoid(skin, [0, 12.8, 4.2], [6, 4.2, 5.4]));
  for (const s of ['L', 'R'] as Side[]) {
    U[s].add(capsule(skin, LEN.upper, 4.4, 3.4));
    U[s].add(ellipsoid(skin, [0, 0, 0], [5.4, 5.4, 5.4]));
    F[s].add(capsule(skin, LEN.fore, 3.4, 2.2));
    F[s].add(ellipsoid(skin, [0, 0, -0.4], [3.6, 3.6, 3.6]));
    N[s].add(ellipsoid(skin, [0, -4.5, 0.4], [1.8, 5, 3.6]));
    N[s].add(ellipsoid(skin, [0, -0.5, 0], [1.8, 1.8, 2.6]));
    Th[s].add(capsule(skin, LEN.thigh, 6.6, 4.4));
    Th[s].add(ellipsoid(skin, [0, 0, 0], [6.6, 6.6, 6.6]));
    S[s].add(capsule(skin, LEN.shin, 4.2, 2.6));
    S[s].add(ellipsoid(skin, [0, 0, 0.6], [4.8, 4.8, 5]));
    Ft[s].add(ellipsoid(skin, [0, -2.2, 7.5], [3.8, 2.8, 11]));
    Ft[s].add(ellipsoid(skin, [0, -1.2, -1.5], [3, 3.6, 3.6]));
  }

  const boneOf = (k: BoneKey, s: Side): THREE.Object3D =>
    k === 'P' ? P : k === 'T' ? T : k === 'H' ? H : (bones[k] as Record<Side, THREE.Group>)[s];

  // muscles
  const inst: MuscleInst[] = [];
  const scene = root;
  for (const def of M) {
    for (const side of ['L', 'R'] as Side[]) {
      const mesh = new THREE.Mesh(spindleFor(def.peak ?? 0.5), mats.idle);
      scene.add(mesh);
      inst.push({ def, side, mesh, rest: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), n: new THREE.Vector3() });
    }
  }

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const rootInv = new THREE.Matrix4();
  const q = new THREE.Quaternion();

  function locate(m: MuscleInst) {
    const { def, side } = m;
    tmpA.set(...mirror(def.a[1], side));
    tmpB.set(...mirror(def.b[1], side));
    boneOf(def.a[0], side).localToWorld(tmpA);
    boneOf(def.b[0], side).localToWorld(tmpB);
    // into the root's frame (muscles are children of the root)
    tmpA.applyMatrix4(rootInv);
    tmpB.applyMatrix4(rootInv);
    m.a.copy(tmpA);
    m.b.copy(tmpB);
    const nv = def.n ? mirror(def.n, side) : ([side === 'L' ? 1 : -1, 0, 0.3] as V3);
    m.n.set(...nv);
    const ob = boneOf(def.a[0], side);
    ob.getWorldQuaternion(q);
    m.n.applyQuaternion(q);
    root.getWorldQuaternion(q);
    m.n.applyQuaternion(q.invert());
  }

  function fit(m: MuscleInst) {
    locate(m);
    dir.subVectors(m.b, m.a);
    const L = Math.max(0.5, dir.length());
    dir.divideScalar(L);
    if (!m.rest) m.rest = L;
    const k = Math.min(1.5, Math.max(0.72, Math.sqrt(m.rest / L)));
    nrm.copy(m.n).addScaledVector(dir, -m.n.dot(dir));
    if (nrm.lengthSq() < 1e-6) nrm.set(0, 0, 1).addScaledVector(dir, -dir.z);
    nrm.normalize();
    xAxis.crossVectors(dir, nrm).normalize();
    basis.makeBasis(xAxis, dir, nrm);
    m.mesh.quaternion.setFromRotationMatrix(basis);
    m.mesh.position.copy(m.a);
    const r = m.def.r * k;
    m.mesh.scale.set(r, L, r * (m.def.flat ?? 1));
  }

  function update() {
    root.updateMatrixWorld(true);
    rootInv.copy(root.matrixWorld).invert();
    for (const m of inst) fit(m);
  }
  // rest lengths in the neutral standing pose
  update();

  return {
    bones,
    update,
    setTargets(parts) {
      for (const m of inst) {
        const i = parts.indexOf(m.def.part);
        m.mesh.material = i === 0 ? mats.hot : i > 0 ? mats.warm : mats.idle;
      }
    },
    joint(name) {
      return jointPos(bones, name);
    },
  };
}

/** World position of a named point on the figure. */
export function jointPos(b: Bones, name: string): THREE.Vector3 {
  const v = new THREE.Vector3();
  const side = (name.endsWith('L') ? 'L' : 'R') as Side;
  const base = name.slice(0, -1);
  const at = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(v.set(x, y, z));
  switch (name) {
    case 'hip':
      return at(b.P);
    case 'shoulder':
      return at(b.T, 0, LEN.torso, 0);
    case 'neck':
      return at(b.T, 0, 57, 0); // base of the neck (C7), where a bar rests
    case 'head':
      return at(b.H, 0, 19, 1);
    case 'back':
      return at(b.T, 0, 30, -16);
    case 'chest':
      return at(b.T, 0, 32, 17);
    case 'handMid':
      return jointPos(b, 'handL').add(jointPos(b, 'handR')).multiplyScalar(0.5);
  }
  switch (base) {
    case 'shoulder':
      return at(b.U[side]);
    case 'elbow':
      return at(b.F[side]);
    case 'wrist':
      return at(b.N[side]);
    case 'hand':
      // where a handle sits: across the palm at the knuckles, where the fingers wrap round it
      return at(b.N[side], 0, -8, 2.8);
    case 'knee':
      return at(b.S[side]);
    case 'ankle':
      return at(b.Ft[side]);
    case 'toe':
      return at(b.Ft[side], 0, -5, 19.5);
    case 'heel':
      return at(b.Ft[side], 0, -5, -4.5);
  }
  return at(b.P);
}
