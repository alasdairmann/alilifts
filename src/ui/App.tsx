import { WorkoutSummary } from './WorkoutSummary';
import { useEffect, useState } from 'react';
import type { Workout } from '../shared/model';
import { activeWorkout, useStore } from '../store';
import { Sheet, useTick } from './common';
import { ExercisesTab } from './ExercisesTab';
import { HistoryTab } from './HistoryTab';
import { IconDumbbell, IconGear, IconHistory, IconPlus } from './icons';
import { LiveWorkout, elapsed } from './LiveWorkout';
import { SettingsTab } from './SettingsTab';
import { StartTab } from './StartTab';
import { formatRest } from '../shared/model';
import { useRestTimer } from '../timer';

/** The minimised workout: tap it, or swipe it up, to get back in. */
function MiniBar({ name, time, onOpen }: { name: string; time: string; onOpen: () => void }) {
  const rest = useRestTimer();
  const left = rest ? Math.max(0, Math.ceil((rest.endsAt - Date.now()) / 1000)) : 0;
  let y0: number | null = null;
  return (
    <button
      className="minibar"
      onClick={onOpen}
      onTouchStart={(e) => (y0 = e.touches[0].clientY)}
      onTouchMove={(e) => {
        if (y0 != null && y0 - e.touches[0].clientY > 30) {
          y0 = null;
          onOpen();
        }
      }}
    >
      <span className="grabber" />
      <span className="mb-row">
        <span className="t">{name}</span>
        <span className="mb-time">{time}</span>
      </span>
      <span className="mb-sub">{left > 0 ? `Rest ${formatRest(left)}` : 'Workout in progress · tap to resume'}</span>
    </button>
  );
}

type Tab = 'history' | 'start' | 'exercises' | 'settings';

export function App() {
  const s = useStore();
  const [tab, setTabState] = useState<Tab>(() => (localStorage.getItem('alilifts.tab') as Tab) || 'start');
  // The app reopens where it was left: same tab, and any unfinished workout on screen.
  const setTab = (t: Tab) => {
    localStorage.setItem('alilifts.tab', t);
    setTabState(t);
  };
  const [open, setOpen] = useState(true);
  const [summary, setSummary] = useState<Workout | null>(null);
  const active = activeWorkout(s);
  useTick(1000, !!active && !open);

  // A workout left open when the app closed reopens straight away.
  useEffect(() => {
    if (!active) setOpen(true);
  }, [active]);

  if (!s.ready) return null;

  return (
    <div className="app">
      {tab === 'history' && <HistoryTab />}
      {tab === 'start' && <StartTab openLive={() => setOpen(true)} />}
      {tab === 'exercises' && <ExercisesTab />}
      {tab === 'settings' && <SettingsTab />}

      {active && !open && (
        <MiniBar name={active.name} time={elapsed(active)} onOpen={() => setOpen(true)} />
      )}

      <nav className="tabbar">
        {(
          [
            ['history', 'History', <IconHistory key="h" />],
            ['start', 'Start Workout', <IconPlus key="s" />],
            ['exercises', 'Exercises', <IconDumbbell key="e" />],
            ['settings', 'Settings', <IconGear key="g" />],
          ] as const
        ).map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {icon}
            {label}
          </button>
        ))}
      </nav>

      {active && open && (
        <LiveWorkout
          key={active.id}
          w={active}
          onMinimise={() => setOpen(false)}
          onFinished={(w) => {
            setSummary(w);
            setTab('history');
          }}
        />
      )}
      {summary && (
        <Sheet auto onClose={() => setSummary(null)}>
          <div className="sheet-body" style={{ paddingTop: 8 }}>
            <WorkoutSummary w={s.workouts.get(summary.id) ?? summary} onDone={() => setSummary(null)} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
