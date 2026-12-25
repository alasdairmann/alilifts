import { TIMER_SOUNDS, playTimerSound, setPlayOnSilent, unlockAudio, type TimerSoundId } from '../timer';
import { useRef, useState } from 'react';
import type { Exercise, Template, Workout } from '../shared/model';
import { putMany, saveSettings, snapshot, useStore } from '../store';
import { syncNow } from '../sync';
import { Dialog, REST_OPTIONS, relativeDay, useTick } from './common';
import { GymSettings } from './Gyms';
import { ImportReview } from './ImportReview';

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  // The share sheet lets iPhone save to Files; fall back to a download link.
  if (navigator.canShare?.({ files: [file] })) {
    void navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function SettingsTab() {
  const { settings, sync, exercises, workouts, templates } = useStore();
  const [csv, setCsv] = useState<string | null>(null);
  const [restore, setRestore] = useState<null | { exercises: Exercise[]; templates: Template[]; workouts: Workout[] }>(null);
  const [error, setError] = useState<string | null>(null);
  const csvInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  useTick(15000);

  const syncText =
    sync.state === 'syncing'
      ? 'Syncing…'
      : sync.state === 'disabled'
        ? 'Off: open through the private link'
        : sync.state === 'offline'
          ? 'Offline, will retry'
          : sync.state === 'error'
            ? `Error: ${sync.error}`
            : sync.lastSync
              ? `Synced ${new Date(sync.lastSync).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} ${relativeDay(sync.lastSync).toLowerCase()}`
              : 'Not synced yet';

  return (
    <div className="page">
      <h1>Settings</h1>

      <h2>Workout</h2>
      <div className="list">
        <label>
          <span style={{ flex: 1 }}>Weight unit</span>
          <select value={settings.unit} onChange={(e) => void saveSettings({ unit: e.target.value as 'kg' | 'lb' })}>
            <option value="kg">kg</option>
            <option value="lb">lb</option>
          </select>
        </label>
        <label>
          <span style={{ flex: 1 }}>Default rest for new exercises</span>
          <select value={settings.defaultRest} onChange={(e) => void saveSettings({ defaultRest: +e.target.value })}>
            {REST_OPTIONS.filter(Boolean).map((s) => (
              <option key={s} value={s}>
                {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span style={{ flex: 1 }}>Rest finished sound</span>
          <select
            value={settings.timerSound}
            onChange={(e) => {
              const id = e.target.value as TimerSoundId;
              void saveSettings({ timerSound: id });
              unlockAudio();
              playTimerSound(id);
            }}
          >
            {TIMER_SOUNDS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span style={{ flex: 1 }}>Volume</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.timerVolume ?? 1}
            style={{ width: 140 }}
            onChange={(e) => void saveSettings({ timerVolume: +e.target.value })}
            onPointerUp={(e) => {
              unlockAudio();
              playTimerSound(settings.timerSound, +(e.target as HTMLInputElement).value);
            }}
          />
        </label>
        <label>
          <span style={{ flex: 1 }}>Preview sound</span>
          <button
            className="btn sm"
            onClick={(e) => {
              e.preventDefault();
              unlockAudio();
              playTimerSound(settings.timerSound);
            }}
          >
            Play
          </button>
        </label>
        <label>
          <span style={{ flex: 1 }}>
            Play sound with phone on silent
            <div className="muted small">Can pause music from other apps</div>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.soundOnSilent}
            onChange={(e) => {
              void saveSettings({ soundOnSilent: e.target.checked });
              setPlayOnSilent(e.target.checked);
            }}
          />
        </label>
        <label>
          <span style={{ flex: 1 }}>Timer vibration</span>
          <input type="checkbox" className="switch" checked={settings.timerVibrate} onChange={(e) => void saveSettings({ timerVibrate: e.target.checked })} />
        </label>
        <label>
          <span style={{ flex: 1 }}>Ask to update template on finish</span>
          <input type="checkbox" className="switch" checked={settings.finishPrompt} onChange={(e) => void saveSettings({ finishPrompt: e.target.checked })} />
        </label>
      </div>

      <GymSettings />

      <h2>Sync</h2>
      <div className="list">
        <div>
          <span style={{ flex: 1 }}>{syncText}</span>
          <button className="link" onClick={() => void syncNow()}>
            Sync now
          </button>
        </div>
        <div className="muted">{sync.pending} change{sync.pending === 1 ? '' : 's'} waiting to upload</div>
      </div>

      <h2>Data</h2>
      <div className="list">
        <button onClick={() => csvInput.current?.click()}>Import from Strong (CSV)</button>
        <button
          onClick={() => {
            const stamp = new Date().toISOString().slice(0, 10);
            download(`alilifts-backup-${stamp}.json`, JSON.stringify(snapshot()));
          }}
        >
          Export backup
        </button>
        <button onClick={() => backupInput.current?.click()}>Restore backup</button>
        <div className="muted small">
          {[...workouts.values()].filter((w) => !w.deleted).length} workouts · {[...templates.values()].filter((w) => !w.deleted).length} templates · {[...exercises.values()].filter((w) => !w.deleted).length} exercises
        </div>
      </div>
      <p className="muted small">AliLifts keeps your data on this phone and copies it to your Cloudflare database. Keep the app's link private: it is the key.</p>

      <input
        ref={csvInput}
        type="file"
        accept=".csv,text/csv,text/plain"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setCsv(await f.text());
        }}
      />
      <input
        ref={backupInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const data = JSON.parse(await f.text());
            if (data.app !== 'alilifts') throw new Error('Not an AliLifts backup');
            setRestore(data);
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          }
        }}
      />
      {csv && <ImportReview text={csv} onClose={() => setCsv(null)} />}
      {restore && (
        <Dialog
          title="Restore backup?"
          text={`${restore.workouts.length} workouts, ${restore.templates.length} templates and ${restore.exercises.length} exercises will replace matching records here and in the cloud. Records not in the backup are kept.`}
          onClose={() => setRestore(null)}
          actions={[
            {
              label: 'Restore',
              kind: 'danger',
              onClick: async () => {
                const r = restore;
                setRestore(null);
                await putMany('exercises', r.exercises);
                await putMany('templates', r.templates);
                await putMany('workouts', r.workouts);
              },
            },
            { label: 'Cancel', onClick: () => setRestore(null) },
          ]}
        />
      )}
      {error && <Dialog title="Could not read file" text={error} actions={[{ label: 'OK', onClick: () => setError(null) }]} />}
      <div className="muted small version">
        Version {__BUILD__}
        <button
          className="link"
          onClick={async () => {
            const reg = await navigator.serviceWorker?.getRegistration();
            await reg?.update().catch(() => {});
            location.reload();
          }}
        >
          Check for update
        </button>
      </div>
    </div>
  );
}
