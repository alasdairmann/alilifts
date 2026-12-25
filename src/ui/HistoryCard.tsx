import { formatSet, trimNum, type Workout } from '../shared/model';
import { bestSet, workoutVolume } from '../shared/stats';
import { useStore } from '../store';
import { fmtDateTime, fmtMinutes } from './common';
import { IconClock, IconTrophy } from './icons';
import { useDerived } from './useDerived';

export function HistoryCard({ w, onClick, onMenu }: { w: Workout; onClick?: () => void; onMenu?: () => void }) {
  const { exercises, settings } = useStore();
  const { prCount, prs: allPrs } = useDerived();
  const prEx = new Set((allPrs.get(w.id) ?? []).map((p) => p.exerciseId));
  const vol = workoutVolume(w, exercises);
  const prs = prCount.get(w.id) ?? 0;
  const volShown = settings.unit === 'lb' ? vol * 2.20462 : vol;
  return (
    <div className="card-wrap">
      <button className="card hcard" onClick={onClick}>
        <div className="title">{w.name}</div>
        <div className="muted small" style={{ marginTop: 2 }}>
          {fmtDateTime(w.startedAt)}
          {w.gym && ` · ${w.gym}`}
        </div>
        <div className="stats">
          <span className="row" style={{ gap: 4 }}>
            <IconClock /> {fmtMinutes(w.durationMinutes)}
          </span>
          <span>
            {trimNum(Math.round(volShown))} {settings.unit}
          </span>
          {prs > 0 && <span className="pill">{prs} PR{prs > 1 ? 's' : ''}</span>}
        </div>
        <div className="cols">
          <div className="h">Exercise</div>
          <div className="h">Best Set</div>
          {w.exercises.map((e) => {
            const ex = exercises.get(e.exerciseId);
            const cat = ex?.category ?? 'machine';
            const b = bestSet(e.sets, cat);
            return [
              <div className="c" key={e.id + 'n'}>
                {e.sets.length} x {ex?.name ?? 'Unknown'}
                {prEx.has(e.exerciseId) && (
                  <span className="pr-ic" aria-label="PR">
                    <IconTrophy size={13} />
                  </span>
                )}
              </div>,
              <div className="c" key={e.id + 'b'}>
                {b ? formatSet(b, cat, settings.unit) : '-'}
              </div>,
            ];
          })}
        </div>
      </button>
      {onMenu && (
        <button className="icon-btn menu-dot" aria-label={`${w.name} menu`} onClick={onMenu}>
          •••
        </button>
      )}
    </div>
  );
}
