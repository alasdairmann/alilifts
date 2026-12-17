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
        <button className="minibar" onClick={() => setOpen(true)}>
          <span className="t">{active.name}</span>
          <span className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {elapsed(active)}
          </span>
        </button>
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
