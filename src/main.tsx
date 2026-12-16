import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadStore } from './store';
import { startSync } from './sync';
import { App } from './ui/App';
import './styles.css';

async function boot() {
  // Ask WebKit not to evict our data. Home Screen web apps usually get this.
  void navigator.storage?.persist?.().catch(() => {});
  await loadStore();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  startSync();
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    // Relative URL keeps the worker scoped to this private link.
    void navigator.serviceWorker.register('./sw.js', { scope: './' });
  }
}
void boot();
