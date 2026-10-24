# LOCKIN — single-workspace edition

LOCKIN is a personal consistency dashboard for check-ins, nutrition, water, tasks, study/focus, habits, career goals, calendar history, analytics and monthly recaps.

This edition is intentionally **single-workspace**:

- no Supabase and no login or sign-up
- no email or password
- locally, data lives in `.lockin-data/data.json`
- on the Netlify preview, data lives in Netlify Blobs
- anyone with access to the deployed URL edits the same workspace

The working preview is <https://dailytrackerlockin.netlify.app>.

Real accounts and per-user Postgres storage are the next step, not part of this preview.

## Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

For a production-style local run:

```bash
npm run build
npm start
```

## Where the data lives

By default:

```text
.lockin-data/data.json
```

The file is created automatically the first time the app opens. It is readable only by your operating-system user and is ignored by git.

To store it somewhere else, set `LOCKIN_DATA_DIR` before starting:

```bash
LOCKIN_DATA_DIR=/path/to/private/folder npm start
```

Use **Settings → Export data** for a JSON/CSV backup. To wipe everything, use **Settings → Reset local data** and type `RESET LOCAL DATA`.

## Honest-data rules

- Missing data is shown as missing, never as zero.
- Partial check-ins stay partial until completed.
- Historical targets are versioned by effective date.
- Monthly recaps are generated deterministically from saved evidence.
- AI narration is optional and off by default.

## Verify

```bash
npm run typecheck
npm test
npm run build
```

## Netlify preview

The deployed preview uses the official Next.js runtime and stores the workspace JSON in Netlify Blobs. It is already live at <https://dailytrackerlockin.netlify.app>.

Do **not** treat this as a multi-user app yet. There is no sign-in, so every visitor edits the same records. Keep the URL private or add authentication before sharing it widely.

Redeploy with `npm run deploy:netlify`. Do not use plain `netlify deploy --no-build`: it publishes `.next` at the site root and the app loads without CSS or JavaScript.

For local or VPS hosting, the app continues to use `.lockin-data/data.json`. See `DEPLOYMENT.md` for both deployment modes.
