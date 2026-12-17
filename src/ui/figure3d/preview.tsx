// Dev-only: npm run dev, then /guide-preview3d.html?names=Pull Up|Hip Thrust (Barbell)&phase=0.5
// or ?by=pattern for every pattern. Renders stills one at a time (browsers allow few WebGL
// contexts), and exposes window.renderFrames(pattern, parts, n, w, h) for making GIFs.
import { GUIDES } from '../../shared/guides';
import { bodyPartsFor } from '../../shared/catalog';
import { PATTERNS } from '../figure/patterns';
import { createStage } from './Figure3D';
import type { BodyPart } from '../../shared/model';

const q = new URLSearchParams(location.search);
const phases = (q.get('phase') ?? '0.08,0.5').split(',').map(Number);
const pick = q.get('names')?.split('|').map((n) => n.toLowerCase());
const W = Number(q.get('w') ?? 480);
const H = Math.round((W * 3) / 4);
const cols = q.get('cols');
const root = document.getElementById('root')!;
const grid = document.createElement('div');
grid.className = 'g';
if (cols) grid.style.gridTemplateColumns = `repeat(${cols},1fr)`;
root.appendChild(grid);

const items =
  q.get('by') === 'pattern'
    ? Object.keys(PATTERNS)
        .filter((p) => !q.get('p') || q.get('p')!.split('|').includes(p))
        .map((p) => {
          const g = Object.values(GUIDES).find((x) => x.pattern === p);
          return { title: p, pattern: p, parts: bodyPartsFor(g?.name ?? '') };
        })
    : Object.values(GUIDES)
        .filter((g) => !pick || pick.includes(g.name.toLowerCase()))
        .map((g) => ({ title: g.name, pattern: g.pattern, parts: bodyPartsFor(g.name) }));

const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = H;
canvas.style.cssText = `position:fixed;left:-9999px;width:${W}px;height:${H}px`;
document.body.appendChild(canvas);

function frames(pattern: string, parts: BodyPart[], ph: number[], az?: number): string[] {
  const stage = createStage(canvas, PATTERNS[pattern], parts);
  stage.resize(W, H);
  if (az !== undefined) stage.setAzimuth(az);
  const out = ph.map((p) => {
    stage.render(p);
    return canvas.toDataURL('image/jpeg', 0.9);
  });
  stage.dispose();
  return out;
}
(window as unknown as { renderFrames: typeof frames }).renderFrames = frames;

async function run() {
for (const it of items) {
  await new Promise((r) => setTimeout(r, 0));
  const cell = document.createElement('div');
  cell.className = 'c';
  cell.innerHTML = `<b>${it.title}</b> <span style="color:#888">${it.pattern}</span>`;
  grid.appendChild(cell);
  const az = q.get('az') ? Number(q.get('az')) : undefined;
  for (const src of frames(it.pattern, it.parts, phases, az)) {
    const img = document.createElement('img');
    img.src = src;
    cell.appendChild(img);
  }
}
document.body.dataset.done = '1';
}
void run();
