# LOCKIN

**A private, evidence-bound life tracker and consistency dashboard.**

LOCKIN is for the nightly two-minute review: log what actually happened, see honest progress, and carry one realistic plan into tomorrow. It is built as a production Next.js app with Supabase auth/Postgres, row-level security, deterministic monthly recaps, and an optional AI narration layer.

> **Deployment status — 23 October 2026**
>
> The source, database migration and production build are complete and verified locally. **No public deployment exists yet**, and no `*.netlify.app` URL is claimed. This environment has no Supabase project credentials, no Netlify login and no GitHub remote. See [Deployment status](#deployment-status) for the exact blocker and [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete handoff.

---

## Contents

- [What it does](#what-it-does)
- [Routes](#routes)
- [Stack](#stack)
- [Honest-data rules](#honest-data-rules)
- [Monthly recap](#monthly-recap)
- [Local development](#local-development)
- [Database setup](#database-setup)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Tests and verification](#tests-and-verification)
- [Security and privacy](#security-and-privacy)
- [Free-plan limits](#free-plan-limits)
- [Known limitations](#known-limitations)
- [Redeploying](#redeploying)
- [Deployment status](#deployment-status)

---

## What it does

- **Nightly check-in**: a quick form for the values and reflection that matter, plus a full form for detail. Partial drafts are saved; completed check-ins cannot be silently downgraded.
- **Nutrition and water**: daily totals, optional meal-level detail, transactional water add/set/undo.
- **Tasks**: daily plans, completion toggles, reordering, reusable templates, copying forward, due dates and reminder metadata.
- **Study and focus**: manual sessions and a server-timestamped focus timer. Missing study days remain gaps, not zero-minute days.
- **Habits**: scheduled routines, weekly completion view, archiving, and no-record slots excluded from consistency rates.
- **Career**: long-horizon goals and milestone tracking.
- **Calendar and history**: browse any past date, inspect evidence and edit historical records.
- **Analytics**: 28-day/90-day/1-year ranges with explicit denominators, recorded-day averages and honest comparisons.
- **Monthly recap**: saved, regenerable, versioned, exportable to CSV, printable and saveable as PDF.
- **Settings**: timezone, week start, date format, modules, target versions, privacy, export and account deletion.

The nightly loop is deliberately small: open the dashboard, use **Complete daily check-in**, enter today’s numbers and one reflection, then save. That is the two-minute path; anything else is optional detail.

## Routes

| Route | Purpose |
|---|---|
| `/` | Redirects to the dashboard when signed in, otherwise to setup/login |
| `/signup`, `/login`, `/forgot-password`, `/reset-password` | Supabase auth flows |
| `/setup` | Setup guide, shown when Supabase is not configured |
| `/dashboard` | Today, streak, weekly consistency and quick actions |
| `/check-in` | Quick and full nightly check-in |
| `/nutrition` | Daily totals and optional meal logging |
| `/water` | Water total, quick add, set and undo |
| `/tasks` | Daily tasks, templates, copy and reorder |
| `/study` | Study sessions and focus timer |
| `/habits` | Habit board and weekly consistency |
| `/career` | Career goals and milestones |
| `/calendar` | Month calendar and historical day inspection |
| `/analytics` | Evidence-based charts and tables |
| `/recap` | Saved monthly reviews, revisions, export and print |
| `/settings` | Profile, modules, targets, privacy and account controls |
| `/api/export?format=json\|csv` | Full JSON export or daily-summary CSV |
| `/api/recap/[month]/csv` | Saved recap CSV export |

## Stack

- **Next.js 16.4.2** App Router, TypeScript, React 19
- **Tailwind CSS 3.4** with a hand-built, Radix-backed component layer
- **Supabase** Postgres, Auth, SSR cookie sessions, Row Level Security
- **Recharts** for analytics
- **Lucide** icons
- **Netlify** target with `@netlify/plugin-nextjs`
- **Vitest 5** unit tests and **PGlite** database tests

There is no service worker and no offline database. The app is online-first by design.

## Honest-data rules

These are enforced in the shared metrics layer and covered by tests:

- Missing values are `null`, never zero.
- Blank form fields normalize to `null`, never `0`.
- Calories, carbs and fat use a **±10%** target window. Protein, fiber, water and study use **at or above**.
- A task day only counts toward the task target when every planned task is complete.
- Habit rates use scheduled slots and exclude days with no daily record. A day with a record but no completion is a miss; a future day is not.
- A habit is not scheduled before its creation date or after its archive date.
- Check-in coverage uses elapsed days, not all calendar days.
- Nutrition and water averages divide by **recorded days**, not the full month.
- No completed check-in means missing evidence, not a `0%` daily score.
- Unrecorded study days stay gaps in charts; a total with no sessions displays `—`.
- Past target versions are resolved by effective date.

## Monthly recap

- Generated statistics always come from saved records. The default narrative is deterministic.
- A first generation is saved in `monthly_recaps`.
- Regeneration archives the previous stats, narrative, reflection answers and generation time in `monthly_recap_revisions` before writing the new version.
- The previous month is auto-generated once when it contains real records (including reflection-only days). Automatic generation is always deterministic.
- CSV export is available at `/api/recap/[month]/csv`; print/PDF uses the browser print dialog with a print-specific layout.
- AI narration is off by default. It requires **all** of:
  1. AI consent in Settings
  2. the AI module in Settings
  3. `ENABLE_AI_INSIGHTS=true`
  4. a server-side `OPENAI_API_KEY`
- AI receives recap statistics and the user's recap reflection text, not email, password, session token or account ID. Responses are shape-validated; short plans are filled from the deterministic plan; failures fall back silently.

## Local development

### Prerequisites

- Node.js **22.12+** (see `package.json` engines)
- npm 10+
- A Supabase project (or an existing one you control)

### Install and run

```bash
npm ci
cp .env.example .env.local
# fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

Open <http://localhost:3000>. Without Supabase variables the app redirects to `/setup`; it does not create demo data.

### Useful commands

```bash
npm run dev        # local development server
npm run typecheck  # generates Next route types, then tsc --noEmit
npm test           # unit tests
npm run test:db    # schema/RLS/RPC tests against PGlite
npm run build      # production build
npm run start      # run the production build
```

## Database setup

The full schema is in [`supabase/migrations/20261023000000_init.sql`](./supabase/migrations/20261023000000_init.sql). It contains tables, ownership foreign keys, indexes, updated-at triggers, RLS policies, transactional RPCs and account deletion.

### Option A — Supabase SQL editor (recommended for this handoff)

1. Create a Supabase project.
2. Open **SQL Editor → New query**.
3. Paste the entire migration file and run it.
4. Open **Table Editor** and confirm 18 public tables exist.
5. Under **Authentication → Providers**, keep Email enabled. Configure email confirmation according to your preference.
6. Under **Authentication → URL Configuration** set:
   - **Site URL**: your production origin, e.g. `https://your-site.netlify.app`
   - **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://your-site.netlify.app/auth/callback`
     - `https://your-site.netlify.app/auth/confirm`
   - For deploy previews, add the preview URL pattern you use or a dedicated staging redirect.
7. Copy the project URL and the **anon/publishable** key into the environment variables. Never use a service-role key here.

### Option B — Supabase CLI

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

If `supabase init` is required for your CLI version, run it outside this repository or add only the generated config file you intend to commit. This repo intentionally does not guess a project ref.

### What the migration guarantees

- Every user-owned table has `user_id` and an owner-scoped RLS policy.
- Anonymous users cannot read or write app tables.
- Profile creation is triggered by new `auth.users` rows.
- Habit completions and milestones use composite ownership foreign keys, so one account cannot attach records to another account's habit/goal ID.
- `save_checkin`, water add/set/undo and task reordering are transactional RPCs.
- Account deletion uses a security-definer RPC scoped to `auth.uid()`; it does not require a service-role key.

## Environment variables

| Variable | Required | Scope | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Build + runtime | Must start with `https://` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Build + runtime | Anon or publishable key; safe for the browser with RLS |
| `NEXT_PUBLIC_SITE_URL` | No | Build + runtime | Public origin for auth emails. Netlify's `URL` is used when omitted |
| `ENABLE_AI_INSIGHTS` | No | Server runtime | Must be exactly `true` to allow AI |
| `OPENAI_API_KEY` | No | Server only | Never expose to the client |
| `OPENAI_BASE_URL` | No | Server only | Defaults to `https://api.openai.com/v1` |
| `OPENAI_MODEL` | No | Server only | Defaults to `gpt-4o-mini` |

`NEXT_PUBLIC_*` values are inlined at build time. After changing them in Netlify, redeploy.

## Deployment

The repository includes `netlify.toml` and `@netlify/plugin-nextjs`:

```toml
[build]
  command = "npm run build"
  publish = ".next"
```

For the exact step-by-step path, including GitHub, Supabase auth URLs, Netlify CLI commands and post-deploy checks, see **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

Short version:

```bash
npm run build
netlify login
netlify init
netlify env:set NEXT_PUBLIC_SUPABASE_URL "https://YOUR-PROJECT.supabase.co"
netlify env:set NEXT_PUBLIC_SUPABASE_ANON_KEY "YOUR-ANON-KEY"
netlify env:set NEXT_PUBLIC_SITE_URL "https://YOUR-SITE.netlify.app"
netlify deploy --build --prod
```

Then update the Supabase **Site URL** and redirect URLs to the final Netlify origin. Do not claim a deployment until `netlify status` shows the linked site and the public URL returns the expected page.

## Tests and verification

Verified locally on **23 October 2026**:

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | **43 passed** in 5 files |
| Database tests | `npm run test:db` | **10 passed** in 1 file |
| Typecheck | `npm run typecheck` | Passed |
| Production build | `npm run build` | Passed, Next.js 16.4.2, all app routes present |
| Unconfigured smoke test | `npm run start` + curl | `/setup` 200; `/login` 200; `/` and `/dashboard` redirect to `/setup` |
| Runtime dependency audit | `npm audit --omit=dev` | **0 vulnerabilities** |

The unit suite covers date-key math, target evaluation, streak/evidence logic, habit denominators, recap statistics/narrative/CSV, input validation and AI fallback/consent behavior.

The database suite runs the real migration in PGlite with Supabase-compatible `auth.users`/`auth.uid()` stubs. It covers RLS isolation, ownership spoofing, profile creation, date-format constraints, transactional check-ins, completed-check-in preservation, water operations, task reordering, composite ownership keys, anonymous denial and cascading account deletion. **It is not a substitute for a live Supabase verification.**

`npm audit` on the full development tree reports advisories in the Tailwind 3 build toolchain; `npm audit --omit=dev` reports zero. No known runtime advisory is currently present.

### Manual cloud checklist (after credentials exist)

1. Sign up with email confirmation and verify the profile row appears.
2. Set a target version and timezone; confirm no example target is assumed.
3. Complete a quick check-in, refresh, and confirm nutrition/water/reflection values persisted.
4. Save a partial draft and confirm it remains partial.
5. Log water, undo it, and confirm events/total stay consistent.
6. Create tasks, reorder them, complete them and copy them to another day.
7. Test a past date edit from Calendar.
8. Generate a recap, regenerate it, confirm a revision is preserved, download CSV and test print/PDF.
9. Sign in as a second account and verify zero rows from the first account.
10. Export JSON, delete the test account and confirm auth/profile/data cascade.

## Security and privacy

- **Supabase auth only.** Passwords and email confirmation are managed by Supabase Auth; LOCKIN never stores passwords.
- **Anon key only in the app.** RLS is the authorization boundary. No service-role key exists in the codebase or environment instructions.
- **All owner tables use RLS** with `auth.uid() = user_id` (or `id` for profiles).
- **Server actions** re-check the authenticated user on every mutation.
- **No third-party analytics or session replay** are included.
- **AI is opt-in twice** (consent + module) and is also disabled unless the server operator enables it with a key. Automatic recaps never call AI.
- **Data export** includes all owned tables as JSON. The daily CSV is intentionally a summary, not a full fidelity backup.
- **Account deletion** removes the Supabase auth user and cascades owned records through the RPC.
- **HTTP security headers** (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are set in `next.config.ts`; HSTS is set in `netlify.toml`.
- **No medical claims.** Nutrition, water and study targets are personal preferences, not clinical advice.

## Free-plan limits

The app can run entirely on free tiers at personal scale. Limits below were checked on **23 October 2026**; provider pricing can change.

### Supabase Free

- 2 active projects
- 500 MB database per project
- 50,000 monthly active users
- 5 GB egress + 5 GB cached egress
- 1 GB file storage (LOCKIN does not use file storage)
- 500,000 Edge Function invocations (LOCKIN does not use Edge Functions)
- **Projects pause after one week of inactivity**
- No automatic backups on Free — use the app's JSON export and/or upgrade for backups

LOCKIN stores compact structured rows; 500 MB is ample for a personal tracker for a long time. The project-pause behavior is the main practical constraint.

### Netlify Free

Netlify's current credit-based Free plan includes **300 credits/month**, including unlimited deploy previews. Published usage rates include 15 credits per production deploy, 20 credits/GB bandwidth, 2 credits per 10,000 web requests and 10 credits/GB-hour compute. Server-rendered LOCKIN pages consume compute/requests; the 300-credit allowance is suitable for a personal site but is not a high-traffic allowance. Monitor the Netlify usage dashboard and redeploy deliberately.

### Optional AI

AI usage is billed by the provider, not by Supabase or Netlify. Keep `ENABLE_AI_INSIGHTS=false` unless you explicitly want it and have a spending limit configured at the provider.

## Known limitations

- **No live deployment or cloud verification in this environment.** That is the only delivery blocker; see below.
- **Habit schedule changes are not versioned.** The current schedule is used when recomputing older recaps/analytics. Completed records are never deleted, but changing a schedule can change historical denominators.
- **Reminders are preferences only.** There is no push, email or cron notification delivery.
- **No automated browser E2E suite.** Unit and database tests are real, but browser flows were smoke-tested manually rather than via Playwright.
- **AI narration has not been exercised against a live provider.** Consent gating, request shape, output validation, fallback and privacy payload are unit-tested with mocked responses.
- **Email delivery depends on Supabase's built-in email service** unless you configure custom SMTP. Default rates are limited.
- **The focus timer is server-timestamp backed but not a background service.** You must return to the app to pause/finish; there are no notifications if the browser is closed.
- **No offline mode/PWA service worker.** The manifest and icon exist, but data requires the network.
- **No CSV import, file attachments, sharing, multi-user households or native mobile app.**
- **No legal privacy policy or terms of service.** LOCKIN is a personal project; add those before opening it to the public as a commercial service.
- **Free Supabase projects pause after inactivity** and may take time to wake.
- **Build tooling advisories.** Tailwind 3's build chain has audit advisories; production dependencies audit clean. A Tailwind 4 migration is not included.

## Redeploying

Any push to the connected Git branch triggers a Netlify production build. For a manual deploy:

```bash
npm ci
npm run typecheck
npm test
npm run test:db
npm run build
netlify deploy --build --prod
```

To roll back, open **Netlify → Deploys**, select the last known-good production deploy and choose **Publish deploy**. Database migrations are not automatically rolled back; create a new forward migration rather than editing an applied one.

## Deployment status

**Not deployed. No live URL exists.**

Verified blockers on the build machine:

```text
Supabase credentials: not available
Netlify CLI:           "Not logged in. Please log in to see project status."
GitHub CLI / remote:   not authenticated / no remote configured
```

To finish the public delivery, someone with account access must:

1. Create the Supabase project and apply `supabase/migrations/20261023000000_init.sql`.
2. Add the Supabase URL + anon key and the final site URL to Netlify.
3. Create/link the GitHub repository.
4. Deploy with Netlify, then set the final Supabase Auth URLs.
5. Run the manual cloud checklist above and record the real HTTPS URL.

The complete command-level instructions are in [DEPLOYMENT.md](./DEPLOYMENT.md).

---

LOCKIN is a personal tracking tool, not a medical, financial or legal advisor.
