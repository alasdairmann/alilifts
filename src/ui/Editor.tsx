import { DndContext, MeasuringStrategy, MouseSensor, TouchSensor, closestCenter, pointerWithin, type CollisionDetection, useSensor, useSensors, type DragEndEvent, type DragMoveEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { gymFor } from '../shared/gyms';
import { columnsFor, formatRest, formatSet, newSet, uid, type EntryExercise, type Exercise, type RepRange, type SetEntry, type SetType, type Template, type Workout } from '../shared/model';
import { bestByRange, bestByRow, bestOptions, fillFromPrev, pickBest, previousSets, rowRanges, suggestedSets, type BestOption } from '../shared/stats';
import { put, useStore } from '../store';
import { setRestRemaining, skipRest, startRest, unlockAudio, useRestTimer } from '../timer';
import { Menu, Prompt, RestPicker, useTick, type MenuItem } from './common';
import { BestCell } from './BestCell';
import { ExerciseDetail } from './ExerciseDetail';
import { ExercisePicker } from './ExercisePicker';
import { IconCheck } from './icons';
import { NumInput } from './NumInput';
import { mergeInto, normalizeSupersets, supersetInfo, type SupersetInfo } from '../shared/superset';
import { popDeleted, pushDeleted, useDeletedCount } from '../undo';
import { useDerived } from './useDerived';

export type EditorMode = 'template' | 'live' | 'past';
type Doc = Template | Workout;

interface Props<T extends Doc> {
  mode: EditorMode;
  value: T;
  onChange: (v: T) => void;
  bar: ReactNode; // top bar, owned by the caller
  titleExtra?: ReactNode; // date and clock lines
  footer: ReactNode;
  onOpenTimer?: () => void; // live mode: tapping a running rest bar opens the timer
}

const TAG_LABEL: Record<SetType, string> = { normal: '', warmup: 'W', drop: 'D', failure: 'F' };

export function Editor<T extends Doc>({ mode, value, onChange, bar, titleExtra, footer, onOpenTimer }: Props<T>) {
  const { exercises, templates, settings } = useStore();
  const derived = useDerived();
  const [picker, setPicker] = useState<null | { replace?: string; supersetWith?: string }>(null);
  const [mergeTarget, setMergeTarget] = useState<string | null>(null);
  const mergeRef = useRef<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState<{ title?: string; items: MenuItem[] } | null>(null);
  const [prompt, setPrompt] = useState<null | { title: string; initial: string; multiline?: boolean; done: (v: string) => void }>(null);
  const [rest, setRest] = useState<null | { title: string; value: number; done: (s: number) => void }>(null);
  const lastDrag = useRef(0);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
  );

  const update = (fn: (d: T) => T) => onChange(fn(value));
  const setEx = (id: string, fn: (e: EntryExercise) => EntryExercise) =>
    update((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? fn(e) : e)) }));
  const workoutId = mode === 'template' ? undefined : value.id;
  // Live workouts fall back to the template's numbers for sets not done last time.
  const template = mode === 'live' && 'templateId' in value && value.templateId ? templates.get(value.templateId) : undefined;
  const gymOf = (exerciseId: string) => gymFor(exercises.get(exerciseId)?.category, 'gym' in value ? value.gym : undefined, settings.gymScope);
  const ssInfo = supersetInfo(value.exercises);

  function addExercises(ids: string[], superset = false, withId?: string) {
    const added: EntryExercise[] = ids.map((exerciseId) => {
      const ex = exercises.get(exerciseId);
      // Live only takes the number of sets and their types, so another gym will do for that.
      const prev =
        previousSets(derived.history, exerciseId, workoutId, 0, gymOf(exerciseId)) ?? (mode === 'live' ? previousSets(derived.history, exerciseId, workoutId) : undefined);
      const restSeconds = ex?.restSeconds ?? 120;
      // One set per set done last time, or one empty set. A live workout leaves the numbers
      // empty, because last time's already show greyed out.
      const done = mode === 'template' ? undefined : mode === 'past';
      const sets = prev?.length
        ? prev.map((p) => fillFromPrev(newSet({ restSeconds, type: p.type, done }), mode === 'live' ? undefined : p))
        : [newSet({ restSeconds, done })];
      return { id: uid(), exerciseId, restSeconds, sets };
    });
    update((d) => {
      if (withId) {
        // Join the superset of `withId`: each new exercise goes in after the group.
        let list = d.exercises;
        for (const a of added) list = mergeInto([...list, a], a.id, withId);
        return { ...d, exercises: list };
      }
      const g = superset && added.length > 1 ? uid() : undefined;
      return { ...d, exercises: [...d.exercises, ...added.map((a) => ({ ...a, supersetGroup: g }))] };
    });
  }

  // Dropping an exercise onto the middle of another makes a superset, like dropping a
  // file onto a folder. Near the top or bottom edge it reorders as usual.
  function onDragMove(e: DragMoveEvent) {
    // Use the finger position: the dragged block's own rect was measured before the
    // blocks collapsed, so it is unreliable.
    const o = e.over;
    const ev = e.activatorEvent as MouseEvent & TouchEvent;
    const startY = ev.touches?.[0]?.clientY ?? ev.clientY;
    let t: string | null = null;
    if (o && o.id !== e.active.id && startY != null) {
      const y = startY + e.delta.y;
      if (y > o.rect.top + o.rect.height * 0.2 && y < o.rect.bottom - o.rect.height * 0.2) t = String(o.id);
    }
    if (t !== mergeRef.current) {
      mergeRef.current = t;
      setMergeTarget(t);
      if (t) navigator.vibrate?.(8);
    }
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(false);
    lastDrag.current = Date.now();
    const target = mergeRef.current;
    mergeRef.current = null;
    setMergeTarget(null);
    if (target) return update((d) => ({ ...d, exercises: mergeInto(d.exercises, String(e.active.id), target) }));
    if (!e.over || e.active.id === e.over.id) return;
    update((d) => {
      const from = d.exercises.findIndex((x) => x.id === e.active.id);
      const to = d.exercises.findIndex((x) => x.id === e.over!.id);
      return { ...d, exercises: normalizeSupersets(arrayMove(d.exercises, from, to)) };
    });
  }

  function exerciseMenu(entry: EntryExercise, ex: Exercise | undefined) {
    setMenu({
      title: ex?.name,
      items: [
        { label: entry.note != null ? 'Edit Note' : 'Add Note', onClick: () => setPrompt({ title: 'Note', initial: entry.note ?? '', multiline: true, done: (v) => setEx(entry.id, (e) => ({ ...e, note: v.trim() || undefined })) }) },
        {
          label: ex?.stickyNote ? 'Edit Sticky Note' : 'Add Sticky Note',
          onClick: () =>
            ex && setPrompt({ title: 'Sticky note, shown every time', initial: ex.stickyNote ?? '', multiline: true, done: (v) => void put('exercises', { ...ex, stickyNote: v.trim() || undefined }) }),
        },
        {
          label: 'Update Rest Timers',
          onClick: () =>
            setRest({
              title: 'Rest after every working set',
              value: entry.restSeconds,
              done: (s) => {
                setEx(entry.id, (e) => ({ ...e, restSeconds: s, sets: e.sets.map((x) => (x.type === 'warmup' ? x : { ...x, restSeconds: s })) }));
                if (ex) void put('exercises', { ...ex, restSeconds: s });
              },
            }),
        },
        { label: entry.supersetGroup ? 'Add to Superset' : 'Superset With…', onClick: () => setPicker({ supersetWith: entry.id }) },
        ...(entry.supersetGroup
          ? [{ label: 'Remove from Superset', onClick: () => update((d) => ({ ...d, exercises: normalizeSupersets(ungroup(d.exercises, entry.id)) })) }]
          : []),
        { label: 'Replace Exercise', onClick: () => setPicker({ replace: entry.id }) },
        { label: 'Remove Exercise', danger: true, onClick: () => update((d) => ({ ...d, exercises: normalizeSupersets(d.exercises.filter((e) => e.id !== entry.id)) })) },
      ],
    });
  }

  return (
    <div className="editor">
      {bar}
      <div
        className="editor-scroll"
        ref={(el) => {
          // Reopen a live workout at the same scroll position it was left at.
          if (!el || mode !== 'live' || el.dataset.restored) return;
          el.dataset.restored = '1';
          const y = Number(localStorage.getItem(`alilifts.scroll.${value.id}`) ?? 0);
          if (y) requestAnimationFrame(() => (el.scrollTop = y));
        }}
        onScroll={(e) => {
          if (mode === 'live') localStorage.setItem(`alilifts.scroll.${value.id}`, String(Math.round(e.currentTarget.scrollTop)));
        }}
      >
        <div className="wtitle">
          {mode === 'template' ? (
            <input aria-label="Template name" placeholder="Template name" value={value.name} onChange={(e) => update((d) => ({ ...d, name: e.target.value }))} />
          ) : (
            <div className="name">{value.name}</div>
          )}
          <button
            className="icon-btn"
            aria-label="Workout menu"
            onClick={() =>
              setMenu({
                items: [
                  { label: 'Rename', onClick: () => setPrompt({ title: 'Name', initial: value.name, done: (v) => v.trim() && update((d) => ({ ...d, name: v.trim() })) }) },
                  { label: value.note ? 'Edit Note' : 'Add Note', onClick: () => setPrompt({ title: 'Note', initial: value.note ?? '', multiline: true, done: (v) => update((d) => ({ ...d, note: v.trim() || undefined })) }) },
                ],
              })
            }
          >
            •••
          </button>
        </div>
        {titleExtra}
        {value.note && <div className="note-field" onClick={() => setPrompt({ title: 'Note', initial: value.note ?? '', multiline: true, done: (v) => update((d) => ({ ...d, note: v.trim() || undefined })) })}>{value.note}</div>}

        <DndContext
          sensors={sensors}
          collisionDetection={byPointer}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          onDragStart={() => {
            setDragging(true);
            (document.activeElement as HTMLElement | null)?.blur();
            navigator.vibrate?.(10);
          }}
          onDragCancel={() => {
            setDragging(false);
            mergeRef.current = null;
            setMergeTarget(null);
          }}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={value.exercises.map((e) => e.id)} strategy={(args) => (mergeRef.current ? null : verticalListSortingStrategy(args))}>
            {value.exercises.map((entry) => {
              const ex = exercises.get(entry.exerciseId);
              const ss = ssInfo.get(entry.id);
              const gym = gymOf(entry.exerciseId);
              const history = derived.history.get(entry.exerciseId) ?? [];
              return (
                <ExerciseBlock
                  key={entry.id}
                  entry={entry}
                  ex={ex}
                  mode={mode}
                  collapsed={dragging}
                  prev={mode === 'live' ? suggestedSets(derived.history, value, entry, template, gym) : previousSets(derived.history, entry.exerciseId, workoutId, 0, gym)}
                  bestByRow={(ranges) => bestByRow(history, ex, (gym ? bestByRange(history, ex, gym) : derived.best.get(entry.exerciseId)) ?? {}, ranges, gym)}
                  bestOptions={(range) => bestOptions(history, ex, range, gym)}
                  onPickBest={(range, o) => {
                    if (ex && 'startedAt' in value) void put('exercises', pickBest(history, ex, range, o, value.startedAt, gym));
                  }}
                  onChange={(fn) => setEx(entry.id, fn)}
                  onName={() => Date.now() - lastDrag.current > 400 && setDetail(entry.exerciseId)}
                  onMenu={() => exerciseMenu(entry, ex)}
                  onRest={(title, v, done) => setRest({ title, value: v, done })}
                  onTag={(items) => setMenu({ title: 'Set type', items })}
                  onOpenTimer={onOpenTimer}
                  docId={value.id}
                  ss={ss}
                  mergeTarget={mergeTarget === entry.id}
                />
              );
            })}
          </SortableContext>
        </DndContext>

        <div className="editor-foot">
          <button className="btn soft block" onClick={() => setPicker({})}>
            Add Exercises
          </button>
          {footer}
        </div>
      </div>

      {picker && (
        <ExercisePicker
          single={!!picker.replace}
          supersetOnly={!!picker.supersetWith}
          onClose={() => setPicker(null)}
          onSuperset={(ids) => {
            setPicker(null);
            addExercises(ids, true, picker.supersetWith);
          }}
          onDone={(ids) => {
            setPicker(null);
            if (picker.replace) setEx(picker.replace, (e) => ({ ...e, exerciseId: ids[0] }));
            else addExercises(ids);
          }}
        />
      )}
      {detail && <ExerciseDetail id={detail} gym={'gym' in value ? value.gym : undefined} onClose={() => setDetail(null)} />}
      {menu && <Menu title={menu.title} items={menu.items} onClose={() => setMenu(null)} />}
      {prompt && (
        <Prompt
          title={prompt.title}
          initial={prompt.initial}
          multiline={prompt.multiline}
          onClose={() => setPrompt(null)}
          onDone={(v) => {
            setPrompt(null);
            prompt.done(v);
          }}
        />
      )}
      {rest && (
        <RestPicker
          title={rest.title}
          value={rest.value}
          onClose={() => setRest(null)}
          onDone={(s) => {
            setRest(null);
            rest.done(s);
          }}
        />
      )}
    </div>
  );
}

