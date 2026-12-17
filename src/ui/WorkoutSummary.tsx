import { formatWeight, trimNum, type Workout } from '../shared/model';
import { bestSet, workoutVolume, type PR, type PRKind } from '../shared/stats';
import { useStore } from '../store';
import { fmtMinutes } from './common';
import { IconTrophy } from './icons';
import { useDerived } from './useDerived';

const KIND_LABEL: Record<PRKind, string> = { weight: 'Heaviest', '1rm': 'Est. 1RM', volume: 'Best set', reps: 'Most reps' };

export function ordinalSuffix(n: number) {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** Round numbers worth a bigger moment. */
export const isMilestone = (n: number) => n === 1 || n === 10 || n === 25 || n % 50 === 0;

function headline(n: number, prs: number) {
  if (n === 1) return 'Your first workout';
  if (isMilestone(n)) return `Your ${ordinalSuffix(n)} workout`;
  if (prs >= 3) return 'Record day';
  if (prs) return 'New personal best';
  return 'Workout done';
}

/**
 * Shown when a workout is finished. Counts which workout this was, the totals, and every
 * record broken. Records come from the whole history, imported workouts included.
 */
export function WorkoutSummary({ w, onDone }: { w: Workout; onDone: () => void }) {
  const { exercises, settings } = useStore();
  const { prs: allPrs, ordinal } = useDerived();
  const n = ordinal.get(w.id) ?? 0;
  const prs = allPrs.get(w.id) ?? [];
  const unit = settings.unit;
  const vol = workoutVolume(w, exercises) * (unit === 'lb' ? 2.20462 : 1);
  const sets = w.exercises.reduce((k, e) => k + e.sets.filter((s) => s.type !== 'warmup').length, 0);
  const byEx = new Map<string, PR[]>();
  for (const p of prs) byEx.set(p.exerciseId, [...(byEx.get(p.exerciseId) ?? []), p]);
  const big = isMilestone(n) || prs.length > 0;

  const prText = (p: PR) => {
    const cat = exercises.get(p.exerciseId)?.category ?? 'machine';
    if (p.kind === 'reps') return `${p.reps} reps`;
    if (p.kind === 'volume') return `${formatWeight(p.weight, cat, unit)} x ${p.reps}`;
    return formatWeight(Math.round(p.value * 10) / 10, cat, unit);
  };

  return (
    <div className="summary">
      {big && <Burst />}
      <div className="sum-badge" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="54" className="ring-bg" />
          <circle cx="60" cy="60" r="54" className="ring" strokeDasharray={`${Math.min(1, ((n - 1) % 50) / 50 + 0.02) * 339} 340`} transform="rotate(-90 60 60)" />
        </svg>
        <div className="sum-num">
          <small>#</small>
          {n}
        </div>
      </div>
      <h2 className="sum-title">{headline(n, prs.length)}</h2>
      <p className="muted sum-sub">
        {w.name} · workout number {n}
        {!isMilestone(n) && n > 1 && ` · ${50 - (n % 50)} to your ${ordinalSuffix(Math.ceil(n / 50) * 50)}`}
      </p>

      <div className="sum-stats">
        <div>
          <b>{fmtMinutes(w.durationMinutes)}</b>
          <span>Time</span>
        </div>
        <div>
          <b>
            {trimNum(Math.round(vol))}
            <small> {unit}</small>
          </b>
          <span>Volume</span>
        </div>
        <div>
          <b>{sets}</b>
          <span>Sets</span>
        </div>
        <div className={prs.length ? 'gold' : ''}>
          <b>{prs.length}</b>
          <span>PRs</span>
        </div>
      </div>

      {byEx.size > 0 && (
        <>
          <h3 className="sum-h">Records broken</h3>
          <div className="sum-prs">
            {[...byEx].map(([exId, list]) => (
              <div key={exId} className="sum-pr">
                <span className="trophy">
                  <IconTrophy size={20} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="nm">{exercises.get(exId)?.name ?? 'Exercise'}</div>
                  <div className="chips">
                    {list.map((p) => (
                      <span key={p.kind} className="pr-chip">
                        {KIND_LABEL[p.kind]} <b>{prText(p)}</b>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h3 className="sum-h">Exercises</h3>
      <div className="sum-ex">
        {w.exercises.map((e) => {
          const ex = exercises.get(e.exerciseId);
          const cat = ex?.category ?? 'machine';
          const b = bestSet(e.sets, cat);
          return (
            <div key={e.id}>
              <span>
                {e.sets.length} x {ex?.name ?? 'Unknown'} {byEx.has(e.exerciseId) && <IconTrophy size={14} />}
              </span>
              <span className="muted">{b ? (cat === 'cardio' || cat === 'duration' ? '' : `${formatWeight(b.weight ?? 0, cat, unit)} x ${b.reps ?? 0}`) : ''}</span>
            </div>
          );
        })}
      </div>

      <button className="btn primary block lg" style={{ marginTop: 20 }} onClick={onDone}>
        Done
      </button>
    </div>
  );
}

/** A one-off burst of small shapes, pure CSS, for milestones and PR days. */
function Burst() {
  const bits = Array.from({ length: 28 }, (_, i) => i);
  return (
    <div className="burst" aria-hidden="true">
      {bits.map((i) => {
        const a = (i / bits.length) * Math.PI * 2;
        const d = 90 + ((i * 37) % 70);
        return <i key={i} style={{ '--x': `${Math.cos(a) * d}px`, '--y': `${Math.sin(a) * d - 30}px`, '--r': `${(i * 53) % 360}deg`, '--h': `${(i * 47) % 360}` } as React.CSSProperties} />;
      })}
    </div>
  );
}
