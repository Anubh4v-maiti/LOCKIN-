# LOCKIN deployment handoff

This is the exact, account-level checklist required to turn the verified local source into a public HTTPS app. It intentionally contains no placeholder deployment URL: the URL only exists after Netlify creates the site.

**Current state:** multi-user source and migration complete, production build verified locally. LOCKIN runs in local single-workspace mode until the Supabase URL and anon key below are set; with them set, sign-in is required and every account gets isolated rows.

---

## 0. Prerequisites

- Node.js 22.12+ and npm 10+
- A Supabase account
- A Netlify account
- A GitHub account (or another Git host Netlify can connect to)
- Access to this source directory: `/home/anubh/lockin`

Optional command-line tools:

```bash
npm install -g netlify-cli
npm install -g supabase
# GitHub CLI: https://cli.github.com/
```

Verify:

```bash
node --version
npm --version
netlify --version
supabase --version
gh --version
```

---

## 1. Create the Supabase project

1. Sign in at <https://supabase.com/dashboard>.
2. **New project** → choose an organization, name (e.g. `lockin`), database password, region close to you.
3. Wait for provisioning.
4. From **Project Settings → API**, record:
   - **Project URL** — looks like `https://<project-ref>.supabase.co`
   - **anon public** or **publishable** key
5. **Do not use or create a service-role key for LOCKIN.** The app does not need it.

### Apply the migration

The complete schema is one file:

```text
supabase/migrations/20261023000000_init.sql
```

#### SQL editor route

1. Open **SQL Editor → New query**.
2. Paste the entire file.
3. Run it once.
4. Confirm success and then verify 18 public tables:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

Every row should have `rowsecurity = true`. The 18 tables are:

```text
career_goals
career_milestones
daily_logs
daily_reflections
daily_tasks
focus_sessions
habit_completions
habits
meals
monthly_recap_revisions
monthly_recaps
nutrition_entries
profiles
reusable_task_templates
study_sessions
target_history
water_events
water_logs
```

#### Supabase CLI route

```bash
supabase login
cd /home/anubh/lockin
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

If your CLI version requires `supabase init`, generate `.gitignore`/config in a way you are comfortable committing. This repository deliberately does not contain a guessed project ref.

### Verify the RPCs and trigger

```sql
select proname
from pg_proc
join pg_namespace n on n.oid = pg_proc.pronamespace
where n.nspname = 'public'
order by proname;
```

You should see `add_water`, `set_water`, `undo_water`, `save_checkin`, `reorder_tasks`, `delete_my_account`, `handle_new_user` and related functions.

The `on_auth_user_created` trigger on `auth.users` creates a profile. It is created by the migration.

---

## 2. Configure Supabase Auth URLs

Open **Authentication → URL Configuration**.

### Site URL

Set this to the final production origin, for example:

```text
https://YOUR-SITE.netlify.app
```

No trailing slash. If you add a custom domain later, update this value.

### Redirect URLs

Add at least:

```text
http://localhost:3000/auth/callback
http://localhost:3000/auth/confirm
https://YOUR-SITE.netlify.app/auth/callback
https://YOUR-SITE.netlify.app/auth/confirm
```

If you use Netlify deploy previews, add a staging/preview URL that Supabase will accept. Keep production and preview redirects explicit; do not use an unrestricted wildcard for a public app unless you understand the redirect implications.

### Email behavior

- **Authentication → Providers → Email** must be enabled.
- For a personal project, the default Supabase email sender is sufficient for testing but rate-limited.
- For serious use, configure **custom SMTP** under Auth settings.
- If “Confirm email” is on, the user must open the confirmation link before signing in.
- If you prefer immediate access for a private test instance, you can turn confirmation off in Supabase, but document that choice.

### Auth templates

The app supports both `?code=` exchange and `?token_hash=&type=` verification:

- `/auth/callback` calls `exchangeCodeForSession`
- `/auth/confirm` calls `verifyOtp`

Using the default Supabase `{{ .ConfirmationURL }}` template is fine. The important part is that the final redirect lands on one of the allow-listed URLs above.

---

## 3. Local verification before deployment

Create a local environment file:

```bash
cd /home/anubh/lockin
cp .env.example .env.local
```

Edit `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-OR-PUBLISHABLE-KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Then run:

