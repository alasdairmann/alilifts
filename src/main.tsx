import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadStore, tagPastOnce } from './store';
import { startSync } from './sync';
import { App } from './ui/App';
import './styles.css';

async function boot() {
  // Ask WebKit not to evict our data. Home Screen web apps usually get this.
  void navigator.storage?.persist?.().catch(() => {});
  await loadStore();
  await tagPastOnce();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  startSync();
  // The old animated guides were kept here; the 3D ones use the `moves` cache.
  if ('caches' in window) void caches.delete('guides').catch(() => {});
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    // Relative URL keeps the worker scoped to this private link.
    void navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
      // Look for a new version whenever the app comes back to the front, and hourly.
      const check = () => void reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      setInterval(check, 60 * 60 * 1000);
    });
    // A new version took over. The page still runs the old code, so reload: straight away
    // if the app just opened, otherwise the next time it goes to the background, so a
    // reload never interrupts typing in a set. Workouts and the rest timer are saved, so
    // nothing is lost either way.
    const openedAt = Date.now();
    const hadController = !!navigator.serviceWorker.controller;
    let pending = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || pending) return;
      pending = true;
      if (Date.now() - openedAt < 15000 || document.visibilityState === 'hidden') location.reload();
      else document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && location.reload());
    });
  }
}
void boot();
