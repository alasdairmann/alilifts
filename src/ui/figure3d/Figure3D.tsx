import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { BodyPart } from '../../shared/model';
import { poseAt, type Pattern, type Prop, type Ref } from '../figure/ExerciseFigure';
import { buildFigure, makeMaterials, type Figure, type Mats } from './anatomy';
import { applyPose, map2D, mapJoint, type Extra3D } from './pose3d';

type View = 'side' | 'front' | 'back';

export interface Pattern3D extends Pattern {
  /** finger curl per hand for the rendered guides (0 open, 1 gripping); worked out from props if absent */
  grip?: { L?: number; R?: number };
  /** camera angle around the figure, degrees from straight in front towards its left */
  az?: number;
  /** per-frame 3D overrides, same length as frames */
  extra?: Extra3D[];
}

const DEFAULT_AZ: Record<View, number> = { side: 58, front: 28, back: 152 };

// ---------- equipment ----------

export interface Live {
  obj: THREE.Object3D;
  update(fig: Figure): void;
}

function cylinderBetween(mat: THREE.Material, r: number): { mesh: THREE.Mesh; set(a: THREE.Vector3, b: THREE.Vector3): void } {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), mat);
  const up = new THREE.Vector3(0, 1, 0);
  const d = new THREE.Vector3();
  return {
    mesh,
    set(a, b) {
      d.subVectors(b, a);
      const L = Math.max(0.01, d.length());
      mesh.position.copy(a).addScaledVector(d, 0.5);
      mesh.quaternion.setFromUnitVectors(up, d.divideScalar(L));
      mesh.scale.set(1, L, 1);
    },
  };
}

function dumbbell(mats: Mats): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, 10), mats.kitDark);
  handle.rotation.z = Math.PI / 2;
  g.add(handle);
  for (const x of [-7.5, 7.5]) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 4.5, 6), mats.kit);
    head.rotation.z = Math.PI / 2;
    head.position.x = x;
    g.add(head);
  }
  return g;
}

function plateMesh(mats: Mats, r: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 3.4, 28), mats.kit);
  m.rotation.z = Math.PI / 2;
  return m;
}

