import { useMemo, useState } from 'react';
import { CATEGORIES, BODY_PARTS, type BodyPart, type Category, type Template } from '../shared/model';
import { exerciseIdFor, importStrongCsv, mergeExerciseInto, templatesFromLatest } from '../shared/importStrong';
import { getState, live, putMany } from '../store';
import { Sheet, fmtDate } from './common';
import { IconX } from './icons';

export function ImportReview({ text, onClose }: { text: string; onClose: () => void }) {
  const existingByName = useMemo(() => new Map(live(getState().exercises).map((e) => [e.name, e.id])), []);
  const result = useMemo(() => {
    try {
      return importStrongCsv(text, existingByName);
    } catch (e) {
      return e instanceof Error ? e : new Error(String(e));
    }
  }, [text, existingByName]);
  const [edits, setEdits] = useState<Record<string, { category?: Category; bodyParts?: BodyPart[] }>>({});
  const [merge, setMerge] = useState<Record<string, boolean>>({});
  const names = useMemo(() => {
    if (result instanceof Error) return [];
    const latest = new Map<string, number>();
    for (const w of result.workouts) latest.set(w.name, Math.max(latest.get(w.name) ?? 0, w.startedAt));
    return [...latest].sort((a, b) => b[1] - a[1]);
  }, [result]);
  const [tplNames, setTplNames] = useState<Set<string>>(() => {
    if (result instanceof Error || !names.length) return new Set();
    const newest = names[0][1];
    // Preselect workouts done in the last 30 days of the export: the current routine.
    return new Set(names.filter(([, t]) => newest - t < 30 * 86400000).map(([n]) => n));
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  if (result instanceof Error)
    return (
      <Sheet onClose={onClose}>
        <div className="sheet-head">
          <button onClick={onClose} aria-label="Close">
            <IconX />
          </button>
          <div className="title">Import</div>
          <span />
        </div>
        <div className="sheet-body">
          <div className="empty">{result.message}</div>
        </div>
      </Sheet>
    );

  const existingWorkouts = getState().workouts;
  const fresh = result.workouts.filter((w) => !existingWorkouts.get(w.id) || existingWorkouts.get(w.id)!.deleted);
  const existingTemplateNames = new Set(live(getState().templates).map((t) => t.name));

  async function run() {
    if (result instanceof Error) return;
    setBusy(true);
    const exercises = result.exercises.map((e) => ({ ...e, ...edits[e.name] }));
    const workouts = fresh.map((w) => structuredClone(w));
    const all = result.workouts.map((w) => structuredClone(w));
    for (const [from, to] of result.likelyDuplicates) {
      if (!merge[from]) continue;
      const toId = existingByName.get(to) ?? exerciseIdFor(to);
      const fromId = existingByName.get(from) ?? exerciseIdFor(from);
      mergeExerciseInto(workouts, fromId, toId);
      mergeExerciseInto(all, fromId, toId);
      const i = exercises.findIndex((e) => e.name === from);
      if (i >= 0) exercises.splice(i, 1);
    }
    const order = Math.max(-1, ...live(getState().templates).map((t) => t.sortOrder)) + 1;
    const templates: Template[] = templatesFromLatest(all, [...tplNames].filter((n) => !existingTemplateNames.has(n)).sort())
      .filter((t) => !getState().templates.get(t.id) || getState().templates.get(t.id)!.deleted)
      .map((t, i) => ({ ...t, sortOrder: order + i }));
    await putMany('exercises', exercises);
    await putMany('workouts', workouts);
    await putMany('templates', templates);
    setDone(`Imported ${workouts.length} workouts, ${exercises.length} new exercises and ${templates.length} templates.`);
    setBusy(false);
  }

  const s = result.stats;
  return (
    <Sheet onClose={onClose}>
      <div className="sheet-head">
        <button onClick={onClose} aria-label="Close">
          <IconX />
        </button>
        <div className="title">Import from Strong</div>
        {!done && (
          <button className="link" disabled={busy} onClick={run}>
            {busy ? 'Importing…' : 'Import'}
          </button>
        )}
      </div>
      <div className="sheet-body">
        {done ? (
          <div className="empty">
            <p>{done}</p>
            <button className="btn primary" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="list">
              <div>
                {s.workouts} workouts, {s.sets} sets, {s.exercises} exercises
              </div>
              <div>{fresh.length} workouts are new. Workouts already here are skipped.</div>
              <div>{result.workouts.filter((w) => w.durationMinutes == null).length} workouts ran 4 hours or more and are imported with an unknown duration.</div>
              {result.warnings.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            {result.likelyDuplicates.length > 0 && (
              <>
                <h2>Possible renames</h2>
                <div className="list">
                  {result.likelyDuplicates.map(([from, to]) => (
                    <label key={from}>
                      <span style={{ flex: 1 }}>
                        Merge <b>{from}</b> into <b>{to}</b>
                      </span>
                      <input type="checkbox" className="switch" checked={!!merge[from]} onChange={(e) => setMerge({ ...merge, [from]: e.target.checked })} />
                    </label>
                  ))}
                </div>
              </>
            )}

            <h2>Templates to create</h2>
            <p className="muted small">Each is rebuilt from the most recent workout with that name, rest times included.</p>
            <div className="list">
              {names.slice(0, 12).map(([n, t]) => (
                <label key={n}>
                  <span style={{ flex: 1 }}>
                    {n} <span className="muted small">· {fmtDate(t)}</span>
                    {existingTemplateNames.has(n) && <span className="muted small"> · exists</span>}
                  </span>
                  <input
                    type="checkbox"
                    className="switch"
                    disabled={existingTemplateNames.has(n)}
                    checked={tplNames.has(n) && !existingTemplateNames.has(n)}
                    onChange={(e) => {
                      const next = new Set(tplNames);
                      if (e.target.checked) next.add(n);
                      else next.delete(n);
                      setTplNames(next);
                    }}
                  />
                </label>
              ))}
            </div>

            <h2>New exercises ({result.exercises.length})</h2>
            <p className="muted small">Strong's export has no category or body part. These are inferred; fix any that are wrong.</p>
            <div className="list">
              {result.exercises.map((e) => {
                const cur = { ...e, ...edits[e.name] };
                return (
                  <div key={e.id} style={{ flexWrap: 'wrap' }}>
                    <span style={{ flex: '1 1 100%', fontWeight: 600 }}>{e.name}</span>
                    <select aria-label={`${e.name} category`} value={cur.category} onChange={(ev) => setEdits({ ...edits, [e.name]: { ...edits[e.name], category: ev.target.value as Category } })}>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <select aria-label={`${e.name} body part`} value={cur.bodyParts[0] ?? ''} onChange={(ev) => setEdits({ ...edits, [e.name]: { ...edits[e.name], bodyParts: [ev.target.value as BodyPart, ...cur.bodyParts.filter((p) => p !== ev.target.value).slice(1)] } })}>
                      <option value="">Body part</option>
                      {BODY_PARTS.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