```bash
npm ci
npm run typecheck
npm test
npm run test:db
npm run build
# Low-memory WSL: NODE_OPTIONS=--max-old-space-size=1024 npm run build
npm run start
```

Open <http://localhost:3000>. With the Supabase variables set, the app must leave `/setup` and show the login page. Without them it opens the local single workspace.

Do this before touching Netlify: it separates database/auth problems from deployment problems.

### Local smoke checklist

1. Sign up. Confirm the email if confirmation is enabled.
2. Sign in and confirm `/dashboard` loads.
3. Set a timezone and at least one target in `/settings`; do not use example numbers.
4. Save a quick check-in; refresh and confirm values persist.
5. Save a partial draft; refresh and confirm it remains partial.
6. Add a task and toggle it complete.
7. Add water, undo it.
8. Generate a recap for the current month.
9. Download the JSON export.
10. Delete a disposable test account and verify it disappears from **Authentication → Users**.

---

## 4. Create the Git repository

A Git repository exists at `/home/anubh/lockin`, but it has no remote and no commits. Choose one path.

### With GitHub CLI

```bash
cd /home/anubh/lockin
gh auth login
git add .
git commit -m "Build LOCKIN life tracking dashboard"
gh repo create lockin --private --source=. --remote=origin --push
```

Use `--public` only if you intend to publish the source.

### With the GitHub website

1. Create an empty repository named `lockin` (no README, no license).
2. Then:

```bash
cd /home/anubh/lockin
git add .
git commit -m "Build LOCKIN life tracking dashboard"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/lockin.git
git push -u origin main
```

Confirm `.env.local` and `.next/` are not committed:

```bash
git status --short
git ls-files | grep -E '^\.env|^\.next|node_modules' || true
```

Only `.env.example` should be tracked among environment files.

---

## 5. Create the Netlify site

### Option A — GitHub-connected site (recommended)

1. Sign in at <https://app.netlify.com/>.
2. **Add new site → Import an existing project → GitHub**.
3. Authorize GitHub and select the `lockin` repository.
4. Netlify reads `netlify.toml`; confirm:
   - Build command: `npm run build`
   - Publish directory: `.next`
   - Node version: 22
   - Plugin: `@netlify/plugin-nextjs` from `package.json`
5. Add environment variables in **Site configuration → Environment variables**:

```text
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-OR-PUBLISHABLE-KEY
NEXT_PUBLIC_SITE_URL=https://YOUR-SITE.netlify.app
```

Set `NEXT_PUBLIC_SITE_URL` to the actual assigned Netlify URL. If the name is not assigned yet, deploy once, copy the URL, add/update the variable, then trigger a redeploy. `NEXT_PUBLIC_*` values are baked into the client bundle at build time.

6. Deploy.
7. Copy the real site URL from Netlify.
8. Update the Supabase Auth Site URL and redirect URLs to that exact origin.
9. Redeploy after changing environment variables or the site URL.

### Option B — Netlify CLI

```bash
netlify login
cd /home/anubh/lockin
netlify init
```

`netlify init` can create/link a site and connect the Git repository. If it cannot create the site from this local repo, create the site in the Netlify UI first, then:

```bash
netlify link
```

Set environment variables:

```bash
netlify env:set NEXT_PUBLIC_SUPABASE_URL "https://YOUR-PROJECT.supabase.co"
netlify env:set NEXT_PUBLIC_SUPABASE_ANON_KEY "YOUR-ANON-OR-PUBLISHABLE-KEY"
netlify env:set NEXT_PUBLIC_SITE_URL "https://YOUR-SITE.netlify.app"
```

Deploy and verify:

```bash
netlify deploy --build --prod
netlify status
netlify open:site
```

Do not claim the deployment is live until `netlify status` shows the linked site and the returned URL responds with the app (not a Netlify error page).

### Option C — manual deploy without Git

This is acceptable only for a private test:

```bash
cd /home/anubh/lockin
netlify login
netlify init
netlify deploy --build --prod
```

A static drag-and-drop of `.next` is **not** sufficient: LOCKIN has SSR, server actions and route handlers. Netlify must build the project or run the deployed Git build. Use Git-connected deploys for the durable production path.

