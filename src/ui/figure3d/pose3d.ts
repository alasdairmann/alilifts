// Turns the 2D keyframes in ../figure/patterns.ts into 3D bone rotations.
//
// Side-view poses: the 2D x axis (forward) becomes +Z, 2D down becomes -Y, and the near
// limbs are the body's left. A shortened limb (us/fs) swings out to that side.
// Front/back poses: 2D x becomes X (mirrored for the back view) and a shortened limb
// points forward (+Z), or backward for a shin.

import * as THREE from 'three';
import type { FrontPose, LimbF, Pose, SidePose } from '../figure/rig';
import type { Bones, Side } from './anatomy';
import { jointPos } from './anatomy';

const DEG = Math.PI / 180;
const HEAD_UP = 8;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

/** Extra 3D-only overrides a pattern can give per frame. */
export interface Extra3D {
  /** limb directions in world space, e.g. { thighL: [x,y,z] } */
  dir?: Record<string, [number, number, number]>;
  /** forearm twist etc. are not modelled */
}

interface Orients {
  P: THREE.Quaternion;
  T: THREE.Quaternion;
  H: THREE.Quaternion;
  elev: number;
  limbs: Record<string, THREE.Vector3>; // world directions for U/F/N/Th/S per side, and Ft
}

const axisQ = (axis: THREE.Vector3, deg: number) => new THREE.Quaternion().setFromAxisAngle(axis, deg * DEG);

function sideDir(a: number, s: number, lat: number): THREE.Vector3 {
  const c = Math.sqrt(Math.max(0, 1 - s * s));
  return new THREE.Vector3(lat * c, -Math.cos(a * DEG) * s, Math.sin(a * DEG) * s).normalize();
}

function fromSide(p: SidePose): Orients {
  const t = axisQ(X, p.t);
  const limbs: Record<string, THREE.Vector3> = {};
  (['L', 'R'] as Side[]).forEach((s, i) => {
    const lat = s === 'L' ? 1 : -1;
    limbs['U' + s] = sideDir(p.ua[i], p.us?.[i] ?? 1, lat);
    limbs['F' + s] = sideDir(p.fa[i], p.fs?.[i] ?? 1, lat);
    limbs['N' + s] = sideDir(p.hd?.[i] ?? p.fa[i], p.fs?.[i] ?? 1, lat);
    limbs['Th' + s] = sideDir(p.th[i], 1, lat);
    limbs['S' + s] = sideDir(p.sh[i], 1, lat);
    const f = (p.ft?.[i] ?? 0) * DEG;
    limbs['Ft' + s] = new THREE.Vector3(0, -Math.sin(f), Math.cos(f));
  });
  // the anatomy's rest head looks slightly down; lift it so an upright head reads as neutral
  const T = t.clone().multiply(axisQ(Y, p.tw ?? 0));
  return { P: t, T, H: axisQ(X, (p.h ?? p.t) - HEAD_UP).multiply(axisQ(Y, p.tw ?? 0)), elev: 0, limbs };
}

function fromFront(p: FrontPose): Orients {
  const back = p.view === 'back';
  const sg = back ? 1 : -1; // 2D clockwise as a rotation about Z
  const mx = back ? -1 : 1; // 2D x to world X
  const tilt = p.tilt ?? 0;
  const R = axisQ(Z, sg * (p.rot ?? 0));
  const T = R.clone().multiply(axisQ(Z, sg * tilt)).multiply(axisQ(Y, p.tw ?? 0));
  const H = T.clone().multiply(axisQ(Z, sg * (p.head ?? 0))).multiply(axisQ(X, -HEAD_UP));
  const limbs: Record<string, THREE.Vector3> = {};
  const rot2 = (deg: number): [number, number] => [-Math.sin(deg * DEG), Math.cos(deg * DEG)];
  const world = (deg: number, s: number, depth: number) => {
    const [dx, dy] = rot2(deg + (p.rot ?? 0));
    const c = Math.sqrt(Math.max(0, 1 - s * s));
    return new THREE.Vector3(mx * dx * s, -dy * s, depth * c).normalize();
  };
  // viewer's left is the body's right from the front, the body's left from behind
  const sideOf = (i: 0 | 1): Side => (back ? (i === 0 ? 'L' : 'R') : i === 0 ? 'R' : 'L');
  ([0, 1] as const).forEach((i) => {
    const m = i === 0 ? 1 : -1;
    const s = sideOf(i);
    const a: LimbF = p.arm[i];
    const l: LimbF = p.leg[i];
    limbs['U' + s] = world((a.u + tilt * m) * m, a.su ?? 1, 1);
    limbs['F' + s] = world((a.f + tilt * m) * m, a.sf ?? 1, 1);
    limbs['N' + s] = world(((a.hd ?? a.f) + tilt * m) * m, a.sf ?? 1, 1);
    limbs['Th' + s] = world((l.u + tilt * m) * m, l.su ?? 1, 1);
    limbs['S' + s] = world((l.f + tilt * m) * m, l.sf ?? 1, -1);
    limbs['Ft' + s] = FWD.clone().applyQuaternion(R);
  });
  return { P: R.clone().multiply(axisQ(Y, p.pt ?? 0)), T, H, elev: p.elev ?? 0, limbs };
}

