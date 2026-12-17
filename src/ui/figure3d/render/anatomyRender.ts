// Dev-only renderer for the exercise guide animations.
//
// It takes the real BodyParts3D / Z-Anatomy muscle and bone meshes (CC BY-SA), skins them
// to the simple pose rig in ../anatomy.ts, and draws them as a textbook illustration:
// pale grey muscles with fibre strokes, dark outlines, and the worked
// muscles in red. The frames it makes are saved as looping WebP files that the app shows;
// the meshes themselves never ship.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import type { BodyPart } from '../../../shared/model';
import { buildFigure, makeMaterials, type Bones, type Figure, type Mats } from '../anatomy';
import { applyPose, mapJoint } from '../pose3d';
import { buildProps, frameAt, type Live, type Pattern3D } from '../Figure3D';

type V3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- which meshes count as which body part ----------

const PART_MATCH: Record<BodyPart, RegExp | null> = {
  Chest: /pectoralis major/,
  'Front Delts': /clavicular part of (left|right) deltoid/,
  'Side Delts': /acromial part of (left|right) deltoid/,
  'Rear Delts': /spinal part of (left|right) deltoid/,
  'Rotator Cuff': /infraspinatus|supraspinatus|teres minor|subscapularis/,
  Lats: /latissimus/,
  'Upper Back': /rhomboid|teres major|transverse part of (left|right) trapezius|ascending part of (left|right) trapezius/,
  Traps: /descending part of (left|right) trapezius/,
  'Lower Back': /iliocostalis|longissimus|spinalis thoracis|multifidus lumborum|quadratus lumborum/,
  Biceps: /biceps brachii|(left|right) brachialis$/,
  Triceps: /triceps brachii|anconeus/,
  Forearms: /brachioradialis|carpi|palmaris longus|flexor digitorum superficialis|extensor digitorum$|pronator teres|supinator/,
  Abs: /rectus abdominis|pyramidalis/,
  Obliques: /external oblique|internal oblique/,
  Glutes: /gluteus/,
  Quads: /rectus femoris|vastus/,
  Hamstrings: /biceps femoris|semitendinosus|semimembranosus/,
  Adductors: /adductor (longus|brevis|magnus)|gracilis|pectineus/,
  Calves: /gastrocnemius|soleus/,
  Tibialis: /tibialis anterior/,
  Neck: /sternocleidomastoid|splenius|scalenus/,
  Cardio: null,
};

// ---------- the rig's bones, as seen by the skinning ----------

type BoneId = 'P' | 'T' | 'H' | 'UL' | 'FL' | 'NL' | 'UR' | 'FR' | 'NR' | 'ThL' | 'SL' | 'FtL' | 'ThR' | 'SR' | 'FtR';
const BONES: BoneId[] = ['P', 'T', 'H', 'UL', 'FL', 'NL', 'UR', 'FR', 'NR', 'ThL', 'SL', 'FtL', 'ThR', 'SR', 'FtR'];
const NBR: Record<BoneId, BoneId[]> = {
  P: ['T', 'ThL', 'ThR'],
  T: ['P', 'H', 'UL', 'UR'],
  H: ['T'],
  UL: ['T', 'FL'],
  FL: ['UL', 'NL'],
  NL: ['FL'],
  UR: ['T', 'FR'],
  FR: ['UR', 'NR'],
  NR: ['FR'],
  ThL: ['P', 'SL'],
  SL: ['ThL', 'FtL'],
  FtL: ['SL'],
  ThR: ['P', 'SR'],
  SR: ['ThR', 'FtR'],
  FtR: ['SR'],
};
// how wide the blend is across each joint (cm)
const SIGMA: Record<string, number> = { 'P-T': 7, 'T-H': 3, 'T-U': 4.5, 'U-F': 2.6, 'F-N': 1.6, 'P-Th': 4.5, 'Th-S': 3, 'S-Ft': 2 };
const kind = (b: BoneId) => b.replace(/[LR]$/, '');
const sigmaOf = (a: BoneId, b: BoneId) => SIGMA[`${kind(a)}-${kind(b)}`] ?? SIGMA[`${kind(b)}-${kind(a)}`] ?? 3;
// rough body radius per bone, to pick the nearest segment fairly
const RAD: Record<string, number> = { P: 13, T: 13, H: 9, U: 5.5, F: 4.5, N: 3.5, Th: 8, S: 5.5, Ft: 4 };

