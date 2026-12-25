import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Shown in Settings so it is easy to tell which version a phone is running.
const sha = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) ?? 'dev';
  }
})();
const BUILD = `${sha} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative URLs: the app is served under /k/<key>/ and must stay inside it.
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    VitePWA({
      // The Worker serves the manifest so its start_url stays inside the private link.
      manifest: false,
      injectRegister: false,
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/api\//],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // exercise animations are cached as they are first opened, not all up front
        runtimeCaching: [
          {
            // shown from the phone at once, and refreshed for next time in case the clip was rebuilt
            urlPattern: /\/moves\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'moves' },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
