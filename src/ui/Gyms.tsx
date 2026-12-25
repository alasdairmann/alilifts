import { useState } from 'react';
import { atGym, listGyms, matchGym, moveGym, untagged } from '../shared/gyms';
import { activeWorkout, getState, nextGym, putMany, saveSettings, useStore } from '../store';
import { Dialog, Menu, Prompt, Sheet, fmtDate } from './common';
import { IconPin, IconX } from './icons';

export function useGyms(): string[] {
  const { workouts, settings } = useStore();
  return listGyms(workouts.values(), settings.gyms);
}

/** The gym in use: the live workout's, or else the one picked on the Start tab. */
export function useCurrentGym(): string | undefined {
  const s = useStore();
  const active = activeWorkout(s);
  return active ? active.gym : nextGym(s);
}

/** Pick the gym of the next workout. The ones after it follow the last workout. */
export function chooseGym(gym: string | undefined) {
  const { gyms } = getState().settings;
  return saveSettings({ gym: gym ?? null, gyms: gym && !gyms.includes(gym) ? [...gyms, gym] : gyms });
}

/** One tag per gym. Tapping the selected one clears it. */
export function GymTags({ value, onChange }: { value: string | undefined; onChange: (gym: string | undefined) => void }) {
  const gyms = useGyms();
  const [adding, setAdding] = useState(false);
  return (
    <div className="gym-tags" role="group" aria-label="Gym">
      <IconPin />
      {gyms.map((g) => (
        <button key={g} className={`chip${g === value ? ' on' : ''}`} aria-pressed={g === value} onClick={() => onChange(g === value ? undefined : g)}>
          {g}
        </button>
      ))}
      <button className="chip add" onClick={() => setAdding(true)}>
        + Gym
      </button>
      {adding && (
        <Prompt
          title="Add a gym"
          placeholder="Bali, Dubai…"
          onClose={() => setAdding(false)}
          onDone={(v) => {
            setAdding(false);
            const gym = matchGym(v, gyms);
            if (gym) onChange(gym);
          }}
        />
      )}
    </div>
  );
}

/** Local calendar day, as a date input writes it. */
const dayOf = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Give older workouts a gym, by date range. */
export function TagPastSheet({ onClose }: { onClose: () => void }) {
  const { workouts } = useStore();
  const gyms = useGyms();
  const list = untagged(workouts.values());
  const [gym, setGym] = useState<string | undefined>(gyms.length === 1 ? gyms[0] : undefined);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const first = list.length ? dayOf(list[0].startedAt) : '';
  const last = list.length ? dayOf(list[list.length - 1].startedAt) : '';
  const picked = list.filter((w) => dayOf(w.startedAt) >= (from || first) && dayOf(w.startedAt) <= (to || last));
  return (
    <Sheet
      onClose={onClose}
      footer={
        list.length > 0 && (
          <button
            className="btn primary block lg"
            disabled={!gym || !picked.length}
            onClick={async () => {
              const g = gym!;
              await putMany('workouts', picked.map((w) => ({ ...w, gym: g })));
              setFrom('');
              setTo('');
              setGym(undefined);
              if (picked.length === list.length) onClose();
            }}
          >
            {gym ? `Tag ${picked.length} workout${picked.length === 1 ? '' : 's'} as ${gym}` : 'Pick a gym'}
          </button>
        )
      }
    >
      <div className="sheet-head">
        <button aria-label="Close" onClick={onClose}>
          <IconX />
        </button>
        <div className="title">Tag Past Workouts</div>
        <span style={{ width: 22 }} />
      </div>
      <div className="sheet-body form">
        {list.length === 0 ? (
          <div className="empty">Every past workout has a gym</div>
        ) : (
          <>
            <p className="muted small">
              {list.length} workout{list.length === 1 ? ' has' : 's have'} no gym, from {fmtDate(list[0].startedAt)} to {fmtDate(list[list.length - 1].startedAt)}. Tag the dates of a trip first, then
              everything left as your usual gym. Workouts that already have a gym don't change.
            </p>
            <label>Gym</label>
            <GymTags value={gym} onChange={setGym} />
            <div className="row">
              <div style={{ flex: 1 }}>
                <label htmlFor="tag-from">From</label>
                <input id="tag-from" type="date" value={from || first} min={first} max={last} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="tag-to">To</label>
                <input id="tag-to" type="date" value={to || last} min={first} max={last} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Settings: which exercises are split by gym, and the list of gyms. */
export function GymSettings() {
  const { settings, workouts, exercises } = useStore();
  const gyms = useGyms();
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tagging, setTagging] = useState(false);
  const count = (g: string) => atGym([...workouts.values()].filter((w) => !w.deleted).map((workout) => ({ workout })), g).length;
  const left = untagged(workouts.values()).length;

  const move = async (from: string, to: string | undefined) => {
    const moved = moveGym(workouts.values(), exercises.values(), from, to);
    await saveSettings({
      gym: settings.gym === from ? to : settings.gym,
      gyms: settings.gyms.flatMap((g) => (g !== from ? [g] : to ? [to] : [])),
    });
    await putMany('workouts', moved.workouts);
    await putMany('exercises', moved.exercises);
  };

  return (
    <>
      <h2>Gyms</h2>
      <div className="list">
        <label>
          <span style={{ flex: 1 }}>
            Separate numbers per gym for
            <div className="muted small">Machines includes cables. Free weights then share one history.</div>
          </span>
          <select value={settings.gymScope} onChange={(e) => void saveSettings({ gymScope: e.target.value as 'machines' | 'all' })}>
            <option value="machines">Machines</option>
            <option value="all">Everything</option>
          </select>
        </label>
        {gyms.map((g) => (
          <button key={g} onClick={() => setMenu(g)}>
            <span style={{ flex: 1 }}>{g}</span>
            <span className="muted small">
              {count(g)} workout{count(g) === 1 ? '' : 's'}
            </span>
          </button>
        ))}
        {left > 0 && <button onClick={() => setTagging(true)}>Tag past workouts ({left} without a gym)</button>}
      </div>
      {menu && (
        <Menu
          title={menu}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Rename', onClick: () => setRenaming(menu) },
            { label: 'Remove', danger: true, onClick: () => setRemoving(menu) },
          ]}
        />
      )}
      {renaming && (
        <Prompt
          title="Rename gym"
          initial={renaming}
          onClose={() => setRenaming(null)}
          onDone={(v) => {
            setRenaming(null);
            const others = gyms.filter((g) => g !== renaming);
            const name = matchGym(v, others);
            if (others.includes(name)) setError(name);
            else if (name && name !== renaming) void move(renaming, name);
          }}
        />
      )}
      {removing && (
        <Dialog
          title={`Remove ${removing}?`}
          text={`${count(removing)} workouts lose the ${removing} tag. Their sets stay as they are.`}
          onClose={() => setRemoving(null)}
          actions={[
            {
              label: 'Remove',
              kind: 'danger',
              onClick: () => {
                void move(removing, undefined);
                setRemoving(null);
              },
            },
            { label: 'Cancel', onClick: () => setRemoving(null) },
          ]}
        />
      )}
      {error && <Dialog title={`${error} already exists`} text="Pick a different name." actions={[{ label: 'OK', onClick: () => setError(null) }]} />}
      {tagging && <TagPastSheet onClose={() => setTagging(false)} />}
    </>
  );
}
