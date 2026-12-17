// Dev page: window.renderGuide(pattern, parts, frames) returns JPEG/PNG data URLs.
import * as THREE from 'three';
import { PATTERNS } from '../../figure/patterns';
import type { BodyPart } from '../../../shared/model';
import { createGuideStage, loadBody } from './anatomyRender';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 480);
const H = Number(q.get('h') ?? 360);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
const DEFAULT_AZ = { side: 58, front: 28, back: 152 } as const;

const body = await loadBody(q.get('base') ?? 'http://localhost:5300');

async function renderGuide(pattern: string, parts: BodyPart[], phases: number[], az?: number, type = 'image/png') {
  const pt = PATTERNS[pattern];
  const stage = createGuideStage(renderer, body, pt, parts, W, H);
  const base = pt.az ?? DEFAULT_AZ[pt.frames[0].view as 'side'];
  if (az !== undefined) stage.setAzimuth(az);
  else if (pt.az !== undefined || !parts.length) stage.setAzimuth(base);
  else stage.autoAzimuth(base);
  const out: string[] = [];
  for (const ph of phases) {
    stage.render(ph);
    out.push(canvas.toDataURL(type, 0.92));
    await new Promise((r) => setTimeout(r, 0));
  }
  return { frames: out, az: stage.azimuth() };
}
(window as unknown as { renderGuide: typeof renderGuide }).renderGuide = renderGuide;
document.body.dataset.ready = '1';
