import { useState } from 'react';
import { ExerciseDetail } from './ExerciseDetail';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseRow, Filters, GroupedList, useExerciseList } from './ExercisePicker';

export function ExercisesTab() {
  const [q, setQ] = useState('');
  const [part, setPart] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<'name' | 'count'>('name');
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useExerciseList(q, part, cat, sort);
  return (
    <div className="page">
      <div className="row">
        <h1 style={{ flex: 1 }}>Exercises</h1>
        <button className="btn soft sm" onClick={() => setCreating(true)}>
          New
        </button>
      </div>
      <Filters {...{ q, setQ, part, setPart, cat, setCat, sort, setSort }} />
      {list.length === 0 && (
        <div className="empty">
          <p>{q ? `'${q}' not found` : 'No exercises yet'}</p>
          <button className="btn primary" onClick={() => setCreating(true)}>
            Create New Exercise
          </button>
        </div>
      )}
      <GroupedList list={list} render={(e) => <ExerciseRow e={e} onClick={() => setOpen(e.id)} />} />
      {open && <ExerciseDetail id={open} onClose={() => setOpen(null)} />}
      {creating && <ExerciseForm initialName={q} onClose={() => setCreating(false)} onSaved={() => setCreating(false)} />}
    </div>
  );
}
