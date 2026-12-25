import { RegionChart } from './RegionChart';
import { useState } from 'react';
import { workoutFromTemplate } from '../shared/finish';
import { untagged } from '../shared/gyms';
import { uid, type Template, type Workout } from '../shared/model';
import { activeWorkout, live, put, remove, useStore } from '../store';
import { Dialog, Menu, Sheet, relativeDay, type MenuItem } from './common';
import { GymTags, TagPastSheet, chooseGym } from './Gyms';
import { IconClock, IconX } from './icons';
import { TemplateEditor } from './TemplateEditor';

export function useStartWorkout(openLive: () => void) {
  const s = useStore();
  const [conflict, setConflict] = useState<Workout | null>(null);
  const start = (blank: Workout) => {
    const w: Workout = { ...blank, gym: s.settings.gym ?? undefined };
    const cur = activeWorkout(s);
    if (cur) return setConflict(w);
    void put('workouts', w).then(openLive);
  };
  const dialog = conflict && (
    <Dialog
      title="Workout in progress"
      text="Finish or cancel the current workout first, or discard it and start the new one."
      onClose={() => setConflict(null)}
      actions={[
        {
          label: 'Resume current workout',
          kind: 'primary',
          onClick: () => {
            setConflict(null);
            openLive();
          },
        },
        {
          label: 'Discard it and start new',
          kind: 'danger',
          onClick: async () => {
            const cur = activeWorkout(s);
            if (cur) await remove('workouts', cur);
            await put('workouts', { ...conflict, startedAt: Date.now() });
            setConflict(null);
            openLive();
          },
        },
        { label: 'Cancel', onClick: () => setConflict(null) },
      ]}
    />
  );
  return { start, dialog };
}

export function emptyWorkout(): Workout {
  const h = new Date().getHours();
  const name = h < 12 ? 'Morning Workout' : h < 17 ? 'Afternoon Workout' : 'Evening Workout';
  return { id: uid(), updatedAt: Date.now(), name, startedAt: Date.now(), endedAt: null, exercises: [] };
}

export function StartTab({ openLive }: { openLive: () => void }) {
  const s = useStore();
  const { exercises, workouts } = s;
  const templates = live(s.templates).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const [editing, setEditing] = useState<{ t: Template; isNew?: boolean } | null>(null);
  const [preview, setPreview] = useState<Template | null>(null);
  const [menu, setMenu] = useState<{ title: string; items: MenuItem[] } | null>(null);
  const { start, dialog } = useStartWorkout(openLive);
  const [tagging, setTagging] = useState(false);
  const gym = s.settings.gym ?? undefined;
  const left = gym ? untagged(workouts.values()).length : 0;

  const lastDone = (t: Template) => {
    let best = 0;
    for (const w of workouts.values()) if (!w.deleted && w.endedAt && (w.templateId === t.id || w.name === t.name)) best = Math.max(best, w.startedAt);
    return best || null;
  };
  const exName = (id: string) => exercises.get(id)?.name ?? 'Unknown';

  const newTemplate = (): Template => ({
    id: uid(),
    updatedAt: Date.now(),
    name: '',
    sortOrder: templates.length ? Math.max(...templates.map((t) => t.sortOrder)) + 1 : 0,
    exercises: [],
  });

  const templateMenu = (t: Template) =>
    setMenu({
      title: t.name,
      items: [
        { label: 'Edit Template', onClick: () => setEditing({ t }) },
        {
          label: 'Duplicate',
          onClick: () =>
            void put('templates', {
              ...structuredClone(t),
              id: uid(),
              name: `${t.name} copy`,
              sortOrder: t.sortOrder + 0.5,
            }),
        },
        { label: 'Delete', danger: true, onClick: () => void remove('templates', t) },
      ],
    });

  return (
    <div className="page">
      <h1>Start Workout</h1>
      <GymTags value={gym} onChange={(g) => void chooseGym(g)} />
      {left > 0 && (
        <button className="link small" onClick={() => setTagging(true)}>
          {left} past workout{left === 1 ? ' has' : 's have'} no gym. Tag {left === 1 ? 'it' : 'them'}
        </button>
      )}
      <h2 className="muted small" style={{ textTransform: 'uppercase', fontSize: 13 }}>
        Quick Start
      </h2>
      <button className="btn primary block" onClick={() => start(emptyWorkout())}>
        Start an Empty Workout
      </button>
      <div className="row" style={{ marginTop: 28 }}>
        <h2 style={{ margin: 0 }}>Templates</h2>
        <span className="spacer" />
        <button className="btn soft sm" onClick={() => setEditing({ t: newTemplate(), isNew: true })}>
          + Template
        </button>
      </div>
      <div className="muted small" style={{ margin: '12px 0 8px', fontWeight: 700 }}>
        My Templates ({templates.length})
      </div>
      {templates.length === 0 && <div className="empty">No templates yet. Create one, or import from Strong in Settings to rebuild yours.</div>}
      <div className="grid2">
        {templates.map((t) => {
          const last = lastDone(t);
          return (
            <div className="card-wrap" key={t.id}>
              <button className="card tcard" style={{ width: '100%' }} onClick={() => setPreview(t)}>
                <div className="title">{t.name}</div>
                <div className="ex">{t.exercises.map((e) => exName(e.exerciseId)).join(', ')}</div>
                <div className="when">
                  <IconClock />
                  {last ? relativeDay(last) : 'Never'}
                </div>
              </button>
              <button className="icon-btn menu-dot" aria-label={`${t.name} menu`} onClick={() => templateMenu(t)}>
                •••
              </button>
            </div>
          );
        })}
      </div>

      {preview && (
        <Sheet
          auto
          onClose={() => setPreview(null)}
          footer={
            <button
              className="btn primary block lg"
              onClick={() => {
                const t = preview;
                setPreview(null);
                start(workoutFromTemplate(t));
              }}
            >
              Start Workout
            </button>
          }
        >
          <div className="sheet-head">
            <button aria-label="Close" onClick={() => setPreview(null)}>
              <IconX />
            </button>
            <div className="title">{preview.name}</div>
            <button
              className="link"
              onClick={() => {
                setEditing({ t: preview });
                setPreview(null);
              }}
            >
              Edit
            </button>
          </div>
          <div className="sheet-body">
            <div className="muted small" style={{ marginBottom: 10 }}>
              Last performed: {lastDone(preview) ? relativeDay(lastDone(preview)!) : 'never'}
            </div>
            <RegionChart entries={preview.exercises} />
            {preview.exercises.map((e) => (
              <div key={e.id} className="row" style={{ padding: '6px 0' }}>
                <span className="avatar" style={{ width: 32, height: 32, fontSize: 14 }}>
                  {exName(e.exerciseId)[0]}
                </span>
                <span>
                  {e.sets.length} x {exName(e.exerciseId)}
                </span>
              </div>
            ))}
            {preview.note && <div className="note-field">{preview.note}</div>}
          </div>
        </Sheet>
      )}
      {editing && <TemplateEditor initial={editing.t} isNew={editing.isNew} onClose={() => setEditing(null)} />}
      {menu && <Menu title={menu.title} items={menu.items} onClose={() => setMenu(null)} />}
      {tagging && <TagPastSheet onClose={() => setTagging(false)} />}
      {dialog}
    </div>
  );
}
