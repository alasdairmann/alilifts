# AliLifts

A personal replacement for Strong: templates, live workouts and history, with no template limit.
Built as a web app for the iPhone Home Screen, hosted on Cloudflare with cloud sync.
The spec is the PRD "AliLifts PRD: a personal replacement for Strong".

## How it fits together

| Part | Where | Notes |
| --- | --- | --- |
| App | `src/` | React + TypeScript + Vite. One editor (`src/ui/Editor.tsx`) in three modes: template, live workout, past workout |
| Working copy of the data | IndexedDB on the phone | Every tap writes locally first, so the gym's signal never matters |
| Offline | Service worker (vite-plugin-pwa) | App opens with no connection once loaded |
| Sync API + hosting | `worker/index.ts` | One Cloudflare Worker serves the files and `POST api/sync`, backed by D1 |
| Strong import | `src/shared/importStrong.ts` | Tested against the real export (232 workouts, 5,917 sets, 117 exercises) |

### Gyms

A workout can carry a gym name (`gym`), picked with the tags at the top of the Start tab or the workout.
Machine and cable exercises then take their best sets, greyed numbers and PRs only from workouts at that
gym (`src/shared/gyms.ts`). Free weights share one history, unless Settings > Gyms is set to Everything.
A new workout starts at the gym of the last one. The Machines/Everything setting is kept per device; the
tag on each workout syncs.

### Private link

Everything lives under `/k/<SYNC_KEY>/`. Any other path returns 404, and the sync API only answers
inside that path. `SYNC_KEY` is a Worker secret: a long random string. The Home Screen icon stores the
full link, so nothing is ever typed. Anyone with the link can read and change the data, so keep it private.

### Sync

Records sync one at a time: one exercise, one template (with its sets) or one workout (with its sets).
Each carries `id`, `updatedAt` and a `deleted` tombstone. Local changes go to an outbox and are pushed
in batches; the server keeps the newer `updatedAt` (last writer wins) and gives each accepted write a
sequence number. Devices pull everything after the last sequence number they saw.
Sync runs on open, on reconnect, after each change (1.5 s debounce) and every minute while open.

## Develop

```sh
npm install
npm test             # importer, finish prompt logic
npm run dev          # Vite only, no sync (open http://localhost:5173)
echo 'SYNC_KEY=dev' > .dev.vars
npm run preview:worker   # full app + local D1 at http://localhost:8787/k/dev/
```

The importer tests read the real Strong export from `STRONG_CSV`
(default `/mnt/project-files/strong-export/strong_workouts.csv`); they are skipped if it is missing.
The export is personal data and is not committed.

## Deploy to Cloudflare (one-time setup)

1. Create a D1 database named `alilifts` (Workers & Pages > D1). Put its ID in `wrangler.jsonc`.
   Tables are created by the Worker on first request.
2. Connect this repository as a Worker (Workers & Pages > Create > Import a repository).
   Build command `npm run build`, deploy command `npx wrangler deploy`.
3. Add a secret `SYNC_KEY` on the Worker (Settings > Variables and Secrets), for example the output of
   `openssl rand -base64 32 | tr -d '/+=' | cut -c1-32`.
4. Open `https://alilifts.<your-subdomain>.workers.dev/k/<SYNC_KEY>/` in Safari on the iPhone,
   then Share > Add to Home Screen.
5. In the app, Settings > Import from Strong, pick the CSV. Full Body A, B and C are rebuilt from
   the most recent workout of each.

Every push to the production branch redeploys; the phone picks up the new version on its next open.
The live Worker deploys from `claude/project-thread-y8vuj2` (the repo's default branch); preview builds are off
to keep build minutes for production.

Free plan headroom: D1 allows 500 MB per database (the full history is about 1 MB) and 50 queries per
request (sync uses at most 4). Workers Builds allows 3,000 build minutes a month; a build takes about one.
