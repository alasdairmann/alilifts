import { useEffect, useRef, useState } from 'react';
import { applyValues, compareToTemplate, idleEnd, rebuildTemplate, type FinishPrompt } from '../shared/finish';
import { templateFromWorkout } from '../shared/importStrong';
import { gymFor } from '../shared/gyms';
import { formatDuration, formatRest, type EntryExercise, type Workout } from '../shared/model';
import { derive, fillFromPrev, suggestedSets } from '../shared/stats';
import { getState, live, put, remove, useStore } from '../store';
import { adjustRest, keepAwake, skipRest, startRest, useRestTimer } from '../timer';
import { Dialog, RestPicker, Sheet, fmtDate, fmtMinutes, useTick, type DialogAction } from './common';
import { Editor } from './Editor';
import { GymTags, chooseGym } from './Gyms';
import { attachSwipeDown } from './swipeDown';
import { IconCal, IconClock, IconDown, IconTimer } from './icons';

export function elapsed(w: Workout) {
  return formatDuration(Math.max(0, (Date.now() - w.startedAt) / 1000));
}

function TimerButton({ onOpen }: { onOpen: () => void }) {
  const t = useRestTimer();
  useTick(250, !!t);
  if (!t)
    return (
      <button className="icon-btn" style={{ width: 40, height: 36 }} aria-label="Rest timer" onClick={onOpen}>
        <IconTimer />
      </button>
    );
  const left = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
  return (
    <button className="timer-pill" aria-label="Rest timer running" onClick={onOpen}>
      <div className="fill" style={{ width: `${(1 - left / t.total) * 100}%` }} />
      <span>{formatRest(left)}</span>
    </button>
  );
}

