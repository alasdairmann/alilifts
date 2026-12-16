import { useSyncExternalStore } from 'react';
import { getState } from './store';

/**
 * Rest timer. Runs from timestamps, not from a counter, so it shows the right time after
 * the app was backgrounded or closed. Persisted in localStorage.
 */
export interface RestTimer {
  endsAt: number;
  total: number;
  label?: string;
  setId?: string; // the set whose rest this is, so its rest row can show the countdown
}

const KEY = 'alilifts.timer';
let timer: RestTimer | null = (() => {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestTimer | null;
    return t && t.endsAt > Date.now() ? t : null;
  } catch {
    return null;
  }
})();
const listeners = new Set<() => void>();
let watch: ReturnType<typeof setInterval> | undefined;

function set(t: RestTimer | null) {
  timer = t;
  if (t) localStorage.setItem(KEY, JSON.stringify(t));
  else localStorage.removeItem(KEY);
  for (const l of listeners) l();
  clearInterval(watch);
  if (t) {
    watch = setInterval(() => {
      if (timer && Date.now() >= timer.endsAt) {
        clearInterval(watch);
        alertEnd();
        set(null);
      }
    }, 250);
  }
}
if (timer) set(timer);

export function startRest(seconds: number, label?: string, setId?: string) {
  unlockAudio();
  if (seconds <= 0) return set(null);
  set({ endsAt: Date.now() + seconds * 1000, total: seconds, label, setId });
}
export function adjustRest(delta: number) {
  if (!timer) return;
  const endsAt = timer.endsAt + delta * 1000;
  if (endsAt <= Date.now()) return set(null);
  set({ ...timer, endsAt, total: Math.max(1, timer.total + delta) });
}
export const skipRest = () => set(null);

export function useRestTimer(): RestTimer | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => timer,
  );
}

// ---- sound: iOS only plays Web Audio after a user gesture has resumed the context ----
let ctx: AudioContext | null = null;
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* no audio */
  }
}

function beep(at: number, freq: number, dur: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = freq;
  o.type = 'sine';
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.6, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

function alertEnd() {
  const { settings } = getState();
  if (settings.timerSound && ctx && document.visibilityState === 'visible') {
    const t = ctx.currentTime;
    beep(t, 880, 0.18);
    beep(t + 0.25, 880, 0.18);
    beep(t + 0.5, 1320, 0.35);
  }
  if (settings.timerVibrate && 'vibrate' in navigator) navigator.vibrate?.([200, 100, 200]);
}

// ---- keep the screen on while a workout is open ----
let lock: WakeLockSentinel | null = null;
let wantLock = false;
export async function keepAwake(on: boolean) {
  wantLock = on;
  if (!on) {
    await lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || !('wakeLock' in navigator)) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => (lock = null));
  } catch {
    /* refused, e.g. page hidden */
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantLock) void keepAwake(true);
});
