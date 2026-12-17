import { useEffect, useMemo, useRef, useState } from 'react';
import type { BodyPart } from '../../shared/model';
import { lerpPose, solve, type Joint, type Placed, type Pose, type Pt, type Solved } from './rig';

/** A point: a joint of the posed figure, or a fixed spot in the scene. */
export type Ref = Joint | Pt;

export type Prop =
  | { k: 'rect'; x: number; y: number; w: number; h: number; r?: number; a?: number; front?: boolean; depth?: number; z?: number } // depth, z: 3D thickness and offset across the view
  | { k: 'path'; d: string; fill?: boolean; front?: boolean }
  | { k: 'line'; from: Ref; to: Ref; w?: number; front?: boolean; cable?: boolean }
  | { k: 'db'; at: Joint; a?: number; end?: boolean; front?: boolean } // dumbbell; end = seen end-on
  | { k: 'plate'; at: Joint; r?: number; front?: boolean } // barbell plate seen end-on
  | { k: 'pad'; at: Ref; w: number; h: number; a?: number; front?: boolean; off?: [number, number] } // off: shift from `at` (3D only)
  | { k: 'grip'; at: Joint; front?: boolean } // small handle under the hand
  | { k: 'wall'; front?: boolean } // a wall just behind the body (3D only)
  | { k: 'dipbars'; front?: boolean }; // parallel bars under both hands (3D only)

export interface Pattern {
  frames: Pose[];
  props?: Prop[];
  floor?: number;
  /** seconds for one full rep */
  dur?: number;
  /** loop through the frames instead of going there and back */
  loop?: boolean;
  /** extra room around the figure */
  pad?: number;
}

const C = {
  body: '#d9dce1',
  bodyFar: '#b9bdc4',
  edge: '#5f656e',
  idle: '#c7cbd1',
  idleFar: '#aab0b7',
  idleEdge: '#8e949c',
  hot: '#f08400',
  warm: '#f7b062',
  hotEdge: '#b85f00',
  kit: '#8c929a',
  kitDark: '#4d535b',
  floor: '#9ca2aa',
};

function easeInOut(x: number) {
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
}

/** 0..1..0 with short pauses at each end. */
function pingPong(phase: number) {
  if (phase < 0.08) return 0;
  if (phase < 0.46) return easeInOut((phase - 0.08) / 0.38);
  if (phase < 0.58) return 1;
  if (phase < 0.96) return 1 - easeInOut((phase - 0.58) / 0.38);
  return 0;
}

export function poseAt(pt: Pattern, phase: number): Pose {
  const f = pt.frames;
  if (f.length === 1) return f[0];
  if (pt.loop) {
    const x = phase * f.length;
    const i = Math.floor(x) % f.length;
    return lerpPose(f[i], f[(i + 1) % f.length], easeInOut(x - Math.floor(x)));
  }
  if (f.length === 2) return lerpPose(f[0], f[1], pingPong(phase));
  // several frames: there and back through all of them
  const k = pingPong(phase) * (f.length - 1);
  const i = Math.min(f.length - 2, Math.floor(k));
  return lerpPose(f[i], f[i + 1], k - i);
}

function refPt(s: Solved, r: Ref): Pt {
  return typeof r === 'string' ? (s.joints[r] ?? [0, 0]) : r;
}