/** Which rig bones may move a muscle, from its name. */
function allowedBones(name: string, cx: number, cy: number): BoneId[] | 'shoulder' {
  // trust where the mesh is over what it is called: a few meshes have left and right swapped
  const side = Math.abs(cx) > 3 ? (cx > 0 ? 'L' : 'R') : / left /.test(' ' + name + ' ') ? 'L' : / right /.test(' ' + name + ' ') ? 'R' : '';
  const S = (k: string) => (side ? [(k + side) as BoneId] : []);
  if (/of (left|right) hand|pollicis|indicis|thenar|digiti minimi of (left|right) hand|lumbrical of (left|right) hand|interosse\w* of (left|right) hand/.test(name)) return [...S('F'), ...S('N')];
  if (/of (left|right) foot|hallucis brevis|plantar|quadratus plantae|flexor accessorius|digitorum brevis|abductor hallucis|adductor hallucis/.test(name)) return [...S('S'), ...S('Ft')];
  if (/deltoid|biceps brachii|triceps|brachialis|coracobrachialis|anconeus/.test(name)) return ['T', ...S('U'), ...S('F')];
  if (/brachioradialis|carpi|digitorum superficialis|digitorum profundus|extensor digitorum$|extensor digiti minimi|palmaris|pronator|supinator|forearm|wrist|pollicis longus|abductor pollicis longus|extensor pollicis/.test(name)) return [...S('U'), ...S('F'), ...S('N')];
  if (/pectoralis major|latissimus|teres major|teres minor|infraspinatus|supraspinatus|subscapularis/.test(name)) return 'shoulder';
  if (/gluteus|tensor fasciae|piriformis|gemellus|obturator|quadratus femoris/.test(name)) return ['P', ...S('Th')];
  if (/psoas|iliacus/.test(name)) return ['P', 'T', ...S('Th')];
  if (/vastus|rectus femoris|sartorius|gracilis|adductor (longus|brevis|magnus|minimus)|pectineus|biceps femoris|semitendinosus|semimembranosus|iliotibial|articularis genus/.test(name)) return ['P', ...S('Th'), ...S('S')];
  if (/gastrocnemius|soleus|tibialis|fibularis|peroneus|extensor digitorum longus|extensor hallucis longus|flexor digitorum longus|flexor hallucis longus|popliteus|plantaris|calcaneal|of (left|right) leg/.test(name)) return [...S('Th'), ...S('S'), ...S('Ft')];
  // anything else far from the trunk belongs to the nearest limb
  if (side && cy < -22) return [...S('Th'), ...S('S'), ...S('Ft')];
  if (side && Math.abs(cx) > 21) return ['T', ...S('U'), ...S('F'), ...S('N')];
  return ['P', 'T', 'H'];
}

interface Joints {
  [k: string]: V3;
}

/** BodyParts3D (mm, z up, front = -y) to rig frame (cm, y up, front = +z). */
const toRig = (x: number, y: number, z: number, out: V3) => out.set(x / 10, z / 10, -y / 10);

