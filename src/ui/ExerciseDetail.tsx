import { useState } from 'react';
import { CATEGORIES, formatSet, formatWeight, trimNum } from '../shared/model';
import { remove, useStore } from '../store';
import { Dialog, Sheet, fmtDate } from './common';
import { ExerciseForm } from './ExerciseForm';
import { IconX } from './icons';
import { guideFor } from '../shared/guides';
import { ExerciseFigure, MuscleMap } from './figure/ExerciseFigure';
import { PATTERNS } from './figure/patterns';
import { useDerived } from './useDerived';

export function ExerciseDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { exercises, settings } = useStore();
  const { history, records } = useDerived();
  const ex = exercises.get(id);
  const guide = ex ? guideFor(ex.name) : undefined;
  const [tab, setTab] = useState<'guide' | 'history' | 'records'>(guide ? 'guide' : 'history');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!ex) return null;
  const h = history.get(id) ?? [];
  const r = records.get(id);
  const u = settings.unit;
  const w = (kg: number) => formatWeight(kg, ex.category, u);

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
        {tab === 'guide' &&
          (guide ? (
            <div className="guide">
              {PATTERNS[guide.pattern] && (
                <div className="figure-card">
                  <ExerciseFigure pattern={PATTERNS[guide.pattern]} parts={ex.bodyParts} />
                </div>
              )}
              <p className="lead">{guide.lead}</p>
              <div className="attn">Pay attention to:</div>
              <ul>
                {guide.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              {ex.bodyParts.length > 0 && (
                <div className="figure-card muscles">
                  <MuscleMap parts={ex.bodyParts} />
                  <div className="small">
                    <span className="key hot" /> {ex.bodyParts[0]}
                    {ex.bodyParts.length > 1 && (
                      <>
                        {' '}
                        <span className="key warm" /> {ex.bodyParts.slice(1).join(', ')}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="empty">No guide for this exercise yet</div>
          ))}
        {tab === 'history' &&
          (h.length === 0 ? (
            <div className="empty">No completed sets yet</div>
          ) : (
            h.map(({ workout, sets }) => (
              <div className="card" key={workout.id} style={{ marginBottom: 8 }}>
                <div className="row">
                  <b>{workout.name}</b>
                  <span className="spacer" />
                  <span className="muted small">{fmtDate(workout.startedAt)}</span>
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
          <table className="records">
            <tbody>
              {r?.bestE1rm && (
                <tr>
                  <td>Estimated 1RM</td>
                  <td>{w(Math.round(r.bestE1rm.value * 10) / 10)}</td>
                </tr>
              )}
              {r?.heaviest && (
                <tr>
                  <td>Heaviest weight</td>
                  <td>{w(r.heaviest.weight)}</td>
                </tr>
              )}
              {r?.bestVolume && (
                <tr>
                  <td>Best set volume</td>
                  <td>
                    {w(r.bestVolume.weight)} x {r.bestVolume.reps}
                  </td>
                </tr>
              )}
              {r?.mostReps && (
                <tr>
                  <td>Most reps</td>
                  <td>{r.mostReps.reps}</td>
                </tr>
              )}
              {r &&
                Object.entries(r.byReps).map(([reps, v]) => (
                  <tr key={reps}>
                    <td>Best at {reps} rep{reps === '1' ? '' : 's'}</td>
                    <td>
                      {w(v.weight)} <span className="muted small">{fmtDate(v.at)}</span>
                    </td>
                  </tr>
                ))}
              {!r && (
                <tr>
                  <td className="muted">No records yet</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 32 }}>
          <button className="btn danger block" onClick={() => setConfirmDelete(true)}>
            Delete Exercise
          </button>
        </div>
        <p className="muted small">Estimated 1RM uses Brzycki on sets of 12 reps or fewer. {trimNum(h.reduce((n, x) => n + x.sets.length, 0))} sets logged.</p>
      </div>
      {editing && <ExerciseForm existing={ex} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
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