export function buildProps(props: Prop[], view: View, mats: Mats, scene: THREE.Group): Live[] {
  const live: Live[] = [];
  const v = { view };
  const pt = (r: Ref, fig: Figure): THREE.Vector3 =>
    typeof r === 'string' ? fig.joint(mapJoint(v, r)) : map2D(v, r[0], r[1]);
  const handBone = (r: Ref): 'L' | 'R' | null => {
    if (typeof r !== 'string' || !/^hand[NFLR]$/.test(r)) return null;
    return mapJoint(v, r).slice(-1) as 'L' | 'R';
  };
  const deep = (w: number, h: number) => (Math.min(w, h) <= 7 && Math.max(w, h) >= 14 ? 36 : 5);
  for (const p of props) {
    switch (p.k) {
      case 'rect': {
        const g = new THREE.Group();
        const d = p.depth ?? deep(p.w, p.h);
        const box = new THREE.Mesh(new THREE.BoxGeometry(view === 'side' ? d : p.w, p.h, view === 'side' ? p.w : d), mats.kit);
        const c = map2D(v, p.w / 2, p.h / 2);
        // offset across the view: sideways for a side view, in depth for a front or back view
        if (p.z) c.add(view === 'side' ? new THREE.Vector3(p.z, 0, 0) : new THREE.Vector3(0, 0, p.z));
        box.position.copy(c);
        g.add(box);
        g.position.copy(map2D(v, p.x, p.y));
        if (p.a) {
          if (view === 'side') g.rotation.x = (p.a * Math.PI) / 180;
          else g.rotation.z = ((view === 'back' ? 1 : -1) * p.a * Math.PI) / 180;
        }
        scene.add(g);
        break;
      }
      case 'pad': {
        const d = view === 'side' ? (Math.max(p.w, p.h) > 15 ? 34 : 14) : 12;
        const box = new THREE.Mesh(new THREE.BoxGeometry(view === 'side' ? d : p.w, p.h, view === 'side' ? p.w : d), mats.kit);
        const a = ((p.a ?? 0) * Math.PI) / 180;
        scene.add(box);
        live.push({
          obj: box,
          update(fig) {
            box.position.copy(pt(p.at, fig));
            if (p.off) box.position.add(map2D(v, p.off[0], p.off[1]));
            if (view === 'side') box.rotation.x = a;
            else box.rotation.z = (view === 'back' ? 1 : -1) * a;
          },
        });
        break;
      }
      case 'line': {
        const c = cylinderBetween(p.cable ? mats.kitDark : p.w && p.w < 2 ? mats.band : mats.kit, p.cable ? 0.35 : Math.max(0.6, (p.w ?? 3) / 2));
        scene.add(c.mesh);
        live.push({ obj: c.mesh, update: (fig) => c.set(pt(p.from, fig), pt(p.to, fig)) });
        break;
      }
      case 'db': {
        const g = dumbbell(mats);
        if (view !== 'side') g.rotation.y = Math.PI / 2;
        scene.add(g);
        const hand = handBone(p.at);
        live.push({
          obj: g,
          update: (fig) => {
            g.position.copy(pt(p.at, fig));
            // held across the palm: the handle follows the hand's side-to-side axis
            if (hand) fig.bones.N[hand].getWorldQuaternion(g.quaternion);
          },
        });
        break;
      }
      case 'plate': {
        const g = new THREE.Group();
        // a whole bar with a plate each side; from the side, a plate at the hands is a landmine end
        const full = p.at === 'neck' || p.at === 'hip' || (p.at === 'handMid' && view !== 'side');
        if (full) {
          const barM = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 130, 10), mats.kitDark);
          barM.rotation.z = Math.PI / 2;
          g.add(barM);
          for (const x of [-48, 48]) {
            const pl = plateMesh(mats, p.r ?? 11);
            pl.position.x = x;
            g.add(pl);
          }
        } else g.add(plateMesh(mats, p.r ?? 11));
        scene.add(g);
        // on the upper traps, just below and behind the base of the neck
        const off = p.at === 'neck' ? new THREE.Vector3(0, -3, -8) : p.at === 'hip' ? new THREE.Vector3(0, 0, 10) : new THREE.Vector3();
        live.push({
          obj: g,
          update(fig) {
            const o = off.clone();
            // a bar on the back moves with the torso when it leans
            if (p.at === 'neck') o.applyQuaternion(fig.bones.T.getWorldQuaternion(new THREE.Quaternion()));
            g.position.copy(pt(p.at, fig)).add(o);
          },
        });
        break;
      }
      case 'grip': {
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 12, 10), mats.kitDark);
        m.rotation.z = Math.PI / 2;
        g.add(m);
        if (view === 'side') g.rotation.y = Math.PI / 2;
        scene.add(g);
        const hand = handBone(p.at);
        live.push({
          obj: g,
          update: (fig) => {
            g.position.copy(pt(p.at, fig));
            if (hand) fig.bones.N[hand].getWorldQuaternion(g.quaternion);
          },
        });
        break;
      }
      case 'dipbars': {
        const parts = [0, 1].flatMap(() => [cylinderBetween(mats.kit, 1.6), cylinderBetween(mats.kitDark, 1.4), cylinderBetween(mats.kitDark, 1.4)]);
        for (const c of parts) {
          scene.add(c.mesh);
        }
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        live.push({
          obj: parts[0].mesh,
          update(fig) {
            ['handL', 'handR'].forEach((h, i) => {
              const p0 = fig.joint(h);
              const [bar, post1, post2] = parts.slice(i * 3, i * 3 + 3);
              bar.set(a.set(p0.x, p0.y - 1.5, p0.z - 32), b.set(p0.x, p0.y - 1.5, p0.z + 26));
              post1.set(a.set(p0.x, 0, p0.z - 30), b.set(p0.x, p0.y - 1.5, p0.z - 30));
              post2.set(a.set(p0.x, 0, p0.z + 24), b.set(p0.x, p0.y - 1.5, p0.z + 24));
            });
          },
        });
        break;
      }
      case 'wall': {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(110, 210, 3),
          new THREE.MeshStandardMaterial({ color: '#c9ced6', transparent: true, opacity: 0.35, roughness: 0.9 }),
        );
        scene.add(wall);
        live.push({
          obj: wall,
          update(fig) {
            const h = fig.joint('hip');
            wall.position.set(h.x, 105, h.z - 15);
          },
        });
        break;
      }
      case 'path': {
        const nums = p.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        if (p.fill && nums.length >= 6) {
          const shape = new THREE.Shape();
          for (let i = 0; i < nums.length; i += 2) {
            const q = map2D(v, nums[i], nums[i + 1]);
            const sx = view === 'side' ? q.z : q.x;
            if (i === 0) shape.moveTo(sx, q.y);
            else shape.lineTo(sx, q.y);
          }
          const geo = new THREE.ExtrudeGeometry(shape, { depth: 30, bevelEnabled: false });
          const m = new THREE.Mesh(geo, mats.kit);
          if (view === 'side') {
            m.rotation.y = -Math.PI / 2;
            m.position.x = 15;
          } else m.position.z = -15;
          scene.add(m);
        } else if (nums.length >= 4) {
          const [x0, y0, x1] = nums;
          const len = view === 'side' ? 90 : Math.abs(x1 - x0);
          const m = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, len, 12), mats.kitDark);
          m.rotation.z = Math.PI / 2;
          m.position.copy(map2D(v, view === 'side' ? (x0 + x1) / 2 : (x0 + x1) / 2, y0));
          scene.add(m);
        }
        break;
      }
    }
  }
  return live;
}