function segDist(p: V3, a: V3, b: V3): number {
  const ab = b.clone().sub(a);
  const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

// ---------- shaders ----------

const VERT = /* glsl */ `
attribute vec3 aRest; attribute vec3 aAxis; attribute vec3 aCentre; attribute float aTone; attribute float aZone; attribute float aPull; attribute float aShade;
varying vec3 vN; varying vec3 vRest; varying vec3 vAxis; varying vec3 vCentre; varying float vTone; varying float vZone; varying float vShade;
void main(){
  vShade = aShade; vZone = aZone;
  vN = normalize(normalMatrix * normal); vRest = aRest; vAxis = aAxis; vCentre = aCentre; vTone = aTone;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  // worked muscles and the six-pack win over the thin sheets that lie on them
  mv.z += aPull + (aTone > 0.25 && aTone < 1.5 ? 0.5 : 0.);
  gl_Position = projectionMatrix * mv;
}`;

// tone: 0 muscle, 1 worked (red), 0.5 helper (light red), 2 bone, 3 tendon
const FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vRest; varying vec3 vAxis; varying vec3 vCentre; varying float vTone; varying float vZone; varying float vShade;
uniform float DBG;
float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
void main(){
  vec3 n = normalize(vN);
  float key = max(dot(n, normalize(vec3(-0.35, 0.55, 0.75))), 0.);
  float fill = max(dot(n, normalize(vec3(0.6, 0.2, 0.5))), 0.);
  float sh = 0.58 + 0.36*key + 0.12*fill;
  float rim = pow(1. - abs(n.z), 2.5);
  vec3 base = vec3(0.90);
  if (vTone > 3.5) base = vec3(0.88);
  else if (vTone > 2.5) base = vec3(0.95, 0.94, 0.90);
  else if (vTone > 1.5) base = vec3(0.86, 0.85, 0.82);
  else if (vTone > 0.75) base = vec3(0.86, 0.20, 0.13) * vShade;
  else if (vTone > 0.25) base = vec3(0.95, 0.55, 0.45) * (0.5 + 0.5 * vShade);
  // fibre strokes: lines of constant angle around the muscle's long axis, in rest space so
  // they stay on the muscle as it moves
  float fib = 1.;
  if (vTone < 1.5) {
    vec3 r = vRest - vCentre; vec3 ax = normalize(vAxis);
    vec3 rp = r - ax*dot(r, ax);
    vec3 u = normalize(cross(ax, abs(ax.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))); vec3 w = cross(ax, u);
    float arc = atan(dot(rp, w), dot(rp, u)) * max(length(rp), 0.4) * 3.2;
    float id = floor(arc); float j = h1(id + floor(vCentre.x*7.));
    float f = abs(fract(arc) - .5) * 2.;
    float along = dot(r, ax);
    float dash = smoothstep(.15, .6, fract(along*0.11 + j*5.3));
    fib = 1. - (1. - smoothstep(0., .28, f)) * (0.25 + 0.75*j) * dash;
  }
  vec3 col = base * sh * mix(0.66, 1., fib);
  bool red = vTone > 0.25 && vTone < 1.5;
  if (red && vZone >= 0.) {
    // upper, middle and lower lat fibres in three shades with a dark seam between them
    float z = min(floor(vZone), 2.);
    col *= 0.9 + 0.09 * z;
    float d = min(abs(vZone - 1.), abs(vZone - 2.));
    col *= mix(0.62, 1., smoothstep(0.02, 0.07, d));
  }
  // the spine: a dark groove down the middle of the back and front, so the two sides read apart
  if (red && vRest.y > -4. && vRest.y < 58.) col *= mix(0.62, 1., smoothstep(0.4, 1.6, abs(vRest.x)));
  if (DBG > 1.5 && DBG < 2.5) col = n*0.5+0.5;
  // worked muscles get a darker edge so neighbouring parts and the two sides read apart
  col *= 1. - (red ? 0.62 : 0.42)*rim;
  gl_FragColor = vec4(col, 1.);
}`;

const OUT_VERT = /* glsl */ `
uniform float thick;
void main(){
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vec3 n = normalize(normalMatrix * normal);
  p.xy += n.xy * thick;
  p.z -= 1.2; // only show at silhouettes, not through thin overlying muscles
  gl_Position = projectionMatrix * p;
}`;
const OUT_FRAG = /* glsl */ `uniform vec3 color; void main(){ gl_FragColor = vec4(color, 1.); }`;

function outlineMat(thick: number, color = '#3a3a3a') {
  return new THREE.ShaderMaterial({
    uniforms: { thick: { value: thick }, color: { value: new THREE.Color(color) } },
    vertexShader: OUT_VERT,
    fragmentShader: OUT_FRAG,
    side: THREE.BackSide,
  });
}

// ---------- loading and skinning ----------

export interface Body {
  mesh: THREE.Mesh;
  outline: THREE.Mesh;
  setParts(parts: BodyPart[]): void;
  /** curl: how far the fingers close round a handle, per hand, 0 open to 1 gripping */
  pose(bones: Bones, curl?: { L: number; R: number }): void;
}

export async function loadBody(base: string): Promise<Body> {
  const L = new GLTFLoader();
  const [anat, skel] = await Promise.all([L.loadAsync(base + '/anatomy.glb'), L.loadAsync(base + '/skeleton.glb')]);
  const rawJ: Record<string, number[]> = await (await fetch(base + '/joints.json')).json();

  // joints in rig frame, with the hip centre at the origin like the rig's pelvis
  const J: Joints = {};
  for (const [k, a] of Object.entries(rawJ)) J[k] = toRig(a[0], a[1], a[2], v3());
  const hipC = J.hipL.clone().add(J.hipR).multiplyScalar(0.5);
  for (const k in J) J[k].sub(hipC);
  const fingers = (s: 'L' | 'R') => J['hand' + s].clone().add(J['hand' + s].clone().sub(J['wrist' + s]).multiplyScalar(0.9));
  const toeTip = (s: 'L' | 'R') => J['toe' + s].clone().add(J['toe' + s].clone().sub(J['ankle' + s]).setY(0).normalize().multiplyScalar(6));

  // rest origin of each bone, and a segment to measure closeness to
  const origin: Record<BoneId, V3> = {
    P: v3(),
    T: v3(),
    H: J.atlas.clone(),
    UL: J.shoulderL,
    FL: J.elbowL,
    NL: J.wristL,
    UR: J.shoulderR,
    FR: J.elbowR,
    NR: J.wristR,
    ThL: J.hipL,
    SL: J.kneeL,
    FtL: J.ankleL,
    ThR: J.hipR,
    SR: J.kneeR,
    FtR: J.ankleR,
  };
  const seg: Record<BoneId, [V3, V3]> = {
    P: [v3(0, -6, -2), J.L3.clone().setY(J.L3.y - 4)],
    T: [J.L3, J.C7],
    H: [J.atlas, J.atlas.clone().add(v3(0, 18, 2))],
    UL: [J.shoulderL, J.elbowL],
    FL: [J.elbowL, J.wristL],
    NL: [J.wristL, fingers('L')],
    UR: [J.shoulderR, J.elbowR],
    FR: [J.elbowR, J.wristR],
    NR: [J.wristR, fingers('R')],
    ThL: [J.hipL, J.kneeL],
    SL: [J.kneeL, J.ankleL],
    FtL: [J.heelL, toeTip('L')],
    ThR: [J.hipR, J.kneeR],
    SR: [J.kneeR, J.ankleR],
    FtR: [J.heelR, toeTip('R')],
  };
  // rotation taking each anatomy bone to the rig's rest direction
  const rigRest: Record<string, V3> = { P: v3(0, 1, 0), T: v3(0, 1, 0), H: v3(0, 1, 0), U: v3(0, -1, 0), F: v3(0, -1, 0), N: v3(0, -1, 0), Th: v3(0, -1, 0), S: v3(0, -1, 0), Ft: v3(0, -5, 19.5).normalize() };
  const align = {} as Record<BoneId, THREE.Quaternion>;
  for (const b of BONES) {
    const k = kind(b);
    if (k === 'P' || k === 'T' || k === 'H') {
      align[b] = new THREE.Quaternion();
      continue;
    }
    const a = k === 'Ft' ? J['toe' + b.slice(-1)].clone().sub(J['ankle' + b.slice(-1)]) : seg[b][1].clone().sub(seg[b][0]);
    align[b] = new THREE.Quaternion().setFromUnitVectors(a.normalize(), rigRest[k]);
  }

  // ---- gather every mesh into one geometry ----
  const parts: { name: string; geo: THREE.BufferGeometry; tone: number; bone?: BoneId }[] = [];
  anat.scene.updateMatrixWorld(true);
  skel.scene.updateMatrixWorld(true);
  anat.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.name || m.parent?.name || '').replace(/_/g, ' ');
    if (/arytenoid|cricothyroid|crico|thyro|levator palpebrae|diaphragm|innermost intercostal|anal|tongue|pharyn|laryn|bulbospongiosus|ischiocavernosus|perine|sphincter|levator ani|coccygeus|cremaster|urethr/.test(name)) return;
    const tendon = /fascia|tract|tendon|ligament|retinac|membrane/.test(name);
    parts.push({ name, geo: m.geometry, tone: tendon ? 3 : 0 });
  });
  skel.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.name || m.parent?.name || '').replace(/_/g, ' ');
    // long bones and the spine sit just under the muscles and poke through when limbs bend
    if (/femur|tibia|fibula|patella|humerus|radius|ulna|vertebra|sacrum|coccyx|atlas|axis/.test(name)) return;
    parts.push({ name, geo: m.geometry, tone: 2 });
  });

  // The head: a smooth hull over the skull and face muscles reads as a bald head, like
  // the reference illustrations, where a bare skull would look macabre.
  const headPts: V3[] = [];
  const atlasMM = rawJ.atlas;
  const isHead = (geo: THREE.BufferGeometry) => {
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    return bb.min.z > atlasMM[2] - 25 && Math.abs((bb.min.x + bb.max.x) / 2) < 90;
  };
  for (let i = parts.length - 1; i >= 0; i--) {
    if (isHead(parts[i].geo)) {
      const pos = parts[i].geo.attributes.position;
      for (let k = 0; k < pos.count; k += 2) headPts.push(new THREE.Vector3(pos.getX(k), pos.getY(k), pos.getZ(k)));
      parts.splice(i, 1);
    }
  }
  if (headPts.length) {
    const hull = new ConvexGeometry(headPts);
    const merged = hull.toNonIndexed();
    // soften the facets: average normals of coincident positions
    const smooth = new THREE.BufferGeometry();
    smooth.setAttribute('position', merged.attributes.position);
    const { mergeVertices } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
    const welded = mergeVertices(smooth, 0.5);
    welded.computeVertexNormals();
    parts.push({ name: 'head', geo: welded, tone: 4 });
  }

  // Make every mesh face outwards: normals away from its centre, triangles wound to match.
  // Inside-out meshes would otherwise draw their outline shell in front of themselves.
  for (const part of parts) {
    let g = part.geo;
    if (!g.index) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    let nor = g.attributes.normal;
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(v3());
    const a = v3(), b = v3(), d = v3(), fn = v3(), vn = v3();
    let out = 0;
    for (let i = 0; i < pos.count; i += 5) {
      a.fromBufferAttribute(pos, i).sub(c);
      vn.fromBufferAttribute(nor, i);
      out += Math.sign(a.dot(vn));
    }
    if (out < 0) {
      g = g.clone();
      const arr = g.attributes.normal.array as Float32Array;
      for (let i = 0; i < arr.length; i++) arr[i] = -arr[i];
      nor = g.attributes.normal;
    }
    const idx = g.index!.array as Uint32Array | Uint16Array;
    let wind = 0;
    for (let t = 0; t < idx.length; t += 3 * 5) {
      a.fromBufferAttribute(pos, idx[t]);
      b.fromBufferAttribute(pos, idx[t + 1]);
      d.fromBufferAttribute(pos, idx[t + 2]);
      fn.subVectors(b, a).cross(d.sub(a));
      vn.fromBufferAttribute(nor, idx[t]);
      wind += Math.sign(fn.dot(vn));
    }
    if (wind < 0) {
      if (g === part.geo) g = g.clone();
      const copy = Array.from(idx);
      const flipped = new Uint32Array(copy.length);
      for (let t = 0; t < copy.length; t += 3) {
        flipped[t] = copy[t];
        flipped[t + 1] = copy[t + 2];
        flipped[t + 2] = copy[t + 1];
      }
      g.setIndex(new THREE.BufferAttribute(flipped, 1));
    }
    part.geo = g;
  }

  let total = 0;
  let totalIdx = 0;
  for (const p of parts) {
    total += p.geo.attributes.position.count;
    totalIdx += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
  }
  const rest = new Float32Array(total * 3);
  const restN = new Float32Array(total * 3);
  const axis = new Float32Array(total * 3);
  const centre = new Float32Array(total * 3);
  const tone = new Float32Array(total);
  // lats: 0 (lowest fibres) to 3 (highest), so the upper, middle and lower parts can be
  // told apart; -1 elsewhere
  const zone = new Float32Array(total).fill(-1);
  const pull = new Float32Array(total);
  const shade = new Float32Array(total);
  const index = new Uint32Array(totalIdx);
  const bi = new Uint8Array(total * 3);
  const bw = new Float32Array(total * 3);
  const partOf = new Uint16Array(total);

  const p = v3();
  const nn = v3();
  let at = 0;
  let ia = 0;
  parts.forEach((part, pi) => {
    const pos = part.geo.attributes.position;
    const nor = part.geo.attributes.normal;
    const n = pos.count;
    // centre and long axis (power iteration on the covariance)
    const c = v3();
    for (let i = 0; i < n; i++) c.add(toRig(pos.getX(i), pos.getY(i), pos.getZ(i), p));
    c.divideScalar(n);
    const C = new Array(9).fill(0);
    for (let i = 0; i < n; i += 3) {
      toRig(pos.getX(i), pos.getY(i), pos.getZ(i), p).sub(c).add(hipC.clone().negate().multiplyScalar(0));
      const a = [p.x, p.y, p.z];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) C[r * 3 + k] += a[r] * a[k];
    }
    let ax = v3(0.2, 1, 0.1);
    for (let it = 0; it < 24; it++) ax = v3(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[3] * ax.x + C[4] * ax.y + C[5] * ax.z, C[6] * ax.x + C[7] * ax.y + C[8] * ax.z).normalize();
    c.sub(hipC);
    if (Math.abs(c.x) > 19 && c.y < 8) void 0;
    // bones move rigidly with one rig bone
    let rigid: BoneId | undefined;
    if (part.tone === 4) rigid = 'H';
    if (part.tone === 2) {
      let best = Infinity;
      for (const b of BONES) {
        const d = segDist(c, seg[b][0], seg[b][1]) / RAD[kind(b)];
        if (d < best) {
          best = d;
          rigid = b;
        }
      }
      const nm = part.name;
      const side = c.x > 0 ? 'L' : 'R';
      if (/humerus/.test(nm)) rigid = ('U' + side) as BoneId;
      if (/ulna|radius/.test(nm)) rigid = ('F' + side) as BoneId;
      if (/femur|patella/.test(nm)) rigid = ('Th' + side) as BoneId;
      if (/tibia|fibula/.test(nm)) rigid = ('S' + side) as BoneId;
      if (/phalan|metacarp|finger|thumb|scaphoid|lunate|triquetr|pisiform|trapezi|capitate|hamate|sesamoid of (left|right) hand/.test(nm)) rigid = ('N' + side) as BoneId;
      if (/metatars|toe|talus|calcaneus|navicular|cuboid|cuneiform/.test(nm)) rigid = ('Ft' + side) as BoneId;
      if (/scapula|clavicle|rib|sternum|manubrium|thoracic|cervical vertebra/.test(nm)) rigid = 'T';
      if (/hip bone|sacrum|coccyx|lumbar/.test(nm)) rigid = 'P';
      if (/skull|frontal|parietal|occipital|temporal|mandible|maxilla|zygomatic|nasal|sphenoid|ethmoid|atlas|axis|vomer|lacrimal|palatine|hyoid/.test(nm)) rigid = 'H';
    }
    // lat fibres fan out from the insertion on the humerus to the spine and pelvis, so the
    // parts are bands of fibre angle around that insertion: near flat at the top, steep at
    // the bottom
    const lat = /latissimus/.test(part.name);
    const ang = new Float32Array(lat ? n : 0);
    let aLo = Infinity;
    let aHi = -Infinity;
    if (lat) {
      let mx = 0;
      for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(pos.getX(i)));
      let ix = 0, iz = 0, k = 0;
      for (let i = 0; i < n; i++)
        if (Math.abs(pos.getX(i)) > mx - 20) {
          ix += Math.abs(pos.getX(i));
          iz += pos.getZ(i);
          k++;
        }
      ix /= k;
      iz /= k;
      for (let i = 0; i < n; i++) {
        ang[i] = Math.atan2(iz - pos.getZ(i), ix - Math.abs(pos.getX(i)));
        if (ix - Math.abs(pos.getX(i)) > 40) {
          aLo = Math.min(aLo, ang[i]);
          aHi = Math.max(aHi, ang[i]);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const vi = at + i;
      if (lat) zone[vi] = Math.max(0, Math.min(2.999, (3 * (aHi - ang[i])) / (aHi - aLo)));
      toRig(pos.getX(i), pos.getY(i), pos.getZ(i), p).sub(hipC);
      rest.set([p.x, p.y, p.z], vi * 3);
      if (nor) {
        toRig(nor.getX(i), nor.getY(i), nor.getZ(i), nn).normalize();
        restN.set([nn.x, nn.y, nn.z], vi * 3);
      }
      axis.set([ax.x, ax.y, ax.z], vi * 3);
      centre.set([c.x, c.y, c.z], vi * 3);
      tone[vi] = part.tone;
      pull[vi] = /rectus abdominis/.test(part.name) ? 0.9 : /posterior layer of thoracolumbar fascia/.test(part.name) ? 1.0 : 0;
      // each muscle part a slightly different red, the right side a little darker
      shade[vi] = (c.x < 0 ? 0.9 : 1.0) * (0.9 + 0.2 * (((pi * 2654435761) >>> 0) % 1000) / 1000);
      partOf[vi] = pi;
      // skin weights
      let bones: BoneId[];
      let ws: number[];
      if (rigid) {
        bones = [rigid];
        ws = [1];
      } else {
        const allow = allowedBones(part.name, c.x, c.y);
        const cands: BoneId[] = allow === 'shoulder' ? ['T', 'P'] : allow.length ? allow : ['P', 'T', 'H'];
        const d = {} as Record<BoneId, number>;
        let near: BoneId = cands[0];
        let best = Infinity;
        for (const b of cands) {
          d[b] = segDist(p, seg[b][0], seg[b][1]);
          const sc = d[b] / RAD[kind(b)];
          if (sc < best) {
            best = sc;
            near = b;
          }
        }
        bones = [near, ...NBR[near].filter((b) => cands.includes(b))];
        ws = bones.map((b) => (b === near ? 1 : Math.exp(-(((d[b] - d[near]) / sigmaOf(near, b)) ** 2))));
        if (allow === 'shoulder') {
          // muscles from the trunk to the upper humerus: only the end near the humerus follows the arm
          const sd = p.x >= 0 ? 'L' : 'R';
          const sh = J['shoulder' + sd];
          const el = J['elbow' + sd];
          const top = sh.clone().lerp(el, 0.45);
          const dh = segDist(p, sh, top);
          const wu = Math.exp(-((dh / 4.5) ** 2)) * (p.y > el.y + 6 ? 1 : 0);
          bones.push(('U' + sd) as BoneId);
          ws = ws.map((w) => w * (1 - wu));
          ws.push(wu);
        }
        // the torso bends at the lower back: split P/T by height
        if (near === 'P' || near === 'T') {
          const t = THREE.MathUtils.smoothstep(p.y, 4, 26);
          ws[0] = near === 'T' ? t : 1 - t;
          const other = near === 'T' ? 'P' : 'T';
          ws[bones.indexOf(other)] = near === 'T' ? 1 - t : t;
        }
        // keep the three strongest
        const order = bones.map((b, k) => [b, ws[k]] as [BoneId, number]).sort((a, b) => b[1] - a[1]).slice(0, 3);
        bones = order.map((o) => o[0]);
        ws = order.map((o) => o[1]);
      }
      const sum = ws.reduce((a, b) => a + b, 0);
      for (let k = 0; k < 3; k++) {
        bi[vi * 3 + k] = k < bones.length ? BONES.indexOf(bones[k]) : 0;
        bw[vi * 3 + k] = k < bones.length ? ws[k] / sum : 0;
      }
    }
    if (part.geo.index) {
      const idx = part.geo.index.array;
      for (let k = 0; k < idx.length; k++) index[ia + k] = idx[k] + at;
      ia += idx.length;
    } else {
      for (let k = 0; k < n; k++) index[ia + k] = at + k;
      ia += n;
    }
    at += n;
  });

  // ---- fingers: a bend around the knuckles, toward the palm ----
  const hand = (['L', 'R'] as const).map((sd) => {
    const K = J['hand' + sd].clone();
    const d = K.clone().sub(J['wrist' + sd]).normalize();
    const n = v3(0, 0, 1).addScaledVector(d, -d.z).normalize(); // palms face forward at rest
    const l = d.clone().cross(n);
    const idx: number[] = [];
    const nIdx = BONES.indexOf(('N' + sd) as BoneId);
    for (let v = 0; v < total; v++) {
      if (bi[v * 3] !== nIdx || bw[v * 3] < 0.5) continue;
      if (/thumb|pollicis|first metacarpal|trapezium|scaphoid/.test(parts[partOf[v]].name)) continue;
      const u = (rest[v * 3] - K.x) * d.x + (rest[v * 3 + 1] - K.y) * d.y + (rest[v * 3 + 2] - K.z) * d.z;
      if (u > -1.5) idx.push(v);
    }
    return { K, d, n, l, idx: Uint32Array.from(idx) };
  });
  const restW = rest.slice();
  const restNW = restN.slice();
  const FINGER = 9;
  function curlHands(curl: { L: number; R: number }) {
    hand.forEach((h, k) => {
      const c = (k === 0 ? curl.L : curl.R) * 3.3; // radians at the fingertips when gripping
      const R = c > 1e-3 ? FINGER / c : 0;
      for (const v of h.idx) {
        const rx = rest[v * 3] - h.K.x, ry = rest[v * 3 + 1] - h.K.y, rz = rest[v * 3 + 2] - h.K.z;
        let u = rx * h.d.x + ry * h.d.y + rz * h.d.z;
        const vv = rx * h.n.x + ry * h.n.y + rz * h.n.z;
        const w = rx * h.l.x + ry * h.l.y + rz * h.l.z;
        // ease in over the knuckle so the palm doesn't crease
        const u0 = Math.max(0, u + 1.5);
        let pu = u, pv = vv, th = 0;
        if (c > 1e-3 && u0 > 0) {
          const along = Math.min(u0, FINGER);
          th = (c * along) / FINGER;
          pu = (R - vv) * Math.sin(th) - 1.5;
          pv = R - (R - vv) * Math.cos(th);
          if (u0 > FINGER) {
            pu += (u0 - FINGER) * Math.cos(th);
            pv += (u0 - FINGER) * Math.sin(th);
          }
        }
        u = pu;
        restW[v * 3] = h.K.x + u * h.d.x + pv * h.n.x + w * h.l.x;
        restW[v * 3 + 1] = h.K.y + u * h.d.y + pv * h.n.y + w * h.l.y;
        restW[v * 3 + 2] = h.K.z + u * h.d.z + pv * h.n.z + w * h.l.z;
        // turn the normal by the same angle about the knuckle axis
        const nx = restN[v * 3], ny = restN[v * 3 + 1], nz = restN[v * 3 + 2];
        const nd = nx * h.d.x + ny * h.d.y + nz * h.d.z;
        const nn = nx * h.n.x + ny * h.n.y + nz * h.n.z;
        const nl = nx * h.l.x + ny * h.l.y + nz * h.l.z;
        const cs = Math.cos(th), sn = Math.sin(th);
        const d2 = nd * cs - nn * sn, n2 = nd * sn + nn * cs;
        restNW[v * 3] = d2 * h.d.x + n2 * h.n.x + nl * h.l.x;
        restNW[v * 3 + 1] = d2 * h.d.y + n2 * h.n.y + nl * h.l.y;
        restNW[v * 3 + 2] = d2 * h.d.z + n2 * h.n.z + nl * h.l.z;
      }
    });
  }

  const geo = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(rest.slice(), 3);
  const normal = new THREE.BufferAttribute(restN.slice(), 3);
  geo.setAttribute('position', position);
  geo.setAttribute('normal', normal);
  geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  geo.setAttribute('aAxis', new THREE.BufferAttribute(axis, 3));
  geo.setAttribute('aCentre', new THREE.BufferAttribute(centre, 3));
  const toneAttr = new THREE.BufferAttribute(tone, 1);
  geo.setAttribute('aTone', toneAttr);
  geo.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
  geo.setAttribute('aPull', new THREE.BufferAttribute(pull, 1));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { DBG: { value: Number(new URLSearchParams(location.search).get('dbg') ?? 0) } } }));
  const outline = new THREE.Mesh(geo, outlineMat(0.32));
  mesh.frustumCulled = outline.frustumCulled = false;

  const baseTone = tone.slice();
  function setParts(list: BodyPart[]) {
    const hit = parts.map((pt) => {
      if (pt.tone >= 2) return pt.tone;
      const i = list.findIndex((bp) => PART_MATCH[bp]?.test(pt.name));
      return i === 0 ? 1 : i > 0 ? 0.5 : 0;
    });
    for (let v = 0; v < total; v++) tone[v] = baseTone[v] >= 2 ? baseTone[v] : hit[partOf[v]];
    toneAttr.needsUpdate = true;
  }

  // ---- per-frame skinning ----
  const M = BONES.map(() => new THREE.Matrix4());
  const R = BONES.map(() => new THREE.Matrix3());
  const q = new THREE.Quaternion();
  const wp = v3();
  const tmp = new THREE.Matrix4();
  function pose(b: Bones, curl = { L: 0.15, R: 0.15 }) {
    curlHands(curl);
    const obj: Record<BoneId, THREE.Object3D> = {
      P: b.P,
      T: b.T,
      H: b.H,
      UL: b.U.L,
      FL: b.F.L,
      NL: b.N.L,
      UR: b.U.R,
      FR: b.F.R,
      NR: b.N.R,
      ThL: b.Th.L,
      SL: b.S.L,
      FtL: b.Ft.L,
      ThR: b.Th.R,
      SR: b.S.R,
      FtR: b.Ft.R,
    };
    b.root.updateMatrixWorld(true);
    BONES.forEach((id, k) => {
      const o = obj[id];
      o.getWorldQuaternion(q);
      o.getWorldPosition(wp);
      q.multiply(align[id]);
      // v' = R (v - origin) + world origin
      M[k].makeRotationFromQuaternion(q);
      tmp.makeTranslation(-origin[id].x, -origin[id].y, -origin[id].z);
      M[k].multiply(tmp);
      M[k].setPosition(wp.clone().add(origin[id].clone().negate().applyQuaternion(q)));
      R[k].setFromMatrix4(M[k]);
    });
    const P = position.array as Float32Array;
    const N = normal.array as Float32Array;
    const e = M.map((m) => m.elements);
    const r = R.map((m) => m.elements);
    for (let v = 0; v < total; v++) {
      const x = restW[v * 3];
      const y = restW[v * 3 + 1];
      const z = restW[v * 3 + 2];
      const nx = restNW[v * 3];
      const ny = restNW[v * 3 + 1];
      const nz = restNW[v * 3 + 2];
      let ox = 0, oy = 0, oz = 0, mx = 0, my = 0, mz = 0;
      for (let k = 0; k < 3; k++) {
        const w = bw[v * 3 + k];
        if (!w) continue;
        const m = e[bi[v * 3 + k]];
        const rr = r[bi[v * 3 + k]];
        ox += w * (m[0] * x + m[4] * y + m[8] * z + m[12]);
        oy += w * (m[1] * x + m[5] * y + m[9] * z + m[13]);
        oz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
        mx += w * (rr[0] * nx + rr[3] * ny + rr[6] * nz);
        my += w * (rr[1] * nx + rr[4] * ny + rr[7] * nz);
        mz += w * (rr[2] * nx + rr[5] * ny + rr[8] * nz);
      }
      P[v * 3] = ox;
      P[v * 3 + 1] = oy;
      P[v * 3 + 2] = oz;
      const l = Math.hypot(mx, my, mz) || 1;
      N[v * 3] = mx / l;
      N[v * 3 + 1] = my / l;
      N[v * 3 + 2] = mz / l;
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    if (new URLSearchParams(location.search).get('dbg') === '3') {
      const js = BONES.map((id) => { const o = v3(); obj[id].getWorldPosition(o); return o; });
      const cs = parts.map(() => [0, 0, 0, 0]);
      for (let v = 0; v < total; v++) { const c = cs[partOf[v]]; c[0] += P[v * 3]; c[1] += P[v * 3 + 1]; c[2] += P[v * 3 + 2]; c[3]++; }
      cs.forEach((c, i) => {
        const q = v3(c[0] / c[3], c[1] / c[3], c[2] / c[3]);
        const dmin = Math.min(...js.map((j) => j.distanceTo(q)));
        let v0 = 0;
        while (partOf[v0] !== i) v0++;
        if (dmin > 25) console.warn('FAR', parts[i].name, dmin.toFixed(1), [0, 1, 2].map((k) => BONES[bi[v0 * 3 + k]] + ':' + bw[v0 * 3 + k].toFixed(2)).join(' '));
      });
    }
  }

  return { mesh, outline, setParts, pose };
}

// ---------- a stage that renders one exercise ----------

export interface GuideStage {
  render(phase: number): void;
  setAzimuth(az: number): void;
  azimuth(): number;
  autoAzimuth(base: number): number;
}

export function createGuideStage(renderer: THREE.WebGLRenderer, body: Body, pattern: Pattern3D, parts: BodyPart[], w: number, h: number): GuideStage {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ffffff');
  const mats: Mats = makeMaterials();
  // equipment in the illustration style: white frames, near-black pads and plates
  const flat = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  Object.assign(mats, { kit: flat('#f2f2f2'), kitDark: flat('#2e2e2e'), band: flat('#5b8def') });
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8b8b8', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.1);
  sun.position.set(-80, 200, 160);
  scene.add(sun);
  const fig: Figure = buildFigure(mats);
  const kit = new THREE.Group();
  scene.add(kit);
  const live: Live[] = buildProps(pattern.props ?? [], pattern.frames[0].view as 'side' | 'front' | 'back', mats, kit);
  // outlines for equipment
  const out = outlineMat(0.32);
  const addOutlines = () =>
    kit.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.outline && !m.userData.isOutline) {
        const c = new THREE.Mesh(m.geometry, out);
        c.userData.isOutline = true;
        m.userData.outline = c;
        m.add(c);
      }
    });
  addOutlines();
  body.setParts(parts);
  scene.add(body.mesh, body.outline);
  // which hands hold something
  const view0 = { view: pattern.frames[0].view } as { view: 'side' | 'front' | 'back' };
  const curl = { L: 0.15, R: 0.15 };
  const grab = (r: unknown) => {
    if (typeof r !== 'string') return;
    if (r === 'handMid') curl.L = curl.R = 1;
    else if (/^hand[NFLR]$/.test(r)) curl[mapJoint(view0, r).slice(-1) as 'L' | 'R'] = 1;
  };
  for (const pr of pattern.props ?? []) {
    const q = pr as { k: string; at?: unknown; from?: unknown; to?: unknown; fill?: boolean };
    if (q.k === 'db' || q.k === 'grip' || q.k === 'plate') grab(q.at);
    if (q.k === 'line') {
      grab(q.from);
      grab(q.to);
    }
    if ((q.k === 'path' && !q.fill) || q.k === 'dipbars') curl.L = curl.R = 1;
  }
  if (pattern.grip) Object.assign(curl, pattern.grip);

  // camera: fit around the joints of the whole rep
  const pts: V3[] = [];
  const names = ['head', 'handL', 'handR', 'toeL', 'toeR', 'heelL', 'heelR', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'hip', 'shoulder', 'back', 'chest'];
  for (let i = 0; i <= 12; i++) {
    const f = frameAt(pattern, i / 12);
    applyPose(fig.bones, f.pose, f.extra);
    fig.bones.root.updateMatrixWorld(true);
    for (const n of names) pts.push(fig.joint(n).clone());
  }
  const box = new THREE.Box3().setFromPoints(pts);
  const centre = box.getCenter(v3());
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  let az = 30;
  // look down more on lying and bent-over movements so the trunk isn't seen edge-on
  const f0 = pattern.frames[0] as { view: string; t?: number; rot?: number };
  const lean = Math.abs(f0.view === 'side' ? (f0.t ?? 0) : (f0.rot ?? 0));
  const el = lean > 50 ? 26 : 18;
  function place() {
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    cam.position.set(centre.x + Math.sin(a) * Math.cos(e) * 1500, centre.y + Math.sin(e) * 1500, centre.z + Math.cos(a) * Math.cos(e) * 1500);
    cam.lookAt(centre);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of pts) {
      const p = q.clone().applyMatrix4(inv);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    const pad = 14;
    let hw = (x1 - x0) / 2 + pad;
    let hh = (y1 - y0) / 2 + pad;
    if (hw / hh < w / h) hw = (hh * w) / h;
    else hh = (hw * h) / w;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    Object.assign(cam, { left: cx - hw, right: cx + hw, top: cy + hh, bottom: cy - hh });
    cam.updateProjectionMatrix();
    const px = (2 * hw) / w; // world units per pixel: outlines ~1.3px wide
    (body.outline.material as THREE.ShaderMaterial).uniforms.thick.value = px * 1.3;
    out.uniforms.thick.value = px * 1.3;
  }

  function render(phase: number) {
    const f = frameAt(pattern, phase);
    applyPose(fig.bones, f.pose, f.extra);
    fig.update();
    for (const l of live) l.update(fig);
    addOutlines();
    body.pose(fig.bones, curl);
    renderer.render(scene, cam);
  }

  function autoAzimuth(base: number): number {
    // pick the angle around the default that shows the most red
    const RW = 120, RH = 90;
    const rt = new THREE.WebGLRenderTarget(RW, RH);
    const buf = new Uint8Array(RW * RH * 4);
    let best = base, bestScore = -1;
    renderer.setRenderTarget(rt);
    const phases = pattern.loop ? [0, 0.25, 0.5, 0.75] : [0.08, 0.5];
    const posed = phases.map((ph) => {
      const f = frameAt(pattern, ph);
      return f;
    });
    for (let d = -45; d <= 45; d += 15) {
      az = base + d;
      place();
      let score = 0;
      for (const f of posed) {
        applyPose(fig.bones, f.pose, f.extra);
        fig.update();
        body.pose(fig.bones, curl);
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, RW, RH, buf);
        for (let i = 0; i < buf.length; i += 4) {
          const r = buf[i], g = buf[i + 1], b = buf[i + 2];
          if (r > 60 && r > g * 1.6 && r > b * 1.6) score += 1;
        }
      }
      score *= 1 - Math.abs(d) / 130;
      if (score > bestScore) {
        bestScore = score;
        best = az;
      }
    }
    renderer.setRenderTarget(null);
    rt.dispose();
    az = best;
    place();
    return best;
  }

  place();
  return {
    render,
    setAzimuth(a) {
      az = a;
      place();
    },
    azimuth: () => az,
    autoAzimuth,
  };
}
