# LOCKIN — personal consistency dashboard

LOCKIN is a personal consistency dashboard for check-ins, nutrition, water, tasks,
study/focus, habits, career goals, calendar history, analytics and monthly recaps.

It has two modes, chosen automatically from environment variables:

| Mode | When | Storage | Accounts |
| --- | --- | --- | --- |
| **Cloud (multi-user)** | `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set | Supabase Postgres, isolated per user with Row Level Security | Email + password, magic link, password reset, account deletion |
| **Local (single workspace)** | Those variables are missing | `.lockin-data/data.json` (or Netlify Blobs on Netlify) | None — one shared workspace |

Cloud mode is what you want when other people use the app: every person signs up,
gets their own profile and only ever sees their own rows.

## Run it locally (cloud mode)

1. Create a free project at <https://supabase.com/dashboard>.
2. Open **SQL Editor**, paste the whole of
   [`supabase/migrations/20261023000000_init.sql`](supabase/migrations/20261023000000_init.sql)
   and run it once. This creates every table, constraint, trigger, RPC and RLS policy.
3. Copy **Project Settings → API → Project URL** and the **anon / publishable key**.
4. Create `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

5. Install and run:

   ```bash
   npm install
   npm run dev
   ```

6. Open <http://localhost:3000>, create an account and check that
   **Authentication → Users** in Supabase shows it.

`NEXT_PUBLIC_*` values are read by the server at runtime, so restarting `npm run dev`
is enough. On Netlify, environment changes need a new deploy.

### Supabase auth URLs

In **Authentication → URL Configuration** set the Site URL to your app origin and
add these redirect URLs:

```text
http://localhost:3000/auth/callback
http://localhost:3000/auth/confirm
https://your-site.netlify.app/auth/callback
https://your-site.netlify.app/auth/confirm
```

Email confirmation is on by default. During a quick private test you can disable it
in **Authentication → Providers → Email**, or keep it and click the emailed link.

## Run it without a database

Without Supabase variables, LOCKIN uses the single private workspace in
`.lockin-data/data.json`. That is useful for offline development or a personal
single-user install, but it is **not** multi-user: everyone who opens the app edits
the same records.

`/setup` always explains the connection state and the remaining steps.

## Where data lives

- **Cloud mode:** Postgres tables in your Supabase project, owned by `auth.users` rows.
  Row Level Security means a signed-in user can only read/write rows where
  `user_id = auth.uid()`. The service-role key is never used or shipped to the browser.
- **Local mode:** `.lockin-data/data.json` next to the app (mode `0600`), or Netlify
  Blobs when running on Netlify.

Use **Settings → Your data** for a JSON/CSV backup. In cloud mode, **Settings →
Delete account** removes the auth user and cascades across all owned records.

## Honest-data rules

- Missing data is shown as missing, never as zero.
- Partial check-ins stay partial until completed.
- Historical targets are versioned by effective date.
- Monthly recaps are generated deterministically from saved evidence.
- AI narration is optional and off by default.

## Verify

```bash
npm run typecheck
npm test          # unit tests, including the local client
npm run test:db   # applies the migration to real Postgres (PGlite), checks RLS/RPCs
npm run build
```

On a low-memory WSL machine the build can exceed the guest memory limit; run it with
`NODE_OPTIONS=--max-old-space-size=1024 npm run build`.

## Deploy

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for the full Supabase + Netlify checklist.
The short version: set the same three environment variables in Netlify, deploy, then
add the Netlify URL to Supabase Auth redirect URLs.