// ---------- scene ----------

function lerpExtra(a?: Extra3D, b?: Extra3D, k = 0): Extra3D | undefined {
  if (!a?.dir || !b?.dir) return a ?? b;
  const dir: Record<string, [number, number, number]> = {};
  for (const key of Object.keys(a.dir)) {
    const x = a.dir[key];
    const y = b.dir[key] ?? x;
    dir[key] = [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k];
  }
  return { dir };
}

/** Pose plus 3D extras at a phase of the rep. */
export function frameAt(pt: Pattern3D, phase: number) {
  const pose = poseAt(pt, phase);
  if (!pt.extra) return { pose, extra: undefined };
  const n = pt.frames.length;
  if (pt.loop) {
    const x = phase * n;
    const i = Math.floor(x) % n;
    const k = x - Math.floor(x);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    return { pose, extra: lerpExtra(pt.extra[i], pt.extra[(i + 1) % n], e) };
  }
  return { pose, extra: pt.extra[0] };
}

export interface Stage {
  render(phase: number): void;
  setAzimuth(deg: number): void;
  /** The current camera angle, after any automatic choice. */
  azimuth(): number;
  resize(w: number, h: number): void;
  dispose(): void;
  canvas: HTMLCanvasElement;
}

export function createStage(canvas: HTMLCanvasElement, pattern: Pattern3D, parts: BodyPart[]): Stage {
  const view = pattern.frames[0].view as View;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const mats = makeMaterials();
  const fig = buildFigure(mats);
  fig.setTargets(parts);
  scene.add(fig.bones.root);
  const kit = new THREE.Group();
  scene.add(kit);
  const live = buildProps(pattern.props ?? [], view, mats, kit);

  // lights
  scene.add(new THREE.HemisphereLight('#ffffff', '#9aa0a8', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 1.7);
  key.position.set(120, 260, 160);
  scene.add(key);
  scene.add(key.target);
  const rim = new THREE.DirectionalLight('#dfe8ff', 0.8);
  rim.position.set(-160, 120, -200);
  scene.add(rim);

  const BG = '#f3f4f6';
  scene.background = new THREE.Color(BG);
  const ring = new THREE.Mesh(new THREE.RingGeometry(78, 80, 96), new THREE.MeshBasicMaterial({ color: '#d9dce1' }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  scene.add(ring);

  // fit an orthographic camera around every frame of the rep
  const box = new THREE.Box3();
  const pts: THREE.Vector3[] = [];
  const names = ['head', 'handL', 'handR', 'toeL', 'toeR', 'heelL', 'heelR', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'hip', 'shoulder', 'back', 'chest'];
  for (let i = 0; i <= 10; i++) {
    const f = frameAt(pattern, pattern.loop ? i / 10 : 0.08 + (i / 10) * 0.38);
    applyPose(fig.bones, f.pose, f.extra);
    for (const n of names) {
      const j = fig.joint(n);
      box.expandByPoint(j);
      pts.push(j.clone());
    }
  }
  const centre = box.getCenter(new THREE.Vector3());
  ring.position.set(centre.x, 0.05, centre.z);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  const baseAz = DEFAULT_AZ[view];
  let az = pattern.az ?? baseAz;
  const el = 22;
  let w = 1;
  let h = 1;

  function place() {
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    cam.position.set(centre.x + Math.sin(a) * Math.cos(e) * 900, centre.y + Math.sin(e) * 900, centre.z + Math.cos(a) * Math.cos(e) * 900);
    cam.lookAt(centre);
    // size the frustum to the projected box
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    for (const q of pts) {
      const p = q.clone().applyMatrix4(inv);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    const pad = 16;
    // centre the view on the figure's projected extent
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    let hw = (x1 - x0) / 2 + pad;
    let hh = (y1 - y0) / 2 + pad;
    const aspect = w / h;
    if (hw / hh < aspect) hw = hh * aspect;
    else hh = hw / aspect;
    cam.left = cx - hw;
    cam.right = cx + hw;
    cam.top = cy + hh;
    cam.bottom = cy - hh;
    cam.updateProjectionMatrix();
    key.target.position.copy(centre);
    key.position.set(centre.x + 120, 260, centre.z + 160);
  }

  /**
   * Turn the figure so the target muscles face the viewer: render a few tiny frames
   * from angles around the view's default and keep the one showing the most orange.
   */
  function autoAzimuth(): number {
    const RW = 96;
    const RH = 72;
    const rt = new THREE.WebGLRenderTarget(RW, RH);
    const buf = new Uint8Array(RW * RH * 4);
    const [sw, sh] = [w, h];
    w = 4;
    h = 3;
    let best = baseAz;
    let bestScore = -1;
    renderer.setRenderTarget(rt);
    for (let d = -45; d <= 45; d += 15) {
      az = baseAz + d;
      place();
      let score = 0;
      for (const ph of pattern.loop ? [0, 0.25, 0.5, 0.75] : [0.08, 0.3, 0.5]) {
        const f = frameAt(pattern, ph);
        applyPose(fig.bones, f.pose, f.extra);
        fig.update();
        for (const l of live) l.update(fig);
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, RW, RH, buf);
        for (let i = 0; i < buf.length; i += 4) {
          const r = buf[i];
          if (r < 40 || buf[i + 2] > 0.25 * r) continue;
          score += buf[i + 1] < 0.32 * r ? 1 : 0.35;
        }
      }
      // a slight preference for the familiar three-quarter angle
      score *= 1 - Math.abs(d) / 160;
      if (score > bestScore) {
        bestScore = score;
        best = az;
      }
    }
    renderer.setRenderTarget(null);
    rt.dispose();
    [w, h] = [sw, sh];
    return best;
  }
  if (pattern.az === undefined && parts.length) az = autoAzimuth();

  return {
    canvas,
    render(phase) {
      const f = frameAt(pattern, phase);
      applyPose(fig.bones, f.pose, f.extra);
      fig.update();
      for (const l of live) l.update(fig);
      renderer.render(scene, cam);
    },
    azimuth: () => az,
    setAzimuth(d) {
      az = d;
      place();
    },
    resize(nw, nh) {
      w = Math.max(1, nw);
      h = Math.max(1, nh);
      renderer.setSize(w, h, false);
      place();
    },
    dispose() {
      renderer.dispose();
      // free the WebGL context now; iOS allows only a few at once
      renderer.forceContextLoss();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}

/** The exercise in 3D, looping. Drag sideways to turn the figure. */
export default function Figure3D({ pattern, parts, phase: fixed }: { pattern: Pattern3D; parts: BodyPart[]; phase?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let stage: Stage;
    try {
      stage = createStage(canvas, pattern, parts);
    } catch {
      return; // no WebGL: leave the space empty
    }
    let az = stage.azimuth();
    const fit = () => stage.resize(canvas.clientWidth, canvas.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    // The movement is the content here, so it plays even with iOS Reduce Motion on.
    const dur = (pattern.dur ?? 3) * 1000;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      stage.render(fixed ?? ((now - t0) % dur) / dur);
      if (fixed === undefined) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // drag to turn
    let dragX: number | null = null;
    const down = (e: PointerEvent) => {
      dragX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (dragX === null) return;
      az -= (e.clientX - dragX) * 0.6;
      dragX = e.clientX;
      stage.setAzimuth(az);
      if (fixed !== undefined) stage.render(fixed);
    };
    const up = () => (dragX = null);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      stage.dispose();
    };
  }, [pattern, parts, fixed]);
  return <canvas ref={ref} className="figure3d" style={{ width: '100%', aspectRatio: '4 / 3', display: 'block', touchAction: 'pan-y' }} />;
}
