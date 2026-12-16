import { trimNum, type EntryExercise } from '../shared/model';
import { setsByRegion } from '../shared/volume';
import { useStore } from '../store';

/** Horizontal bars: working sets per body region, secondary work drawn lighter. */
export function RegionChart({ entries, onlyDone = false }: { entries: EntryExercise[]; onlyDone?: boolean }) {
  const { exercises } = useStore();
  const rows = setsByRegion(entries, exercises, onlyDone);
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.direct + r.indirect));
  return (
    <div className="region-chart" role="img" aria-label={`Sets per body part: ${rows.map((r) => `${r.region} ${trimNum(r.direct + r.indirect)}`).join(', ')}`}>
      <div className="rc-title">Sets per body part</div>
      {rows.map((r) => (
        <div key={r.region} className="rc-row">
          <span className="rc-label">{r.region}</span>
          <span className="rc-track">
            <span className="rc-direct" style={{ width: `${(r.direct / max) * 100}%` }} />
            <span className="rc-indirect" style={{ width: `${(r.indirect / max) * 100}%` }} />
          </span>
          <span className="rc-value">{trimNum(r.direct + r.indirect)}</span>
        </div>
      ))}
      <div className="rc-legend">
        <span className="rc-key rc-direct" /> main muscle <span className="rc-key rc-indirect" /> also worked (half a set)
      </div>
    </div>
  );
}
