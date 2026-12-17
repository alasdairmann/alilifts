// Dev-only gallery of every pattern: npm run dev, then open /guide-preview.html
// ?p=name shows one pattern; ?phase=0.3 freezes the animation.
import { createRoot } from 'react-dom/client';
import { ExerciseFigure, MuscleMap } from './ExerciseFigure';
import { PATTERNS } from './patterns';
import { GUIDES } from '../../shared/guides';
import { bodyPartsFor } from '../../shared/catalog';

const q = new URLSearchParams(location.search);
const only = q.get('p');
const phase = q.get('phase');
const pick = q.get('names')?.split('|').map((n) => n.toLowerCase());
const names = Object.keys(GUIDES).filter((n) => (!only || GUIDES[n].pattern === only) && (!pick || pick.includes(n)));
const byPattern = q.get('by') === 'pattern';
const list = byPattern ? Object.keys(PATTERNS).filter((p) => !only || p === only).map((p) => ({ title: p, pattern: p, parts: bodyPartsFor(names.find((n) => GUIDES[n].pattern === p) ? GUIDES[names.find((n) => GUIDES[n].pattern === p)!].name : '') })) : names.map((n) => ({ title: GUIDES[n].name, pattern: GUIDES[n].pattern, parts: bodyPartsFor(GUIDES[n].name) }));

createRoot(document.getElementById('root')!).render(
  <div className="g" style={q.get('cols') ? { gridTemplateColumns: `repeat(${q.get('cols')},1fr)` } : undefined}>
    {list.map((x) => (
      <div className="c" key={x.title}>
        <b>{x.title}</b> <span style={{ color: '#888' }}>{x.pattern}</span>
        {PATTERNS[x.pattern] ? <ExerciseFigure pattern={PATTERNS[x.pattern]} parts={x.parts} phase={phase ? Number(phase) : undefined} /> : <div>missing</div>}
        {q.get('map') && <MuscleMap parts={x.parts} />}
      </div>
    ))}
  </div>,
);
