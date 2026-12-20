# HousingOps — Staging Deployment Runbook (Batch 13)

This is the execution runbook. `docs/DEPLOYMENT_READINESS.md` (Batch 8) is the
audit that established *why* these choices are correct — read that first if
you want the reasoning. This document is the checklist a human follows to
actually put HousingOps behind a real staging URL, using what Batch 8 already
made safe and what Batch 13 added on top of it.

No product feature, AI phase, 3D work, Camps & Conferences implementation,
multi-university onboarding, or verified-inventory change is in scope here —
see `docs/ENGINEERING_GUIDELINES.md`. This batch only touches deployment plumbing.

---

## 1. What changed in Batch 13 vs. Batch 8

Batch 8 audited and recommended; it deliberately did not commit to a specific
platform's config file because no platform had been chosen yet. Batch 13
finalizes that choice and adds the small amount of supporting infrastructure a
real deploy needs:

- **`app/api/health/route.ts`** (new) — unauthenticated `GET /api/health`
  route that runs one trivial query (`select 1`) against the configured
  database and returns `{ status: "ok", database: "ok" }` (200) or
  `{ status: "error", database: "unreachable" }` (503). Returns no
  application data, so it's safe to leave public. Wired as Render's
  `healthCheckPath` in `render.yaml` so the platform itself gates traffic on
  a real DB-connectivity check, not just "the process is running."
- **`UPLOADS_DIR` environment variable** (new, optional) — `lib/actions/attachments.ts`
  and `app/api/attachments/[attachmentId]/route.ts` both now read
  `process.env.UPLOADS_DIR`, defaulting to the existing `./storage/uploads`
  relative path exactly as before. This closes a real gap Batch 8's own
  Section 1.2 flagged: without it, a persistent disk would have to be
  mounted at the *entire project root* to cover both the SQLite file and the
  uploads directory, which is unusual and risks the platform's mounted
  volume shadowing the deployed code directory. With `UPLOADS_DIR` (and the
  already-existing `DATABASE_URL`), the disk can be mounted at a normal
  dedicated path (e.g. `/var/data`) instead, which is the standard pattern
  on every persistent-disk host. No behavior changes for local dev or CI —
  both leave this unset and get the same relative path as before.
- **`render.yaml`** (new) — a Render Blueprint that encodes the build
  command, start command, health check path, the disk mount, and env var
  *slots* (not values — secrets are `sync: false`, entered by a human in the
  dashboard, never committed). This turns "New Web Service, set five fields
  by hand" into "New Blueprint, paste two secrets."
- This document, replacing the "here's the recipe, a human runs it" framing
  of `DEPLOYMENT_READINESS.md` Section 2 with the exact current
  clicks/commands for Render specifically.

Nothing about the database engine, storage engine, or any product page
changed. `db/index.ts` still opens `better-sqlite3` against `DATABASE_URL`;
`lib/actions/attachments.ts` still writes to local disk. Batch 9+'s
hosted-DB/object-storage migration (an internal historical document (not included in this public release))
remains untouched and unnecessary for staging.

---

## 2. Platform recommendation (confirmed)

**Render**, using the included `render.yaml` Blueprint. Fly.io and Railway
remain equally valid persistent-disk alternatives (Section 6) if you already
have an account with one of those instead — the build/start commands and env
vars are identical; only the platform-specific disk/blueprint mechanics
differ.

**Not Vercel** — unchanged from `docs/DEPLOYMENT_READINESS.md` Section 2:
Vercel Functions are stateless and read-only at runtime, which breaks the
SQLite file, local-disk uploads, and the on-disk ISR cache this app's
`revalidatePath` pattern relies on. Vercel becomes viable again only after
the hosted-DB/object-storage migration in an internal historical document (not included in this public release).

---

## 3. Why this was not actually deployed in this batch

Creating the Render web service requires a human with:

- A Render account (sign-up, possibly a payment method on file even for a
  free/starter tier, depending on current Render policy).