---

## 6. Post-deploy verification

Replace `YOUR-SITE` with the actual Netlify URL.

### HTTP checks

```bash
curl -I https://YOUR-SITE.netlify.app/setup
curl -I https://YOUR-SITE.netlify.app/login
curl -I https://YOUR-SITE.netlify.app/dashboard
curl -I https://YOUR-SITE.netlify.app/api/export
```

Expected:

- `/setup` → `200`
- `/login` → `200`
- `/dashboard` without a session → redirect to `/login` (not `/setup`, because Supabase is configured)
- `/api/export` without a session → `401`

If `/dashboard` still redirects to `/setup`, the Netlify environment variables are missing or were not present during the build. Fix the variables and redeploy.

### Browser checks

1. Sign up with a real test address.
2. Confirm the email and sign in.
3. Complete the smoke checklist in [README.md](./README.md) (sign up, refresh persistence, export, delete a test account).
4. Open DevTools → Network and confirm there is no request carrying a service-role key.
5. Create a second account and confirm it sees zero records from the first.
6. Download JSON/CSV and print a recap.
7. Check Netlify function logs and Supabase logs for unexpected errors.

### Security checks

- Try `/api/export` while signed out → `401`.
- Try `/api/recap/2026-10/csv` while signed out → `401`.
- Try to update another account's task ID through the UI/console → zero rows affected or RLS denial.
- Confirm `Strict-Transport-Security` and the Next security headers are present.
- Confirm no `.env.local` or service-role key is present in the deployed client bundle.

---

## 7. Redeploy and rollback

### Automatic redeploy

Push to the connected branch:

```bash
git add .
git commit -m "Describe the change"
git push
```

Netlify builds the new commit. Environment changes also require a redeploy.

### Manual production deploy

```bash
cd /home/anubh/lockin
npm ci
npm run typecheck
npm test
npm run test:db
npm run build
netlify deploy --build --prod
```

### Rollback

1. Netlify → **Deploys**.
2. Pick the previous known-good production deploy.
3. **Publish deploy**.

This rolls back the app code/runtime, not the database. Never edit the already-applied migration in place; add a new migration for schema changes.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/setup` on production | Supabase URL/key absent at build time | Set Netlify env vars and redeploy |
| Login returns to `/login` / loop | Supabase Site URL or redirect allow-list mismatch | Set exact origin + `/auth/callback` URLs |
| Confirmation email never arrives | Supabase default email limits/spam | Check Auth logs, configure SMTP |
| `relation "public.profiles" does not exist` | Migration not applied | Run the migration in the correct project |
| `permission denied for table` | Grants/RLS not applied or wrong role | Re-run migration; verify RLS and grants |
| Profile missing after signup | Trigger absent or failed | Check `on_auth_user_created`; inspect Auth logs |
| Build fails on Node | Old Node runtime | Use Node 22 in Netlify |
| `NEXT_PUBLIC_*` change has no effect | Values are inlined at build time | Trigger a fresh deploy |
| Free Supabase project unavailable | Paused after 7 days inactivity | Restore/unpause the project |
| AI never runs | Consent/module/env/key missing | Enable all four; check server logs |
| Account deletion fails | RPC missing or auth expired | Re-run migration; reauthenticate; inspect Supabase logs |
| Netlify site uses old CSS/JS | CDN cache/old deploy | Confirm deploy ID and hard-refresh |

---

## 9. What not to do

- Do not put `SUPABASE_SERVICE_ROLE_KEY` in Netlify or any `NEXT_PUBLIC_*` variable.
- Do not commit `.env.local`.
- Do not delete or rewrite an applied migration in a live database.
- Do not enable AI without a provider spending limit and the privacy copy reviewed.
- Do not claim a public URL before it has been opened, authenticated against and tested.
- Do not put production health/medical claims in the copy; this is a personal tracking tool.

---

## 10. Delivery record to fill in after deployment

```text
Public URL:                 ______________________________
Netlify deploy ID:          ______________________________
Supabase project ref:       ______________________________
Migration applied at:       ______________________________
Production build commit:    ______________________________
Manual cloud checklist:     PASS / FAIL
Verified by:                ______________________________
Date verified:              ______________________________
```
