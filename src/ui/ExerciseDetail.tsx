import { useState } from 'react';
import { CATEGORIES, formatSet, formatWeight, trimNum } from '../shared/model';
import { put, remove, useStore } from '../store';
import { PastWorkoutEditor } from './PastWorkoutEditor';
import { Dialog, Sheet, fmtDate } from './common';
import { atGym, gymFor } from '../shared/gyms';
import { useCurrentGym } from './Gyms';
import { ExerciseForm } from './ExerciseForm';
import { IconX } from './icons';
import { guideFor, moveMuscles } from '../shared/guides';
import { MovePlayer } from './MovePlayer';
import { useDerived } from './useDerived';


/** `gym` is the gym to compare with, when it isn't the one in use now. */
export function ExerciseDetail({ id, gym: at, onClose }: { id: string; gym?: string; onClose: () => void }) {
  const { exercises, settings, workouts } = useStore();
  const { history, records, gymRecords } = useDerived();
  const current = useCurrentGym();
  const gym = at ?? current;
  const ex = exercises.get(id);
  const guide = ex ? guideFor(ex.name) : undefined;
  const [tab, setTab] = useState<'guide' | 'history' | 'records'>(guide ? 'guide' : 'history');
  const [hereOnly, setHereOnly] = useState(() => !!gymFor(ex?.category, gym, settings.gymScope));
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [fixing, setFixing] = useState<string | null>(null);
  if (!ex) return null;
  const h = history.get(id) ?? [];
  const only = hereOnly ? gym : undefined;
  const shown = atGym(h, only);
  const r = only ? gymRecords.get(only)?.get(id) : records.get(id);
  const u = settings.unit;
  const w = (kg: number) => formatWeight(kg, ex.category, u);
  const rows: { label: string; value: string; at: number; workoutId: string }[] = [];
  if (r?.bestE1rm) rows.push({ label: 'Estimated 1RM', value: w(Math.round(r.bestE1rm.value * 10) / 10), at: r.bestE1rm.at, workoutId: r.bestE1rm.workoutId });
  if (r?.heaviest) rows.push({ label: ex.category === 'bodyweight' ? 'Most added weight' : 'Heaviest weight', value: w(r.heaviest.weight), ...r.heaviest });
  if (r?.bestVolume) rows.push({ label: 'Best set volume', value: `${w(r.bestVolume.weight)} x ${r.bestVolume.reps}`, at: r.bestVolume.at, workoutId: r.bestVolume.workoutId });
  if (r?.mostReps) rows.push({ label: 'Most reps', value: String(r.mostReps.reps), ...r.mostReps });
  if (r) for (const [reps, v] of Object.entries(r.byReps)) rows.push({ label: `Best at ${reps} rep${reps === '1' ? '' : 's'}`, value: w(v.weight), ...v });
  const openWorkout = (wid: string) => setFixing(wid);
  const fixWorkout = fixing ? workouts.get(fixing) : undefined;

  return (
    <Sheet onClose={onClose}>
      <div className="sheet-head">
        <button aria-label="Close" onClick={onClose}>
          <IconX />
        </button>
        <div className="title">{ex.name}</div>
        <button className="link" onClick={() => setEditing(true)}>
          Edit
        </button>
      </div>
      <div className="sheet-body">
        <div className="muted small">
          {ex.bodyParts.join(', ') || 'No body part'} · {CATEGORIES.find((c) => c.id === ex.category)?.label} · {h.length} workouts
        </div>
        {ex.stickyNote && <div className="sticky">{ex.stickyNote}</div>}
        <div className="seg">
          <button className={tab === 'guide' ? 'on' : ''} onClick={() => setTab('guide')}>
            Guide
          </button>
          <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
            History
          </button>
          <button className={tab === 'records' ? 'on' : ''} onClick={() => setTab('records')}>
            Records
          </button>
        </div>
        {tab !== 'guide' && gym && (
          <div className="seg" role="group" aria-label="Gyms to show">
            <button className={only ? 'on' : ''} aria-pressed={!!only} onClick={() => setHereOnly(true)}>
              {gym}
            </button>
            <button className={only ? '' : 'on'} aria-pressed={!only} onClick={() => setHereOnly(false)}>
              All Gyms
            </button>
          </div>
        )}
        {tab === 'guide' &&
          (guide ? (
            <div className="guide">
              <div className="figure-card">
                <MovePlayer move={guide.move} label={ex.name} />
                <Legend move={guide.move} />
              </div>
              <p className="lead">{guide.lead}</p>
              <div className="attn">Pay attention to:</div>
              <ul>
                {guide.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="empty">No guide for this exercise yet</div>
          ))}
        {tab === 'history' &&
          (shown.length === 0 ? (
            <div className="empty">No completed sets {only ? `at ${only} ` : ''}yet</div>
          ) : (
            shown.map(({ workout, sets }) => (
              <div className="card" key={workout.id} style={{ marginBottom: 8 }}>
                <div className="row">
                  <b>{workout.name}</b>
                  <span className="spacer" />
                  <span className="muted small">{fmtDate(workout.startedAt)}{!only && workout.gym && ` · ${workout.gym}`}</span>
                </div>
                {sets.map((s, i) => (
                  <div key={s.id} className="row small" style={{ marginTop: 4 }}>
                    <span className="muted" style={{ width: 22 }}>
                      {s.type === 'warmup' ? 'W' : i + 1}
                    </span>
                    {formatSet(s, ex.category, u)}
                  </div>
                ))}
              </div>
            ))
          ))}
        {tab === 'records' && (
          <>
            <table className="records">
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="rec-row" onClick={() => openWorkout(row.workoutId)}>
                    <td>{row.label}</td>
                    <td>
                      {row.value} <span className="muted small">{fmtDate(row.at)}</span>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td className="muted">{ex.recordsFrom ? 'Records will fill in from your next workout' : 'No records yet'}</td>
                  </tr>
                )}
              </tbody>
            </table>
            {rows.length > 0 && <p className="muted small">Tap a record to open the workout it came from and fix the set.</p>}
            {ex.recordsFrom != null && (
              <p className="muted small">
                Counting since {fmtDate(ex.recordsFrom)}.{' '}
                <button className="link" onClick={() => void put('exercises', { ...ex, recordsFrom: undefined })}>
                  Bring back all-time records
                </button>
              </p>
            )}
            {rows.length > 0 && (
              <button className="btn block" style={{ marginTop: 12 }} onClick={() => setConfirmClear(true)}>
                Clear Records
              </button>
            )}
          </>
        )}
        <div style={{ marginTop: 32 }}>
          <button className="btn danger block" onClick={() => setConfirmDelete(true)}>
            Delete Exercise
          </button>
        </div>
        <p className="muted small">Estimated 1RM uses Brzycki on sets of 12 reps or fewer. {trimNum(h.reduce((n, x) => n + x.sets.length, 0))} sets logged.</p>
      </div>
      {editing && <ExerciseForm existing={ex} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
      {fixWorkout && <PastWorkoutEditor initial={fixWorkout} onClose={() => setFixing(null)} />}
      {confirmClear && (
        <Dialog
          title="Clear records?"
          text={`Records for ${ex.name} start again from your next workout with it${gym ? ', at every gym' : ''}. Past workouts and their sets stay as they are. You can bring the old records back later.`}
          onClose={() => setConfirmClear(false)}
          actions={[
            {
              label: 'Clear Records',
              kind: 'danger',
              onClick: () => {
                void put('exercises', { ...ex, recordsFrom: Date.now() });
                setConfirmClear(false);
              },
            },
            { label: 'Cancel', onClick: () => setConfirmClear(false) },
          ]}
        />
      )}
      {confirmDelete && (
        <Dialog
          title="Delete exercise?"
          text={h.length ? `It appears in ${h.length} past workouts, which keep their sets but lose the name.` : 'It is not used in any workout.'}
          onClose={() => setConfirmDelete(false)}
          actions={[
            {
              label: 'Delete',
              kind: 'danger',
              onClick: () => {
                void remove('exercises', ex);
                onClose();
              },
            },
            { label: 'Cancel', onClick: () => setConfirmDelete(false) },
          ]}
        />
      )}
    </Sheet>
  );
}

function Legend({ move }: { move: string }) {
  const muscles = moveMuscles(move);
  const main = muscles.filter((m) => m.share >= 0.8);
  const helpers = muscles.filter((m) => m.share < 0.8);
  const names = (list: typeof muscles) => list.map((m) => m.name).join(', ');
  return (
    <div className="small legend">
      <span>
        <span className="key hot" /> {names(main)}
      </span>
      {helpers.length > 0 && (
        <span>
          <span className="key warm" /> {names(helpers)}
        </span>
      )}
      <span className="hint">
        3D:{' '}
        <a href="https://github.com/cihataykas/talktofit-3d-exercises" target="_blank" rel="noreferrer">
          TalktoFit
        </a>
        ,{' '}
        <a href="https://github.com/devteamdrew/gym3d" target="_blank" rel="noreferrer">
          gym3d
        </a>{' '}
        (MIT)
      </span>
    </div>
  );
}