function viewBox(pt: Pattern): string {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const grow = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (let i = 0; i <= 8; i++) {
    const s = solve(poseAt(pt, pt.loop ? i / 8 : 0.08 + (i / 8) * 0.38));
    for (const k of Object.keys(s.joints)) {
      if (k === 'head') {
        grow(s.joints[k][0] - 12, s.joints[k][1] - 14);
        grow(s.joints[k][0] + 12, s.joints[k][1] + 10);
      } else grow(...s.joints[k]);
    }
  }
  for (const p of pt.props ?? []) {
    if (p.k === 'rect') {
      grow(p.x, p.y);
      grow(p.x + p.w, p.y + p.h);
    }
  }
  if (pt.floor !== undefined) grow(x0, pt.floor + 2);
  const pad = pt.pad ?? 14;
  x0 -= pad;
  x1 += pad;
  y0 -= pad;
  y1 += pad;
  // 4:3 box, figure centred
  let w = x1 - x0;
  let h = y1 - y0;
  if (w / h < 4 / 3) {
    const nw = (h * 4) / 3;
    x0 -= (nw - w) / 2;
    w = nw;
  } else {
    const nh = (w * 3) / 4;
    y0 -= (nh - h) / 2;
    h = nh;
  }
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

function PlacedPart({ p, hot }: { p: Placed; hot: Map<BodyPart, 1 | 2> }) {
  const tr = `translate(${p.at[0].toFixed(2)} ${p.at[1].toFixed(2)}) rotate(${p.rot.toFixed(2)})${p.sx === -1 ? ' scale(-1 1)' : ''}${p.sy !== undefined && p.sy !== 1 ? ` scale(1 ${p.sy.toFixed(3)})` : ''}`;
  return (
    <g transform={tr}>
      {p.shapes.map((s, i) => {
        if (s.line) return <path key={i} d={s.d} fill="none" stroke={C.idleEdge} strokeWidth={0.35} strokeLinecap="round" />;
        if (!s.m) return <path key={i} d={s.d} fill={p.far ? C.bodyFar : C.body} stroke={C.edge} strokeWidth={0.6} strokeLinejoin="round" />;
        const h = hot.get(s.m);
        const fill = h === 1 ? C.hot : h === 2 ? C.warm : p.far ? C.idleFar : C.idle;
        return (
          <path
            key={i}
            d={s.d}
            fill={fill}
            opacity={h && p.far ? 0.8 : 1}
            stroke={h ? C.hotEdge : C.idleEdge}
            strokeWidth={0.35}
            strokeLinejoin="round"
          />
        );
      })}
    </g>
  );
}

function PropShape({ p, s }: { p: Prop; s: Solved }) {
  switch (p.k) {
    case 'rect':
      return (
        <rect
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx={p.r ?? 1.5}
          fill={C.kit}
          stroke={C.kitDark}
          strokeWidth={0.6}
          transform={p.a ? `rotate(${p.a} ${p.x} ${p.y})` : undefined}
        />
      );
    case 'path':
      return <path d={p.d} fill={p.fill ? C.kit : 'none'} stroke={C.kitDark} strokeWidth={p.fill ? 0.6 : 1.6} strokeLinecap="round" strokeLinejoin="round" />;
    case 'line': {
      const a = refPt(s, p.from);
      const b = refPt(s, p.to);
      return (
        <line
          x1={a[0]}
          y1={a[1]}
          x2={b[0]}
          y2={b[1]}
          stroke={p.cable ? C.kitDark : C.kit}
          strokeWidth={p.w ?? (p.cable ? 0.7 : 3)}
          strokeLinecap="round"
        />
      );
    }
    case 'db': {
      const [x, y] = refPt(s, p.at);
      if (p.end)
        return (
          <g transform={`translate(${x} ${y})`}>
            <circle r={5.5} fill={C.kit} stroke={C.kitDark} strokeWidth={0.6} />
            <circle r={1.6} fill={C.kitDark} />
          </g>
        );
      return (
        <g transform={`translate(${x} ${y}) rotate(${p.a ?? 0})`}>
          <rect x={-7} y={-0.9} width={14} height={1.8} fill={C.kitDark} />
          <rect x={-10} y={-4.2} width={4.4} height={8.4} rx={1.2} fill={C.kit} stroke={C.kitDark} strokeWidth={0.6} />
          <rect x={5.6} y={-4.2} width={4.4} height={8.4} rx={1.2} fill={C.kit} stroke={C.kitDark} strokeWidth={0.6} />
        </g>
      );
    }
    case 'plate': {
      const [x, y] = refPt(s, p.at);
      return (
        <g transform={`translate(${x} ${y})`}>
          <circle r={p.r ?? 11} fill={C.kit} stroke={C.kitDark} strokeWidth={0.6} />
          <circle r={(p.r ?? 11) * 0.62} fill="none" stroke={C.kitDark} strokeWidth={0.4} />
          <circle r={1.6} fill={C.kitDark} />
        </g>
      );
    }
    case 'pad': {
      const [x, y] = refPt(s, p.at);
      return (
        <rect
          x={x - p.w / 2}
          y={y - p.h / 2}
          width={p.w}
          height={p.h}
          rx={Math.min(p.w, p.h) / 2.5}
          fill={C.kit}
          stroke={C.kitDark}
          strokeWidth={0.6}
          transform={p.a ? `rotate(${p.a} ${x} ${y})` : undefined}
        />
      );
    }
    case 'grip': {
      const [x, y] = refPt(s, p.at);
      return <circle cx={x} cy={y} r={2} fill={C.kitDark} />;
    }
    case 'wall':
    case 'dipbars':
      return null;
  }
}

function hotMap(parts: BodyPart[]) {
  const m = new Map<BodyPart, 1 | 2>();
  parts.forEach((p, i) => m.set(p, i === 0 ? 1 : 2));
  return m;
}

export function Scene({ pattern, pose, parts }: { pattern: Pattern; pose: Pose; parts: BodyPart[] }) {
  const s = solve(pose);
  const hot = hotMap(parts);
  const props = pattern.props ?? [];
  return (
    <>
      {pattern.floor !== undefined && <line x1={-400} x2={400} y1={pattern.floor} y2={pattern.floor} stroke={C.floor} strokeWidth={0.8} />}
      {props
        .filter((p) => !p.front)
        .map((p, i) => (
          <PropShape key={'b' + i} p={p} s={s} />
        ))}
      {s.parts.map((p, i) => (
        <PlacedPart key={i} p={p} hot={hot} />
      ))}
      {props
        .filter((p) => p.front)
        .map((p, i) => (
          <PropShape key={'f' + i} p={p} s={s} />
        ))}
    </>
  );
}

/** The exercise animated in a loop. Still (end position) if the phone asks for reduced motion. */
export function ExerciseFigure({ pattern, parts, phase: fixed }: { pattern: Pattern; parts: BodyPart[]; phase?: number }) {
  const [phase, setPhase] = useState(fixed ?? 0.5);
  const raf = useRef(0);
  const vb = useMemo(() => viewBox(pattern), [pattern]);
  useEffect(() => {
    if (fixed !== undefined) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dur = (pattern.dur ?? 3) * 1000;
    const t0 = performance.now();
    const tick = (now: number) => {
      setPhase(((now - t0) % dur) / dur);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [pattern, fixed]);
  return (
    <svg className="figure" viewBox={vb} role="img" aria-label="Exercise diagram">
      <Scene pattern={pattern} pose={poseAt(pattern, fixed ?? phase)} parts={parts} />
    </svg>
  );
}

const STAND_F = {
  arm: [
    { u: 12, f: 8 },
    { u: 12, f: 8 },
  ],
  leg: [
    { u: 4, f: 2 },
    { u: 4, f: 2 },
  ],
} as const;

/** Front and back views of a standing figure with the target muscles in orange. */
export function MuscleMap({ parts }: { parts: BodyPart[] }) {
  const hot = hotMap(parts);
  const front = solve({ view: 'front', ...STAND_F, arm: [...STAND_F.arm], leg: [...STAND_F.leg], anchor: ['hip', 0, 0] });
  const back = solve({ view: 'back', ...STAND_F, arm: [...STAND_F.arm], leg: [...STAND_F.leg], anchor: ['hip', 80, 0] });
  return (
    <svg className="musclemap" viewBox="-40 -92 160 192" role="img" aria-label="Target muscles, front and back">
      {[front, back].map((s, k) => (
        <g key={k}>
          {s.parts.map((p, i) => (
            <PlacedPart key={i} p={p} hot={hot} />
          ))}
        </g>
      ))}
    </svg>
  );
}