- The ability to connect a GitHub account/repo through Render's OAuth flow.
- The two secret values (`AUTH_SECRET`, and `ANTHROPIC_API_KEY` if desired)
  entered directly into Render's dashboard, never through this session.

None of that can be done safely or completely by an autonomous batch —
account creation and payment/billing setup are exactly the kind of
hard-to-reverse, real-world, human-owned actions called out in this
project's operating rules. Section 4 below is the exact, complete sequence
of clicks and commands for a human to execute this in a few minutes.

---

## 4. Exact deploy steps (human-executed)

### 4.1 One-time account setup

1. Go to Render's dashboard and sign in (create an account if you don't have
   one).
2. Connect your GitHub account if this is your first Render service, and
   grant it access to this repository (or all repositories, your choice).

### 4.2 Import the blueprint

3. In the Render dashboard, click **New** → **Blueprint**.
4. Select this repository. Render will detect `render.yaml` at the repo root
   automatically.
5. Confirm the branch is **`feature/staging-deployment`** (or `main`, once
   this branch is merged — update `render.yaml`'s `branch:` field if so).
6. Render will show a preview of one service (`housingops-staging`) with its
   build command, start command, health check path, and a 1 GB disk already
   filled in from `render.yaml`. Click **Apply**.

### 4.3 Fill in the two secret values

7. Render will prompt for the env vars marked `sync: false` in `render.yaml`
   before the first deploy can run:
   - **`AUTH_SECRET`** — generate one locally first:
     ```bash
     openssl rand -hex 32
     ```
     Paste the output into Render's field. Required — the app throws a clear
     error on first request if this is missing (`lib/auth/secret.ts`).
   - **`ANTHROPIC_API_KEY`** — optional. Leave blank to run the local
     deterministic AI provider (no external calls, no cost). Paste a real
     Anthropic API key here only if you deliberately want to verify the real
     AI path on staging.
8. Click **Deploy**. Render will run `npm ci && npm run build`, provision the
   1 GB disk mounted at `/var/data`, then run `npm run start:deploy` (which
   runs `db:migrate` before `next start`).

### 4.4 Seed the database (self-seeding as of Batch 15 — manual step is now a fallback)

**As of Batch 15, this step is automatic.** `start:deploy` runs
`npm run db:migrate && npm run db:seed:if-empty && next start` — the
`db:seed:if-empty` step (`db/seed/ensure.ts`) checks whether the `users`
table is empty and, if so, runs the full seed before `next start` binds to
the port. A fresh disk (first deploy) or an emptied disk (after a manual
`staging:reset`) seeds itself on the very next boot with zero manual steps.
Because it's conditional on emptiness, it never touches a disk that already
has data — an ordinary restart or redeploy against an already-seeded disk is
a no-op here.

You only need the manual command below if you want to seed *immediately*
without waiting for the next restart/deploy, or as a fallback if the
automatic path somehow didn't run (check the service's boot logs for
`db:seed:if-empty` output first — see Section 11).

9. In the Render dashboard, open the service's **Shell** tab (or use
   `render ssh` from Render's CLI if installed locally).
