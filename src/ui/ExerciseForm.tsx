import { useState } from 'react';
import { BODY_PART_GROUPS, CATEGORIES, DEFAULT_REST, uid, type BodyPart, type Category, type Exercise } from '../shared/model';
import { put, useStore } from '../store';
import { Sheet } from './common';
import { IconX } from './icons';

export function ExerciseForm({ existing, initialName = '', onSaved, onClose }: { existing?: Exercise; initialName?: string; onSaved: (e: Exercise) => void; onClose: () => void }) {
  const { settings } = useStore();
  const [name, setName] = useState(existing?.name ?? initialName);
  const [bodyParts, setBodyParts] = useState<BodyPart[]>(existing?.bodyParts ?? []);
  const toggle = (b: BodyPart) => setBodyParts((cur) => (cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b]));
  const [category, setCategory] = useState<Category>(existing?.category ?? 'machine');
  const ok = name.trim().length > 0;
  const save = async () => {
    if (!ok) return;
    const e: Exercise = existing
      ? { ...existing, name: name.trim(), bodyParts, category }
      : { id: uid(), updatedAt: Date.now(), name: name.trim(), bodyParts, category, isCustom: true, restSeconds: settings.defaultRest ?? DEFAULT_REST, warmupRestSeconds: 60 };
    await put('exercises', e);
    onSaved(e);
  };
  return (
    <Sheet onClose={onClose}>
      <div className="sheet-head">
        <button aria-label="Close" onClick={onClose}>
          <IconX />
        </button>
        <div className="title">{existing ? 'Edit Exercise' : 'Create New Exercise'}</div>
        <button className="link" style={{ opacity: ok ? 1 : 0.4 }} onClick={save}>
          Save
        </button>
      </div>
      <div className="sheet-body form">
        <label>Name</label>
        <input aria-label="Exercise name" value={name} placeholder="Add Name" onChange={(e) => setName(e.target.value)} autoFocus />
        <label>Muscles worked</label>
        <p className="muted small" style={{ margin: '0 0 6px' }}>
          Pick all that apply, main one first.
        </p>
        {BODY_PART_GROUPS.map((g) => (
          <div key={g.region} className="chip-group">
            <div className="chip-region">{g.region}</div>
            <div className="chips">
              {g.parts.map((b) => {
                const i = bodyParts.indexOf(b);
                return (
                  <button key={b} className={`chip${i >= 0 ? ' on' : ''}${i === 0 ? ' primary' : ''}`} aria-pressed={i >= 0} onClick={() => toggle(b)}>
                    {b}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <label>Category</label>
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`chip${c.id === category ? ' on' : ''}`} onClick={() => setCategory(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
