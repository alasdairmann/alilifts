import { useState } from 'react';
import { templateFromWorkout } from '../shared/importStrong';
import { live, put, remove, useStore } from '../store';
import type { Workout } from '../shared/model';
import { Dialog, Menu, type MenuItem } from './common';
import { HistoryCard } from './HistoryCard';
import { PastWorkoutEditor } from './PastWorkoutEditor';

export function HistoryTab() {
  const s = useStore();
  const [editing, setEditing] = useState<Workout | null>(null);
  const [menu, setMenu] = useState<{ title: string; items: MenuItem[] } | null>(null);
  const [del, setDel] = useState<Workout | null>(null);
  const [limit, setLimit] = useState(40);
  const list = live(s.workouts)
    .filter((w) => w.endedAt != null)
    .sort((a, b) => b.startedAt - a.startedAt);

  let month = '';
  return (
    <div className="page">
      <h1>History</h1>
      {list.length === 0 && <div className="empty">No workouts yet. Finished workouts and imported Strong history show here.</div>}
      {list.slice(0, limit).map((w) => {
        const m = new Date(w.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        const head = m !== month;
        month = m;
        return (
          <div key={w.id}>
            {head && <div className="month">{m}</div>}
            <HistoryCard
              w={w}
              onClick={() => setEditing(w)}
              onMenu={() =>
                setMenu({
                  title: w.name,
                  items: [
                    { label: 'Edit Workout', onClick: () => setEditing(w) },
                    {
                      label: 'Save as Template',
                      onClick: () => {
                        const order = Math.max(0, ...live(s.templates).map((t) => t.sortOrder)) + 1;
                        void put('templates', templateFromWorkout(w, w.name, undefined, order));
                      },
                    },
                    { label: 'Delete', danger: true, onClick: () => setDel(w) },
                  ],
                })
              }
            />
          </div>
        );
      })}
      {list.length > limit && (
        <button className="btn block" onClick={() => setLimit((n) => n + 60)}>
          Show more ({list.length - limit} older)
        </button>
      )}
      {editing && <PastWorkoutEditor initial={editing} onClose={() => setEditing(null)} />}
      {menu && <Menu title={menu.title} items={menu.items} onClose={() => setMenu(null)} />}
      {del && (
        <Dialog
          title="Delete workout?"
          text="This cannot be undone."
          onClose={() => setDel(null)}
          actions={[
            {
              label: 'Delete',
              kind: 'danger',
              onClick: () => {
                void remove('workouts', del);
                setDel(null);
              },
            },
            { label: 'Cancel', onClick: () => setDel(null) },
          ]}
        />
      )}
    </div>
  );
}