10. Run:
    ```bash
    npm run staging:seed
    ```
    (an alias for `npm run db:seed` — the same unconditional, idempotent seed
    script used in local dev and CI: it deletes and re-inserts every seeded
    table in one pass, so it's always safe to re-run.)
11. Confirm the command prints the same output you see locally (inventory,
    users, operations, checkout counts, and the shared dev login password).
    This is mock/seed data only, no resident PII, per `docs/ENGINEERING_GUIDELINES.md`.

You do not need to repeat this on subsequent deploys — the disk is
persistent, so `db/local.db` (well, `/var/data/local.db` per `render.yaml`'s
`DATABASE_URL`) survives redeploys. Re-running `npm run staging:seed` later
is still safe (idempotent) if you deliberately want to reset demo data back
to its seeded baseline. `npm run staging:reset` (alias for `npm run
db:reset`) is also safe to run on staging as of Batch 15 — it now resolves
the file to delete from `DATABASE_URL`, so on Render it correctly deletes
`/var/data/local.db` (and its `-shm`/`-wal` sidecars), not a local repo-path
file — but it is still destructive (wipes and rebuilds every seeded table
from scratch), so only run it when you deliberately want a clean slate.

### 4.5 Confirm the deploy

12. Visit the Render-assigned URL (`https://housingops-staging.onrender.com`
    or similar, shown in the dashboard).
13. Follow the smoke test in Section 5 below.

---

## 5. Smoke test (run after every deploy, staging or otherwise)

All of these can be done from a browser plus a terminal with `curl`. Replace
`$STAGING_URL` with the real deployed URL.

```bash
# 1. Health check — confirms the process is up, the database is reachable,
#    and (as of Batch 15) whether the demo accounts exist yet.
curl -i "$STAGING_URL/api/health"
# Expect: HTTP/2 200, body {"status":"ok","database":"ok","seeded":true}
# If "seeded":false, either wait for the next restart (db:seed:if-empty
# self-heals) or run `npm run staging:seed` in the Render Shell — see
# Section 4.4 and Section 11.
```

14. **Login as each seeded role** — see the full checklist in Section 11.2
    below. All seeded accounts share the dev password printed by
    `db:seed`/`staging:seed` (`housingops-dev`).
15. **One inspection → issue → task chain**: open `/inspections/new`, submit
    an inspection with at least one failing item, confirm it produces an
    issue, open that issue, create a task from it, confirm the task appears
    on `/tasks` and the chain shows up in `/administration/audit-log`.
16. **Evidence upload/download round trip**: on an issue or inspection item,
    upload a small JPEG or PDF, then reload the page and open it back via its
    "view attachment" link. Confirms `UPLOADS_DIR` (or the default path) is
    writable and the mounted disk actually persisted the file.
17. **Unauthenticated attachment rejection**: open an attachment URL
    (`/api/attachments/<id>`) in a private/incognito window with no session —
    confirm it returns 401, not the file.
18. **All four report kinds**: from `/daily-summary` or the relevant detail
    page, generate each PDF/CSV report kind and confirm each opens/downloads
    without a server error.
19. **Confirm dev role-switcher is disabled**: the local-only one-click role
    switcher on the login page (`lib/auth/actions.ts`) must NOT appear on the
    staging URL — it's gated on `NODE_ENV === "production"`, which Render
    sets automatically via `next build`/`next start`.
20. Do not invite anyone else to the staging URL yet — per `docs/ENGINEERING_GUIDELINES.md` and
    `docs/DEPLOYMENT_READINESS.md`, this pass is for confirming the deploy
    itself, not a pilot.

If every item above passes, the deploy is confirmed working end-to-end.

---

## 6. Environment variables reference

| Variable | Required on staging? | Default | Notes |
|---|---|---|---|
| `AUTH_SECRET` | **Yes** | none (throws if unset and filesystem is read-only) | `openssl rand -hex 32`. Signs session JWTs — see `lib/auth/secret.ts`. |
| `DATABASE_URL` | Recommended (set by `render.yaml` to `/var/data/local.db`) | `./db/local.db` | SQLite file path. Must be on the persistent disk. |
| `UPLOADS_DIR` | Recommended (set by `render.yaml` to `/var/data/uploads`) | `./storage/uploads` | Evidence upload storage path. Must be on the persistent disk. New in Batch 13 — see Section 1. |
| `ANTHROPIC_API_KEY` | No | unset (local deterministic AI provider) | Only set if deliberately verifying the real Anthropic API path. |
| `NODE_ENV` | Set automatically | — | `next build`/`next start` set this; also set explicitly in `render.yaml` for clarity. |

---

## 7. Fly.io / Railway (alternative platforms)

Both are equally valid persistent-disk hosts if you already use one of them
instead of Render. The build/start commands and env vars above are
unchanged; only the platform mechanics differ:

- **Fly.io**: `fly launch` (no Dockerfile needed — Fly detects Next.js via
  its Node buildpack, or add a minimal Dockerfile if you prefer explicit
  control), then `fly volumes create housingops_data --size 1` and mount it
  at `/var/data` in `fly.toml`, matching the same `DATABASE_URL`/`UPLOADS_DIR`
  values above. Set secrets with `fly secrets set AUTH_SECRET=...`.
- **Railway**: New Project → Deploy from GitHub repo → add a Volume mounted
  at `/var/data` → set the same env vars in the service's Variables tab →
  set the start command to `npm run start:deploy` in Settings.

This repo intentionally does not include a `fly.toml` or Railway config,
since Render is the chosen platform (`render.yaml` is the only committed
platform config) — add one of these only if you actually switch platforms.

---

## 8. Rollback

- **Bad deploy, database/disk unaffected**: in Render, use **Rollback** to the
  previous successful deploy from the service's **Events** tab — the disk
  (and its data) is untouched, since rollback only changes which build is
  running.
- **Bad migration**: `db/migrations/` is append-only Drizzle migrations,
  applied in order by `drizzle-kit migrate`. There is no automatic
  down-migration tooling wired up (`db:generate` only creates forward
  migrations) — if a migration needs reverting, write and apply a new
  forward migration that undoes it, the same pattern any Drizzle project
  uses. Do not manually edit `/var/data/local.db` outside of the app's own
  migration/seed tooling.
- **Corrupted or unwanted staging data**: `npm run staging:reset` (alias for
  `npm run db:reset`, via the service's Shell tab) deletes the SQLite file at
  `DATABASE_URL` and its WAL/SHM sidecars, then re-migrates and re-seeds from
  scratch in the same command. This is destructive — only use it on staging,
  never anything resembling production data. It already re-seeds as part of
  the same command, so demo login works again immediately; you do not need
  to wait for a restart or run `staging:seed` separately afterward.

---

## 9. Known limitations carried forward (unchanged from Batch 8)

- Single-instance only — SQLite on a local disk does not support multiple
  concurrent app instances/horizontal scaling. Fine for a pilot-scale
  staging deployment; revisit before any multi-instance production need.
- No real object storage — evidence uploads are local disk, durable only as
  long as the mounted volume is (Render disks are durable and back up
  independently of deploys, but this is not S3-grade redundancy).
- `ANTHROPIC_API_KEY`'s real-API path remains manually unverified in this
  batch — same caveat as an internal historical document (not included in this public release).
- The hosted-DB/object-storage migration in an internal historical document (not included in this public release)
  remains the correct next step before a real multi-tenant or
  higher-concurrency production deployment — not needed for this staging
  goal.

---

## 10. Render build failure — persistent disks are runtime-only (lesson learned)

The first real Render deploy after this runbook was written failed during
`npm run build` with `Failed to collect page data for
/administration/audit-log`, even though the identical build passed locally
and in CI.

**Root cause**: Render's (and every persistent-disk host's) mounted volume is
only attached to the running *instance* — it does not exist during the build
step. `db/index.ts` used to open the `better-sqlite3` file at module import
time (`new Database(process.env.DATABASE_URL)` at the top of the file). Next's
build process imports every route module to collect page data and, for pages
not already forced dynamic, to attempt static generation — both of which
happened during the Render build, before `/var/data` was mounted, so opening
`/var/data/local.db` threw and failed the whole build. Locally this never
surfaced because `db/local.db` already exists on disk from `db:seed`/`db:migrate`,
so the same eager `new Database(...)` call always succeeded.

**Fix applied**:

1. `db/index.ts` now opens the SQLite connection lazily, behind a `Proxy`, on
   first actual query — not at import time. Importing `@/db` (directly or
   transitively through `lib/queries/*`, `lib/auth/dal.ts`, `lib/reports/*`,
   etc.) is now side-effect-free, so Next can safely import any route module
   during the build's page-data-collection step without touching the
   filesystem.
2. Every page and API route that reads DB-backed data — dashboard, checkout,
   inspections, issues, tasks, units, vendors, administration (including
   `/administration/audit-log`), `/assistant`, `/daily-summary`, `/feedback`,
   `/login`, and the `/api/health`, `/api/me`, `/api/attachments/[id]`,
   `/api/reports/[kind]` routes — now sets `export const dynamic =
   "force-dynamic"` so Next never attempts to prerender it at build time,
   matching how it actually behaves (fresh DB read per request).
3. The dynamic detail routes (`/checkout/[checkoutId]`, `/inspections/[inspectionId]`,
   `/issues/[issueId]`, `/tasks/[taskId]`, `/units/[buildingId]`,
   `/units/[buildingId]/[unitId]`) had a `generateStaticParams` that called
   these same DB-backed query functions to enumerate build-time params —
   removed entirely, since `generateStaticParams` always runs at build time
   regardless of a route's `dynamic` setting. These routes are always
   server-rendered per request now.
4. `/pilot` (and other pages backed only by `data/*.ts` structural/verified
   inventory, not SQLite) is intentionally left static — it does not import
   `@/db` and does not need to be dynamic.

**Takeaway for any future DB-backed page or route on this stack**: never do
filesystem/DB work at module scope, and always mark a page or route handler
`force-dynamic` (or otherwise ensure a dynamic API like `cookies()` is on the
render path) the moment it reads from `@/db`. A build passing locally is not
evidence it will pass on a host where the persistent disk isn't present until
the process actually starts.

---

## 11. Seeded demo login on Render (Batch 15 fix)

The product walkthrough audit (an internal historical document (not included in this public release))
found that live Render infrastructure was healthy — `/api/health` returned
200, TLS worked, the dev role switcher was correctly disabled in production —
but no seeded demo account could sign in. This section documents the root
cause, the fix, and how to verify it.

### 11.1 Root cause

`start:deploy` was `npm run db:migrate && next start` — it ran schema
migrations but never ran the seed script. A fresh Render disk (or a disk
whose `local.db` was deleted/recreated) ends up with a fully migrated schema
and an empty `users` table. `lib/auth/actions.ts`'s `loginWithCredentials`
correctly looked up the submitted email, found no row, and returned "Invalid
email or password" for every account — the login code itself was never
broken; the demo users simply never existed on that disk. The existing
runbook (Section 4.4, pre-Batch-15) already documented a manual one-time
`npm run db:seed` step via Render Shell, but that only fixes the problem if
a human remembers to run it after every fresh disk/first deploy — nothing
enforced it, which is exactly how the audit caught it unseeded.

Everything else investigated was already correct and needed no fix:
`DATABASE_URL` is read correctly at runtime (`db/index.ts`, lazily, per
Section 10 above); `AUTH_SECRET` and session cookies are configured
correctly for Render's HTTPS (`lib/auth/session.ts` sets `secure: true` in
production, `sameSite: "lax"`, and `lib/auth/secret.ts` reads
`process.env.AUTH_SECRET` first before any local-file fallback).