const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();

/** Set a child's world rotation: the parent's, swung so the bone's rest axis points along dir. */
function swing(parentWorld: THREE.Quaternion, rest: THREE.Vector3, dir: THREE.Vector3): THREE.Quaternion {
  tmpV.copy(rest).applyQuaternion(parentWorld);
  return new THREE.Quaternion().setFromUnitVectors(tmpV, dir).multiply(parentWorld);
}

function setWorld(obj: THREE.Object3D, parentWorld: THREE.Quaternion, world: THREE.Quaternion) {
  obj.quaternion.copy(tmpQ.copy(parentWorld).invert().multiply(world));
}

export function applyPose(b: Bones, pose: Pose, extra?: Extra3D): void {
  const o = pose.view === 'side' ? fromSide(pose) : fromFront(pose);
  if (extra?.dir) for (const [k, v] of Object.entries(extra.dir)) o.limbs[k] = new THREE.Vector3(...v).normalize();
  b.root.position.set(0, 0, 0);
  b.root.quaternion.identity();
  b.P.quaternion.copy(o.P);
  setWorld(b.T, o.P, o.T);
  setWorld(b.H, o.T, o.H);
  for (const s of ['L', 'R'] as Side[]) {
    b.U[s].position.y = 48 + o.elev * 5;
    const u = swing(o.T, DOWN, o.limbs['U' + s]);
    setWorld(b.U[s], o.T, u);
    const f = swing(u, DOWN, o.limbs['F' + s]);
    setWorld(b.F[s], u, f);
    const n = swing(f, DOWN, o.limbs['N' + s]);
    setWorld(b.N[s], f, n);
    const th = swing(o.P, DOWN, o.limbs['Th' + s]);
    setWorld(b.Th[s], o.P, th);
    const sh = swing(th, DOWN, o.limbs['S' + s]);
    setWorld(b.S[s], th, sh);
    const ft = swing(sh, FWD, o.limbs['Ft' + s]);
    setWorld(b.Ft[s], sh, ft);
  }
  // anchor
  b.root.updateMatrixWorld(true);
  const [name, ax, ay] = pose.anchor;
  const j = jointPos(b, mapJoint(pose, name));
  const target = map2D(pose, ax, ay);
  if (pose.view === 'side') b.root.position.set(0, target.y - j.y, target.z - j.z);
  else b.root.position.set(target.x - j.x, target.y - j.y, 0);
  b.root.updateMatrixWorld(true);
}

/** A 2D scene point in 3D (the free axis is 0). */
export function map2D(pose: Pose | { view: Pose['view'] }, x: number, y: number): THREE.Vector3 {
  if (pose.view === 'side') return new THREE.Vector3(0, -y, x);
  return new THREE.Vector3(pose.view === 'back' ? -x : x, -y, 0);
}

/** 2D joint names (handN, ankleL ...) to the figure's (handL, ankleR ...). */
export function mapJoint(pose: { view: Pose['view'] }, name: string): string {
  const last = name.slice(-1);
  const base = name.slice(0, -1);
  if (pose.view === 'side') {
    if (last === 'N') return base + 'L';
    if (last === 'F') return base + 'R';
    return name;
  }
  if (last === 'L' || last === 'R') {
    const viewerLeft = last === 'L';
    const back = pose.view === 'back';
    return base + (back ? (viewerLeft ? 'L' : 'R') : viewerLeft ? 'R' : 'L');
  }
  return name;
}