function TimerSheet({ onClose }: { onClose: () => void }) {
  const t = useRestTimer();
  const { settings } = useStore();
  const [pick, setPick] = useState(!t);
  useTick(200, !!t);
  if (pick)
    return (
      <RestPicker
        title="Start a rest timer"
        value={settings.defaultRest}
        onClose={onClose}
        onDone={(s) => {
          startRest(s);
          setPick(false);
          if (!s) onClose();
        }}
      />
    );
  const left = t ? Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000)) : 0;
  const frac = t ? left / t.total : 0;
  return (
    <Sheet onClose={onClose}>
      <div className="sheet-head">
        <button className="link" onClick={onClose}>
          Close
        </button>
        <div className="title">Rest Timer</div>
        <span style={{ width: 40 }} />
      </div>
      <div className="sheet-body">
        <div className="bigtimer">
          <svg className="ring" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="45" fill="none" stroke="var(--field)" strokeWidth="6" />
            <circle cx="50" cy="50" r="45" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${frac * 282.7} 283`} transform="rotate(-90 50 50)" />
            <text x="50" y="56" textAnchor="middle" fontSize="20" fontWeight="800" fill="currentColor">
              {formatRest(left)}
            </text>
          </svg>
          {t?.label && <div className="muted">{t.label}</div>}
          <div className="row" style={{ gap: 12 }}>
            <button className="btn" onClick={() => adjustRest(-15)}>
              -15s
            </button>
            <button className="btn" onClick={() => adjustRest(15)}>
              +15s
            </button>
            <button
              className="btn primary"
              onClick={() => {
                skipRest();
                onClose();
              }}
            >
              Skip
            </button>
          </div>
          {!t && <div className="muted">Timer finished</div>}
        </div>
      </div>
    </Sheet>
  );
}

/** The live workout sheet. Every change is saved at once, so closing the app loses nothing. */
const AUTO_FINISH_AFTER = 2 * 60 * 60_000;

export function LiveWorkout({ w, onMinimise, onFinished }: { w: Workout; onMinimise: () => void; onFinished: (w: Workout) => void }) {
  const { templates, exercises, workouts, settings } = useStore();
  const [timerOpen, setTimerOpen] = useState(false);
  const [dlg, setDlg] = useState<null | { title: string; text?: string; actions: DialogAction[] }>(null);
  // When the workout really ended, if Finish came long after the last activity.
  const endAt = useRef<number | null>(null);
  const minimiseRef = useRef(onMinimise);
  minimiseRef.current = onMinimise;
  useTick(1000);

  // Opened again hours after the last ticked set: offer to finish it where it really ended.
  const wRef = useRef(w);
  wRef.current = w;
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const idle = idleEnd(wRef.current, Date.now());
      if (!idle || Date.now() - idle.lastActive < AUTO_FINISH_AFTER) return;
      const key = `alilifts.idleAsked.${wRef.current.id}`;
      if (localStorage.getItem(key) === String(idle.lastActive)) return;
      localStorage.setItem(key, String(idle.lastActive));
      const clock = new Date(idle.endAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const day = new Date(idle.endAt).toDateString() === new Date().toDateString() ? '' : ` on ${fmtDate(idle.endAt)}`;
      setDlg({
        title: 'Finished this workout?',
        text: `Nothing has been ticked since ${new Date(idle.lastActive).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}${day}. Finish it as ending at ${clock}?`,
        actions: [
          { label: `Finish at ${clock}`, kind: 'green', onClick: () => finishRef.current(idle.endAt) },
          { label: 'Keep Going', onClick: () => setDlg(null) },
        ],
      });
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  useEffect(() => {
    void keepAwake(true);
    return () => void keepAwake(false);
  }, []);

  const finalize = async (done: Workout, choice: 'keep' | 'values' | 'structure' | 'new') => {
    const ended = endAt.current ?? Date.now();
    const final: Workout = { ...done, endedAt: ended, durationMinutes: Math.round((ended - done.startedAt) / 60000) };
    await put('workouts', final);
    const t = final.templateId ? templates.get(final.templateId) : undefined;
    if (choice === 'values' && t) await put('templates', applyValues(t, final));
    if (choice === 'structure' && t) await put('templates', rebuildTemplate(t, final));
    if (choice === 'new') {
      const order = Math.max(0, ...live(getState().templates).map((x) => x.sortOrder)) + 1;
      const nt = templateFromWorkout(final, final.name, undefined, order);
      await put('templates', nt);
      await put('workouts', { ...final, templateId: nt.id });
    }
    skipRest();
    setDlg(null);
    localStorage.removeItem(`alilifts.scroll.${final.id}`);
    onFinished(final);
  };

  const askTemplate = (done: Workout) => {
    const t = done.templateId ? templates.get(done.templateId) : undefined;
    const kind: FinishPrompt = compareToTemplate(done, t);
    if (!settings.finishPrompt || kind === 'none') return void finalize(done, 'keep');
    const keep: DialogAction = { label: 'Keep Original Template', onClick: () => void finalize(done, 'keep') };
    if (kind === 'new')
      return setDlg({
        title: 'Save as template?',
        text: 'This workout was started empty.',
        actions: [
          { label: 'Save as New Template', kind: 'primary', onClick: () => void finalize(done, 'new') },
          { label: 'Skip', onClick: () => void finalize(done, 'keep') },
        ],
      });
    const removed = t && t.exercises.some((te) => !done.exercises.some((e) => e.exerciseId === te.exerciseId));
    const structure: DialogAction = { label: kind === 'both' ? 'Update Template and Values' : 'Update Template', kind: removed ? 'danger' : 'primary', onClick: () => void finalize(done, 'structure') };
    const values: DialogAction = { label: kind === 'both' ? 'Update Values Only' : 'Update Values', kind: kind === 'both' ? 'plain' : 'primary', onClick: () => void finalize(done, 'values') };
    setDlg({
      title: `Update ${t?.name}?`,
      text:
        kind === 'values'
          ? 'You changed weights or reps. Use them as the new targets?'
          : kind === 'structure'
            ? 'You added, removed or reordered exercises or sets.'
            : 'You changed the exercises and their values.',
      actions: kind === 'values' ? [values, keep] : kind === 'structure' ? [structure, keep] : [structure, values, keep],
    });
  };

  const discard = () => {
    skipRest();
    setDlg(null);
    void remove('workouts', w);
    onMinimise();
  };

  const finish = (preset?: number) => {
    const doneSets = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && s.type !== 'warmup').length, 0);
    if (doneSets <= 3)
      return setDlg({
        title: doneSets ? `Only ${doneSets} set${doneSets > 1 ? 's' : ''} done` : 'No sets done',
        text: 'Cancel this workout instead? Cancelling deletes it and keeps it out of your history.',
        actions: [
          { label: 'Cancel Workout', kind: 'danger', onClick: discard },
          { label: 'Finish Anyway', onClick: () => finishChecked(preset) },
          { label: 'Keep Going', onClick: () => setDlg(null) },
        ],
      });
    finishChecked(preset);
  };

  const finishRef = useRef(finish);
  finishRef.current = finish;

  const finishChecked = (preset?: number) => {
    if (preset != null) {
      endAt.current = preset;
      return finishSets();
    }
    const idle = idleEnd(w, Date.now());
    if (!idle) {
      endAt.current = null;
      return finishSets();
    }
    const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const dur = (t: number) => fmtMinutes(Math.round((t - w.startedAt) / 60000));
    setDlg({
      title: `End at ${clock(idle.endAt)}?`,
      text: `Nothing was ticked for ${fmtMinutes(Math.round((idle.resumedAt - idle.lastActive) / 60000))} after ${clock(idle.lastActive)}${new Date(idle.lastActive).toDateString() !== new Date().toDateString() ? ` on ${fmtDate(idle.lastActive)}` : ''}. Count the workout as ${dur(idle.endAt)} instead of ${dur(Date.now())}?`,
      actions: [
        {
          label: `Use ${dur(idle.endAt)}`,
          kind: 'primary',
          onClick: () => {
            endAt.current = idle.endAt;
            finishSets();
          },
        },
        {
          label: `Keep ${dur(Date.now())}`,
          onClick: () => {
            endAt.current = null;
            finishSets();
          },
        },
        { label: 'Cancel', onClick: () => setDlg(null) },
      ],
    });
  };

  const finishSets = () => {
    const unfinished = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    // Completing an unticked set takes its greyed out numbers, exactly as ticking it would.
    const { history } = derive([...workouts.values()], exercises);
    const template = w.templateId ? templates.get(w.templateId) : undefined;
    const filled = (e: EntryExercise) => {
      const suggested = suggestedSets(history, w, e, template, gymFor(exercises.get(e.exerciseId)?.category, w.gym, settings.gymScope));
      return e.sets.map((s, i) => (s.done ? s : fillFromPrev(s, suggested[i])));
    };
    const doneOnly = (complete: boolean): Workout => ({
      ...w,
      exercises: w.exercises
        .map((e) => ({
          ...e,
          sets: complete
            ? filled(e).filter((s) => s.done || s.weight != null || s.reps != null || s.seconds != null || s.distance != null).map((s) => (s.done ? s : { ...s, done: true, doneAt: endAt.current ?? Date.now() }))
            : e.sets.filter((s) => s.done),
        }))
        .filter((e) => e.sets.length),
    });
    if (!unfinished) return askTemplate(w);
    setDlg({
      title: 'Finish workout?',
      text: `${unfinished} set${unfinished > 1 ? 's are' : ' is'} not ticked.`,
      actions: [
        { label: 'Complete Unfinished Sets', kind: 'green', onClick: () => askTemplate(doneOnly(true)) },
        { label: 'Discard Unfinished Sets', kind: 'danger', onClick: () => askTemplate(doneOnly(false)) },
        { label: 'Cancel', onClick: () => setDlg(null) },
      ],
    });
  };

  return (
    <Sheet onClose={onMinimise}>
      <div
        className="drag-zone"
        ref={(el) => {
          const sheet = el?.closest('.sheet') as HTMLElement | null;
          if (sheet && !sheet.dataset.swipe) {
            sheet.dataset.swipe = '1';
            attachSwipeDown(sheet, () => minimiseRef.current());
          }
        }}
      >
        <div className="grabber" />
      </div>
      <Editor
        onOpenTimer={() => setTimerOpen(true)}
        mode="live"
        value={w}
        onChange={(v) => void put('workouts', v)}
        bar={
          <div className="editor-bar">
            <TimerButton onOpen={() => setTimerOpen(true)} />
            <button aria-label="Minimise" onClick={onMinimise} style={{ color: 'var(--muted)' }}>
              <IconDown />
            </button>
            <div className="clock">{elapsed(w)}</div>
            <button className="btn green sm" style={{ height: 36, padding: '0 18px' }} onClick={() => finish()}>
              Finish
            </button>
          </div>
        }
        titleExtra={
          <>
            <GymTags
              value={w.gym}
              onChange={(gym) => {
                void put('workouts', { ...w, gym });
                void chooseGym(gym);
              }}
            />
            <div className="meta-line">
              <IconCal /> {fmtDate(w.startedAt)}
            </div>
            <div className="meta-line">
              <IconClock /> {elapsed(w)}
            </div>
          </>
        }
        footer={
          <button
            className="btn danger block"
            onClick={() =>
              setDlg({
                title: 'Cancel workout?',
                text: 'All progress in this workout will be lost.',
                actions: [
                  {
                    label: 'Cancel Workout',
                    kind: 'danger',
                    onClick: discard,
                  },
                  { label: 'Resume', onClick: () => setDlg(null) },
                ],
              })
            }
          >
            Cancel Workout
          </button>
        }
      />
      {timerOpen && <TimerSheet onClose={() => setTimerOpen(false)} />}
      {dlg && <Dialog title={dlg.title} text={dlg.text} actions={dlg.actions} onClose={() => setDlg(null)} />}
    </Sheet>
  );
}