function ExerciseBlock({
  entry,
  ex,
  mode,
  collapsed,
  prev,
  bestByRow,
  bestOptions,
  onPickBest,
  onChange,
  onName,
  onMenu,
  onRest,
  onTag,
  onOpenTimer,
  docId,
  ss,
  mergeTarget,
}: {
  entry: EntryExercise;
  ex: Exercise | undefined;
  mode: EditorMode;
  collapsed: boolean;
  /** Shown greyed out in the inputs, by row. */
  prev: SetEntry[] | undefined;
  /** Live mode: the best day's sets, matched to the rows by rep range and order. */
  bestByRow: (ranges: (RepRange | undefined)[]) => (SetEntry | undefined)[];
  bestOptions: (range: RepRange) => BestOption[];
  onPickBest: (range: RepRange, o: BestOption) => void;
  onChange: (fn: (e: EntryExercise) => EntryExercise) => void;
  onName: () => void;
  onMenu: () => void;
  onRest: (title: string, v: number, done: (s: number) => void) => void;
  onTag: (items: MenuItem[]) => void;
  onOpenTimer?: () => void;
  docId: string;
  ss?: SupersetInfo;
  mergeTarget?: boolean;
}) {
  const { settings } = useStore();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.id });
  const category = ex?.category ?? 'machine';
  const cols = columnsFor(category);
  const showTicks = mode !== 'template';
  const showPrev = mode !== 'template';
  // Live: the best day in the rep range used last time, set by set. Past: last time's set.
  const ranges = mode === 'live' ? rowRanges(entry.sets, prev, category) : [];
  const refs = mode === 'live' ? bestByRow(ranges) : prev;
  const lb = settings.unit === 'lb';
  const grid = `40px ${showPrev ? 'minmax(0,1.6fr) ' : ''}${cols.map(() => 'minmax(0,1fr)').join(' ')}${showTicks ? ' 44px' : ''}`;

  const setSet = (id: string, patch: Partial<SetEntry>) => onChange((e) => ({ ...e, sets: e.sets.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const timer = useRestTimer();
  // Deleted sets are kept per exercise (and survive restarts) so a mistake can be undone.
  const canUndo = useDeletedCount(entry.exerciseId) > 0;
  const removeSet = (id: string) => {
    if (timer?.setId === id) skipRest();
    const index = entry.sets.findIndex((s) => s.id === id);
    if (index >= 0) pushDeleted(entry.exerciseId, entry.sets[index], index, docId);
    onChange((e) => ({ ...e, sets: e.sets.filter((s) => s.id !== id) }));
  };
  const undoDelete = () => {
    const d = popDeleted(entry.exerciseId);
    if (!d) return;
    navigator.vibrate?.(10);
    onChange((e) => {
      const sets = [...e.sets];
      // A set from an earlier workout comes back as not done, with a fresh id.
      const back = e.sets.some((s) => s.id === d.set.id) ? null : d.from === docId ? d.set : { ...d.set, id: uid(), done: mode === 'template' ? undefined : false, doneAt: undefined };
      if (!back) return e;
      sets.splice(Math.min(d.index, sets.length), 0, back);
      return { ...e, sets };
    });
  };
  const addSet = () =>
    onChange((e) => {
      const i = e.sets.length;
      const last = e.sets[i - 1];
      const done = mode === 'template' ? undefined : false;
      // Numbers come from, in order: the set just deleted, the same set last time, or
      // (in a template) the set above. A live workout shows last time's greyed out instead.
      const d = popDeleted(entry.exerciseId);
      const from = d?.set ?? (mode === 'live' ? undefined : prev?.[i]) ?? (mode === 'template' ? last : undefined);
      const s = newSet({
        restSeconds: e.restSeconds,
        type: d?.set.type ?? 'normal',
        weight: from?.weight ?? null,
        reps: from?.reps ?? null,
        distance: from?.distance ?? null,
        seconds: from?.seconds ?? null,
        done,
      });
      return { ...e, sets: [...e.sets, s] };
    });

  // Number working sets 1..n; tagged sets show their letter instead.
  let n = 0;
  const numbers = entry.sets.map((s) => (s.type === 'warmup' ? 'W' : String(++n)));

  const colLabel = (c: string) => (c === 'weight' ? (category === 'bodyweight' ? `±${settings.unit}` : settings.unit) : c === 'reps' ? 'Reps' : c === 'distance' ? 'km' : 'Time');

  return (
    <div
      ref={setNodeRef}
      className={`exblock${collapsed ? ' collapsed' : ''}${isDragging ? ' dragging' : ''}${ss ? ` ss ss-c${ss.color}${ss.index === 0 ? ' ss-first' : ''}${ss.index === ss.count - 1 ? ' ss-last' : ''}` : ''}${mergeTarget ? ' merge-target' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 5 : undefined, position: 'relative' }}
    >
      {ss && ss.index === 0 && <div className="ss-tag">Superset {ss.label}</div>}
      {mergeTarget && <div className="merge-hint">Drop to superset</div>}
      <div className="exhead">
        <button className="exname" {...attributes} {...listeners} onClick={onName} onContextMenu={(e) => e.preventDefault()}>
          {ex?.name ?? 'Unknown exercise'}
        </button>
        {!collapsed && (
          <button className="icon-btn" aria-label={`${ex?.name} menu`} onClick={onMenu}>
            •••
          </button>
        )}
      </div>
      {!collapsed && (
        <>
          {ex?.stickyNote && <div className="sticky">{ex.stickyNote}</div>}
          {entry.note && <div className="note-field">{entry.note}</div>}
          <div className="sets">
            <div className="sethead" style={{ gridTemplateColumns: grid }}>
              <div>Set</div>
              {showPrev && <div className="prev">{mode === 'live' ? 'Best' : 'Previous'}</div>}
              {cols.map((c) => (
                <div key={c}>{colLabel(c)}</div>
              ))}
              {showTicks && (
                <button
                  className="tick-head"
                  aria-label="Complete all sets"
                  onClick={() => {
                    const all = entry.sets.every((s) => s.done);
                    if (all && entry.sets.some((s) => s.id === timer?.setId)) skipRest();
                    onChange((e) => ({ ...e, sets: e.sets.map((s, i) => fillFromPrev({ ...s, done: !all, doneAt: !all ? Date.now() : undefined }, prev?.[i])) }));
                  }}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </button>
              )}
            </div>
            {entry.sets.map((s, i) => (
              <div key={s.id}>
                <SwipeRow onDelete={() => removeSet(s.id)}>
                  <div className={`setrow${s.done && showTicks ? ' done' : ''}`} style={{ gridTemplateColumns: grid }}>
                    <button
                      className={`setnum ${s.type}`}
                      aria-label={`Set ${numbers[i]} type`}
                      onClick={() =>
                        onTag(
                          (['warmup', 'drop', 'failure'] as SetType[]).map((t) => ({
                            label: { warmup: 'Warm-up Set', drop: 'Drop Set', failure: 'Failure Set', normal: '' }[t] + (s.type === t ? '  ✓' : ''),
                            accent: s.type === t,
                            onClick: () => setSet(s.id, { type: s.type === t ? 'normal' : t }),
                          })),
                        )
                      }
                    >
                      {s.type === 'normal' ? numbers[i] : TAG_LABEL[s.type]}
                    </button>
                    {showPrev && (
                      <BestCell
                        category={category}
                        unit={settings.unit}
                        range={ranges[i]}
                        options={bestOptions}
                        onPick={onPickBest}
                        onTap={() => refs?.[i] && setSet(s.id, fillFromPrev({ ...s, weight: null, reps: null, distance: null, seconds: null }, refs[i]))}
                      >
                        {refs?.[i] ? formatSet(refs[i], category, settings.unit) : '-'}
                      </BestCell>
                    )}
                    {cols.map((c) =>
                      c === 'weight' ? (
                        <NumInput key={c} label="Weight" signed={category === 'bodyweight'} value={s.weight} scale={lb ? 2.20462 : 1} suggested={prev?.[i]?.weight} placeholder="–" onChange={(v) => setSet(s.id, { weight: v })} />
                      ) : c === 'reps' ? (
                        <NumInput key={c} label="Reps" decimal={false} value={s.reps} suggested={prev?.[i]?.reps} placeholder="–" onChange={(v) => setSet(s.id, { reps: v })} />
                      ) : c === 'distance' ? (
                        <NumInput key={c} label="Distance" value={s.distance} suggested={prev?.[i]?.distance} onChange={(v) => setSet(s.id, { distance: v })} />
                      ) : (
                        <NumInput key={c} label="Minutes" value={s.seconds} scale={1 / 60} suggested={prev?.[i]?.seconds} placeholder="min" onChange={(v) => setSet(s.id, { seconds: v == null ? null : Math.round(v) })} />
                      ),
                    )}
                    {showTicks && (
                      <button
                        className={`tick${s.done ? ' on' : ''}`}
                        aria-label={`Complete set ${numbers[i]}`}
                        onClick={() => {
                          unlockAudio();
                          if (s.done) {
                            // Unticking a set by mistake also cancels the rest it started.
                            if (timer?.setId === s.id) skipRest();
                            return setSet(s.id, { done: false, doneAt: undefined });
                          }
                          setSet(s.id, { ...fillFromPrev(s, prev?.[i]), done: true, doneAt: Date.now() });
                          // In a superset the rest comes after the last exercise of the round.
                          if (mode === 'live' && (!ss || ss.index === ss.count - 1)) {
                            startRest(s.restSeconds, ex?.name, s.id);
                            navigator.vibrate?.(15);
                          }
                        }}
                      >
                        <IconCheck />
                      </button>
                    )}
                  </div>
                </SwipeRow>
                {mode === 'live' && timer?.setId === s.id ? (
                  <RestBar endsAt={timer.endsAt} total={timer.total} onOpen={onOpenTimer} />
                ) : s.restSeconds > 0 ? (
                  <SwipeRow
                    onDelete={() => {
                      if (timer?.setId === s.id) skipRest();
                      setSet(s.id, { restSeconds: 0 });
                    }}
                  >
                    <div className={`restline${s.done && showTicks ? ' done' : ''}`}>
                      <button
                        aria-label={`Rest after set ${numbers[i]}`}
                        onClick={() => onRest(`Rest after set ${numbers[i]}`, s.restSeconds, (v) => setSet(s.id, { restSeconds: v }))}
                      >
                        {formatRest(s.restSeconds)}
                      </button>
                    </div>
                  </SwipeRow>
                ) : (
                  <div className="restline-gap" />
                )}
              </div>
            ))}
          </div>
          <AddSetButton rest={entry.restSeconds} canUndo={canUndo} onAdd={addSet} onUndo={undoDelete} />
        </>
      )}
    </div>
  );
}

/**
 * Tap to add a set. After a delete, swipe right on it to put the deleted set back exactly
 * where it was, ticks and all.
 */
function AddSetButton({ rest, canUndo, onAdd, onUndo }: { rest: number; canUndo: boolean; onAdd: () => void; onUndo: () => void }) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number; locked: null | 'x' | 'y' } | null>(null);
  const swiped = useRef(false);
  const UNDO_AT = 70;
  return (
    <div className="addset-wrap">
      {canUndo && dx > 0 && <div className={`addset-undo${dx >= UNDO_AT ? ' armed' : ''}`}>↩ Undo delete</div>}
      <button
        className="btn block sm addset"
        style={{ transform: `translateX(${dx}px)`, transition: start.current ? 'none' : 'transform .2s' }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY, locked: null };
          swiped.current = false;
        }}
        onPointerMove={(e) => {
          const st = start.current;
          if (!st || !canUndo) return;
          const mx = e.clientX - st.x;
          const my = e.clientY - st.y;
          if (!st.locked && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
            st.locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
            if (st.locked === 'x') e.currentTarget.setPointerCapture(e.pointerId);
          }
          if (st.locked === 'x') {
            swiped.current = true;
            setDx(Math.max(0, Math.min(140, mx * 1.4)));
          }
        }}
        onPointerUp={() => {
          if (swiped.current && dx >= UNDO_AT) onUndo();
          start.current = null;
          setDx(0);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDx(0);
        }}
        onClick={() => {
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          onAdd();
        }}
      >
        + Add Set ({formatRest(rest)})
        {canUndo && <span className="addset-hint">swipe → to undo delete</span>}
      </button>
    </div>
  );
}

/**
 * The rest row of the set just ticked: a bar that empties as the rest runs down.
 * Drag along it to scrub: the time left follows the thumb, so dragging to the middle of
 * a 2:00 rest leaves 1:00. Dragging to the far left ends the rest. A tap opens the timer.
 */
function RestBar({ endsAt, total, onOpen }: { endsAt: number; total: number; onOpen?: () => void }) {
  useTick(250, true);
  const el = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const left = scrub ?? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const at = (clientX: number) => {
    const r = el.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    return Math.round(f * total);
  };
  return (
    <button
      ref={el}
      className={`restbar${scrub != null ? ' scrubbing' : ''}`}
      aria-label={`Rest timer, ${formatRest(left)} left. Drag to change, tap to open.`}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        if (!d.moved && Math.abs(e.clientX - d.x) < 6) return;
        d.moved = true;
        const v = at(e.clientX);
        setScrub(v);
        setRestRemaining(v);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        setScrub(null);
        if (d && !d.moved) onOpen?.();
      }}
      onPointerCancel={() => {
        drag.current = null;
        setScrub(null);
      }}
    >
      <div className="fill" style={{ width: `${(left / total) * 100}%` }} />
      <span>{formatRest(left)}</span>
    </button>
  );
}

/**
 * Swipe left to reveal Delete; a long swipe deletes. Works with touch, with a mouse drag,
 * and with a two-finger trackpad swipe on desktop.
 */
const SWIPE_GAIN = 1.6; // the row moves faster than the finger, so a short swipe goes far
const DELETE_AT = 0.33; // fraction of the row width that deletes on release
const REVEAL = 90;

function SwipeRow({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const [dx, setDxState] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dxRef = useRef(0);
  const setDx = (v: number) => {
    dxRef.current = v;
    setDxState(v);
  };
  const start = useRef<{ x: number; y: number; base: number; locked: null | 'x' | 'y' } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const wheelIdle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const del = useRef(onDelete);
  del.current = onDelete;

  const settle = () => {
    const w = wrap.current?.clientWidth ?? 320;
    const v = dxRef.current;
    if (v < -w * DELETE_AT) {
      setDx(-w);
      setTimeout(() => del.current(), 150);
    } else if (v < -30) setDx(-REVEAL);
    else setDx(0);
  };
  const begin = (x: number, y: number) => {
    start.current = { x, y, base: dxRef.current, locked: null };
    moved.current = false;
    setDragging(true);
  };
  const move = (x: number, y: number) => {
    const st = start.current;
    if (!st) return false;
    const mx = x - st.x;
    const my = y - st.y;
    // Only a clearly sideways swipe slides the row; anything else is a scroll.
    if (!st.locked && (Math.abs(mx) > 10 || Math.abs(my) > 8)) st.locked = Math.abs(mx) > Math.abs(my) * 1.5 ? 'x' : 'y';
    if (st.locked === 'x') {
      moved.current = true;
      setDx(Math.min(0, st.base + mx * SWIPE_GAIN));
      return true;
    }
    return false;
  };
  const end = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (moved.current) settle();
  };

  // Trackpad: horizontal wheel events. Registered natively so the browser's back-swipe can be prevented.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const w = el.clientWidth;
      setDragging(true);
      setDx(Math.max(-w, Math.min(0, dxRef.current - e.deltaX * SWIPE_GAIN)));
      clearTimeout(wheelIdle.current);
      wheelIdle.current = setTimeout(() => {
        setDragging(false);
        settle();
      }, 160);
    };
    // While a row slides, the list doesn't scroll.
    const onTouchMove = (e: TouchEvent) => {
      if (start.current?.locked === 'x' && e.cancelable) e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={wrap}
      className="setrow-wrap"
      onTouchStart={(e) => begin(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchMove={(e) => move(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchEnd={end}
      onTouchCancel={end}
      onMouseDown={(e) => {
        if (e.button !== 0) return;
        begin(e.clientX, e.clientY);
        const mm = (ev: MouseEvent) => {
          if (move(ev.clientX, ev.clientY)) ev.preventDefault();
        };
        const mu = () => {
          window.removeEventListener('mousemove', mm);
          window.removeEventListener('mouseup', mu);
          end();
        };
        window.addEventListener('mousemove', mm);
        window.addEventListener('mouseup', mu);
      }}
    >
      {dx < 0 && (
        <button className={`del${dx < -(wrap.current?.clientWidth ?? 320) * DELETE_AT ? ' armed' : ''}`} onClick={() => del.current()}>
          Delete
        </button>
      )}
      <div
        className="swipe-body"
        style={{ transform: `translateX(${dx}px)`, transition: dragging ? 'none' : 'transform .2s' }}
        onClickCapture={(e) => {
          // A drag is not a tap, and a tap on a swiped row closes it.
          if (moved.current) {
            e.stopPropagation();
            e.preventDefault();
            moved.current = false;
          } else if (dx !== 0) {
            e.stopPropagation();
            e.preventDefault();
            setDx(0);
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}


// The blocks collapse when a drag starts, so the dragged block's measured rect is stale.
// Go by what is under the finger, and fall back to the nearest block.
const byPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCenter(args);
};

function ungroup(list: EntryExercise[], id: string): EntryExercise[] {
  // Taking a middle member out would split the group, so it moves to just after the group.
  const i = list.findIndex((e) => e.id === id);
  const g = list[i]?.supersetGroup;
  if (!g) return list;
  const rest = list.filter((e) => e.id !== id);
  let end = rest.findIndex((e) => e.supersetGroup === g);
  while (end >= 0 && rest[end + 1]?.supersetGroup === g) end++;
  rest.splice(end + 1, 0, { ...list[i], supersetGroup: undefined });
  return rest;
}
