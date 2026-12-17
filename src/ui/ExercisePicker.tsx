import { useMemo, useState } from 'react';
import { BODY_PART_GROUPS, CATEGORIES, formatSet, type BodyPart, type Exercise } from '../shared/model';
import { bestSet } from '../shared/stats';
import { live, useStore } from '../store';
import { Sheet } from './common';
import { ExerciseDetail } from './ExerciseDetail';
import { ExerciseForm } from './ExerciseForm';
import { IconX } from './icons';
import { useDerived } from './useDerived';

/** Search, filter and sort the library. Shared by the picker and the Exercises tab. */
export function useExerciseList(q: string, part: string, cat: string, sort: 'name' | 'count') {
  const { exercises } = useStore();
  const { history } = useDerived();
  return useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = live(exercises).filter(
      (e) => (!part || e.bodyParts.includes(part as BodyPart)) && (!cat || e.category === cat) && words.every((w) => e.name.toLowerCase().includes(w)),
    );
    if (sort === 'count') list.sort((a, b) => (history.get(b.id)?.length ?? 0) - (history.get(a.id)?.length ?? 0));
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [exercises, history, q, part, cat, sort]);
}

export function ExerciseRow({ e, selected, onClick, onInfo }: { e: Exercise; selected?: boolean; onClick: () => void; onInfo?: () => void }) {
  const { history } = useDerived();
  const { settings } = useStore();
  const last = history.get(e.id)?.[0];
  const best = last && bestSet(last.sets, e.category);
  return (
    <div className="row">
      <button className={`exrow${selected ? ' sel' : ''}`} onClick={onClick} aria-pressed={selected}>
        <div className="avatar">{selected ? '✓' : e.name[0]?.toUpperCase()}</div>
        <div style={{ minWidth: 0 }}>
          <div className="nm">{e.name}</div>
          <div className="bp">{e.bodyParts.join(', ')}</div>
        </div>
        <div className="stat">{best ? formatSet(best, e.category, settings.unit) : ''}</div>
      </button>
      {onInfo && (
        <button className="icon-btn" style={{ width: 30, borderRadius: 15 }} aria-label={`About ${e.name}`} onClick={onInfo}>
          ?
        </button>
      )}
    </div>
  );
}

export function Filters({ q, setQ, part, setPart, cat, setCat, sort, setSort }: { q: string; setQ: (v: string) => void; part: string; setPart: (v: string) => void; cat: string; setCat: (v: string) => void; sort: 'name' | 'count'; setSort: (v: 'name' | 'count') => void }) {
  return (
    <>
      <input className="search" type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="filters">
        <select aria-label="Body part" value={part} onChange={(e) => setPart(e.target.value)}>
          <option value="">Any Body Part</option>
          {BODY_PART_GROUPS.map((g) => (
            <optgroup key={g.region} label={g.region}>
              {g.parts.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Any Category</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as 'name' | 'count')} style={{ flex: '0 0 84px' }}>
          <option value="name">A to Z</option>
          <option value="count">Most used</option>
        </select>
      </div>
    </>
  );
}

export function GroupedList({ list, render }: { list: Exercise[]; render: (e: Exercise) => React.ReactNode }) {
  let letter = '';
  return (
    <>
      {list.map((e) => {
        const l = e.name[0]?.toUpperCase() ?? '#';
        const head = l !== letter;
        letter = l;
        return (
          <div key={e.id}>
            {head && <div className="letter">{l}</div>}
            {render(e)}
          </div>
        );
      })}
    </>
  );
}

/**
 * Pick exercises. `onSuperset` adds a Superset button for 2 or more picks; `supersetOnly`
 * (adding to an existing superset) makes that the only action.
 */
export function ExercisePicker({ onDone, onClose, single, onSuperset, supersetOnly }: { onDone: (ids: string[]) => void; onClose: () => void; single?: boolean; onSuperset?: (ids: string[]) => void; supersetOnly?: boolean }) {
  const [q, setQ] = useState('');
  const [part, setPart] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<'name' | 'count'>('name');
  const [sel, setSel] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const list = useExerciseList(q, part, cat, sort);

  const toggle = (id: string) => {
    if (single) return onDone([id]);
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  return (
    <Sheet
      onClose={onClose}
      footer={
        !single && onSuperset && (supersetOnly ? sel.length >= 1 : sel.length >= 2) ? (
          <div className="picker-actions">
            {!supersetOnly && (
              <button className="btn block" onClick={() => onDone(sel)}>
                Add {sel.length} separately
              </button>
            )}
            <button className="btn primary block" onClick={() => onSuperset(sel)}>
              {supersetOnly ? `Add ${sel.length} to superset` : `Superset ${sel.length}`}
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="sheet-head">
        <button aria-label="Close" onClick={onClose}>
          <IconX />
        </button>
        <button className="link" onClick={() => setCreating(true)}>
          New
        </button>
        <div className="title">{single ? 'Replace Exercise' : supersetOnly ? 'Superset With' : 'Add Exercises'}</div>
        {!single && !supersetOnly && (
          <button className="link" disabled={!sel.length} style={{ opacity: sel.length ? 1 : 0.4 }} onClick={() => onDone(sel)}>
            Add{sel.length ? ` (${sel.length})` : ''}
          </button>
        )}
      </div>
      <div className="sheet-body">
        <Filters {...{ q, setQ, part, setPart, cat, setCat, sort, setSort }} />
        {list.length === 0 ? (
          <div className="empty">
            <p>'{q}' not found</p>
            <button className="btn primary" onClick={() => setCreating(true)}>
              Create New Exercise
            </button>
          </div>
        ) : (
          <GroupedList list={list} render={(e) => <ExerciseRow e={e} selected={sel.includes(e.id)} onClick={() => toggle(e.id)} onInfo={() => setInfo(e.id)} />} />
        )}
      </div>
      {creating && (
        <ExerciseForm
          initialName={q}
          onClose={() => setCreating(false)}
          onSaved={(e) => {
            setCreating(false);
            setQ('');
            if (single) onDone([e.id]);
            else setSel((s) => [...s, e.id]);
          }}
        />
      )}
      {info && <ExerciseDetail id={info} onClose={() => setInfo(null)} />}
    </Sheet>
  );
}
