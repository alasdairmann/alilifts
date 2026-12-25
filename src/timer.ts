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

/** The end-of-rest sound plays three times, so one masked by music still gets noticed. */
const REPEATS = 3;
const REPEAT_GAP_MS = 1600;
let repeats: ReturnType<typeof setTimeout>[] = [];
function stopRepeats() {
  repeats.forEach(clearTimeout);
  repeats = [];
}

function set(t: RestTimer | null) {
  timer = t;
  if (t) stopRepeats(); // a new rest silences the last one's alarm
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
/** Scrub the running timer: set how much rest is left, keeping its total. Zero ends it quietly. */
export function setRestRemaining(seconds: number) {
  if (!timer) return;
  if (seconds <= 0) return set(null);
  set({ ...timer, endsAt: Date.now() + Math.min(seconds, timer.total) * 1000 });
}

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
    if (!ctx) {
      setPlayOnSilent(getState().settings.soundOnSilent);
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* no audio */
  }
}

export type TimerSoundId = 'chime' | 'marimba' | 'woodblock' | 'rising' | 'bell' | 'off';
export const TIMER_SOUNDS: { id: TimerSoundId; label: string }[] = [
  { id: 'chime', label: 'Soft chime' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'woodblock', label: 'Wood block' },
  { id: 'rising', label: 'Three rising notes' },
  { id: 'bell', label: 'Ding ding (like Strong)' },
  { id: 'off', label: 'Off' },
];

/**
 * One struck note: a few sine partials with their own decays, which is what makes a
 * synthesised tone sound like a chime or a mallet rather than a beep.
 */
function note(c: AudioContext, dest: AudioNode, at: number, freq: number, partials: [ratio: number, gain: number, decay: number][], volume: number) {
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(dest);
  for (const [ratio, gain, decay] of partials) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.05);
  }
}

const CHIME: [number, number, number][] = [[1, 1, 2.2], [2.76, 0.25, 0.9], [5.4, 0.08, 0.4]];
const MARIMBA: [number, number, number][] = [[1, 1, 0.7], [4, 0.35, 0.18], [9.8, 0.08, 0.06]];
const WOOD: [number, number, number][] = [[1, 1, 0.09], [2.3, 0.5, 0.05], [4.1, 0.2, 0.03]];
const BELL: [number, number, number][] = [[1, 1, 1.4], [2, 0.4, 0.8], [3, 0.2, 0.45]];

/**
 * Everything goes through a boost, a compressor and then a limiter. Peaks were already at full
 * scale, so the only way to be heard over music is more energy: the compressor holds each
 * note's ring up near the peak instead of letting it fade away, which is what makes it loud.
 */
let master: GainNode | null = null;
function output(c: AudioContext): GainNode {
  if (!master) {
    const squash = c.createDynamicsCompressor();
    squash.threshold.value = -30;
    squash.knee.value = 6;
    squash.ratio.value = 8;
    squash.attack.value = 0.003;
    squash.release.value = 0.25;
    const makeup = c.createGain();
    makeup.gain.value = 2.5;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.1;
    master = c.createGain();
    master.connect(squash).connect(makeup).connect(limiter).connect(c.destination);
  }
  return master;
}

export function playTimerSound(id: TimerSoundId, volume = getState().settings.timerVolume ?? 1) {
  if (!ctx || id === 'off' || volume <= 0) return;
  const c = ctx;
  const t = c.currentTime + 0.02;
  const out = output(c);
  // About 3.5 times as loud as before at full volume.
  out.gain.setValueAtTime(3.5 * volume, c.currentTime);
  switch (id) {
    case 'chime':
      note(c, out, t, 1318.5, CHIME, 0.22); // E6, one soft strike
      break;
    case 'marimba':
      note(c, out, t, 523.25, MARIMBA, 0.45); // C5
      note(c, out, t + 0.16, 783.99, MARIMBA, 0.4); // G5
      break;
    case 'woodblock':
      note(c, out, t, 880, WOOD, 0.5);
      note(c, out, t + 0.14, 880, WOOD, 0.4);
      break;
    case 'rising':
      note(c, out, t, 523.25, CHIME, 0.15);
      note(c, out, t + 0.18, 659.25, CHIME, 0.15);
      note(c, out, t + 0.36, 783.99, CHIME, 0.18);
      break;
    case 'bell':
      note(c, out, t, 1760, BELL, 0.35);
      note(c, out, t + 0.28, 1760, BELL, 0.35);
      break;
  }
}

/** iOS mutes web audio when the ring switch is on silent unless the page asks for "playback". */
export function setPlayOnSilent(on: boolean) {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = on ? 'playback' : 'auto';
}

function alertEnd() {
  const { settings } = getState();
  if (document.visibilityState === 'visible') {
    playTimerSound(settings.timerSound);
    stopRepeats();
    for (let i = 1; i < REPEATS; i++) {
      repeats.push(setTimeout(() => {
        // Starting the next rest, or leaving the app, ends the alarm.
        if (!timer && document.visibilityState === 'visible') playTimerSound(getState().settings.timerSound);
      }, i * REPEAT_GAP_MS));
    }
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