### 11.2 Fix

- **`db/seed/run.ts`** (new) — the actual seeding logic (`seedAll()`),
  extracted from `db/seed/index.ts` so it can be imported without triggering
  a seed as a side effect of the import itself.
- **`db/seed/index.ts`** (changed) — now just calls `seedAll()` unconditionally;
  this is the existing `npm run db:seed` / `npm run staging:seed` behavior,
  unchanged from a user's perspective.
- **`db/seed/ensure.ts`** (new) — checks whether the `users` table has any
  rows; if empty, runs the full `seedAll()`; if not, logs and skips. This is
  the self-healing entry point.
- **`package.json`** (changed):
  - `start:deploy` is now `npm run db:migrate && npm run db:seed:if-empty && next start`
    — every boot self-heals an empty disk, and is a no-op on an
    already-seeded one.
  - `db:seed:if-empty` (new) — `tsx db/seed/ensure.ts`, used internally by
    `start:deploy` and available to run by hand.
  - `staging:seed` (new) — alias for `db:seed`, the documented Render-Shell
    command name for an explicit, unconditional, idempotent reseed.
  - `staging:reset` (new) — alias for `db:reset`, the documented Render-Shell
    command name for an explicit destructive wipe + reseed.
  - `db:reset` (fixed) — previously hardcoded `rm -f db/local.db
    db/local.db-shm db/local.db-wal`, which is the *local dev* path only.
    On Render (`DATABASE_URL=/var/data/local.db`) that `rm` silently deleted
    nothing (wrong path) while `db:migrate`/`db:seed` still ran correctly
    against the real disk — harmless by accident, but misleading, and not a
    real reset if ever relied on. Now resolves the path from `$DATABASE_URL`
    (falling back to `db/local.db` locally), so it does what its name says
    on both local dev and Render.
