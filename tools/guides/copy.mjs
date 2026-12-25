// node tools/guides/copy.mjs <checkout of talktofit-3d-exercises>
// Copies every clip the guides use, with its body and equipment, into public/moves,
// and writes the muscles of each to src/shared/moves.json. Run build.py first.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const [, , checkout] = process.argv;
if (!checkout) throw new Error('Give the path of a talktofit-3d-exercises checkout');
const data = `${checkout}/data`;
const out = 'public/moves';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The library's names, where the app has its own word for the muscle.
const RENAME = { Core: 'Abs' };
const RENAME_IN = { 'ali-wall-rotation': { 'Rear Delts': 'Rotator Cuff' } };

const guides = readFileSync('src/shared/guides.ts', 'utf8');
const used = [...new Set([...guides.matchAll(/^g\('[^']+', '([^']+)'/gm)].map((m) => m[1]))].sort();
const catalog = new Map([...read(`${data}/catalog.json`), ...read('tools/guides/moves.json')].map((e) => [e.id, e]));

rmSync(out, { recursive: true, force: true });
for (const dir of ['clips', 'rigs', 'equipment', 'skins']) mkdirSync(`${out}/${dir}`, { recursive: true });

/** The clip without its wrong forms, which the app does not show. They are two thirds of the file. See docs/FORMAT.md. */
function onlyGood(bytes) {
  const start = bytes.readUInt32LE(4);
  const { guides: _, ...header } = JSON.parse(bytes.subarray(8, start).toString());
  const parts = [];
  const layout = {};
  let at = 0;
  for (const [name, [offset, size]] of Object.entries(header.layout)) {
    if (!/^(depth|faces|good(Bar|Parts|Rigid)?)$/.test(name)) continue;
    layout[name] = [at, size];
    parts.push(bytes.subarray(start + offset, start + offset + size), Buffer.alloc(-size & 3));
    at += size + (-size & 3);
  }
  const text = Buffer.from(JSON.stringify({ ...header, paths: { good: 'good' }, layout }));
  const head = Buffer.alloc(Math.ceil((8 + text.length) / 16) * 16, ' ');
  head.write('TTF1');
  head.writeUInt32LE(head.length, 4);
  text.copy(head, 8);
  return { header, bytes: Buffer.concat([head, ...parts]) };
}

const pairs = new Set();
const moves = {};
for (const id of used) {
  const entry = catalog.get(id);
  if (!entry) throw new Error(`No clip called ${id}`);
  const { header, bytes } = onlyGood(readFileSync(`${data}/clips/${id}-male.bin`));
  pairs.add(`rigs/${header.rig}`);
  for (const name of [header.prop, header.stationary, ...(header.pieces ?? []).map((p) => p[0]), ...(header.rigid ?? [])]) {
    if (name) pairs.add(`equipment/${name}`);
  }
  writeFileSync(`${out}/clips/${id}-male.bin`, bytes);
  moves[id] = entry.muscles.map((m) => ({ name: RENAME_IN[id]?.[m.name] ?? RENAME[m.name] ?? m.name, share: m.share }));
}
for (const p of pairs) for (const ext of ['bin', 'json']) cpSync(`${data}/${p}.${ext}`, `${out}/${p}.${ext}`);
cpSync(`${data}/skins/male.jpg`, `${out}/skins/male.jpg`);
cpSync(`${checkout}/LICENSE`, `${out}/LICENSE.txt`);
cpSync(`${data}/equipment/gym3d-LICENSE.txt`, `${out}/gym3d-LICENSE.txt`);
writeFileSync('src/shared/moves.json', JSON.stringify(moves, null, 1) + '\n');
console.log(`${used.length} clips, ${readdirSync(`${out}/equipment`).length / 2} pieces of equipment`);