- **`app/api/health/route.ts`** (changed) — adds a `seeded: boolean` field
  (true if the `users` table has at least one row). No emails, names,
  password hashes, or row counts are exposed — just a boolean — so this
  stays safe on a public, unauthenticated staging URL. Lets the smoke test
  and this runbook confirm seed state with one `curl`, without logging in.
- **`e2e/smoke.spec.ts`** (changed) — updated the existing health-check
  assertion to expect the new `seeded` field.

No product code, inventory data, or verified-inventory record changed.

### 11.3 Confirmed demo accounts

These five accounts are seeded by `db/seed/users.ts` (one per `RoleKey`,
built directly from `roleKeys` — there is no separate alias table or
per-account config to drift out of sync):

| Email | Password |
|---|---|
| `admin@housingops.dev` | `housingops-dev` |
| `supervisor@housingops.dev` | `housingops-dev` |
| `ra@housingops.dev` | `housingops-dev` |
| `operations@housingops.dev` | `housingops-dev` |
| `vendor-coordinator@housingops.dev` | `housingops-dev` |

**`ops@housingops.dev` and `vendor@housingops.dev` do not exist and were not
added.** The current auth model is one seeded user per `RoleKey`, keyed
1:1 off the role's key (`users.email` has a `unique` constraint, and
`db/seed/users.ts` derives each email directly from `roleKeys`). There is no
alias mechanism — adding a second login for the same role would mean either
a second full user row (a second identity per role, which the rest of the
app doesn't otherwise support or need) or a schema change to support
multiple emails per user, neither of which is warranted for two shorter
email spellings. Nothing in the codebase (components, seed data, or e2e
tests) references either alias — grepped and confirmed empty. If short
aliases are ever wanted, treat it as a deliberate product decision (e.g. an
`email_aliases` table or a redirect at the login form), not a seed-script
tweak.

### 11.4 Exact Render Shell command (immediate fix, if needed)

The code fix above makes this unnecessary for any deploy going forward
(first boot self-seeds), but if you need seeded demo login *right now* on an
already-running instance without waiting for a restart:

1. Render dashboard → `housingops-staging` service → **Shell** tab.
2. Run:
   ```bash
   npm run staging:seed
   ```
3. Confirm the output matches local (`Users seeded: { roleCount: 5, userCount: 5 }`
   plus the printed dev password).

### 11.5 Staging login verification checklist

Run this after every deploy, in addition to Section 5's general smoke test:

1. `curl -s "$STAGING_URL/api/health"` → `"seeded":true`. If `false`, wait
   ~30s for the boot-time `db:seed:if-empty` step to finish and retry, or run
   the manual command in Section 11.4.
2. Sign in at `$STAGING_URL/login` with each of the five accounts in Section
   11.3 (password `housingops-dev` for all) and confirm each lands on a
   role-appropriate dashboard with no console errors.
3. Confirm the dev role switcher does **not** appear on the login page (it's
   gated on `NODE_ENV === "production"` — see Section 5, item 19).
4. Sign out and confirm `$STAGING_URL/` redirects back to `/login` rather
   than showing a dashboard.
5. Confirm `ops@housingops.dev` and `vendor@housingops.dev` correctly do
   *not* work (there's no account to sign in with) — this is expected per
   Section 11.3, not a bug.
