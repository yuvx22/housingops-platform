# Route Authentication Fix — Batch 17

## The gap

An independent security review of the live staging deployment found that
**no route-level authentication existed anywhere in this application.**
There was no `middleware.ts` or `proxy.ts` file. `app/layout.tsx` and
`components/AppShell.tsx` performed no session check. As a direct result,
the dashboard (`/`), the checkout queue and every checkout record, the unit
inventory (list and detail), issues (list and detail), tasks (list and
detail), vendors, the daily summary, the readiness map, and the inspections
list were all fully readable by anyone with the URL, with no login. Only
`/administration`, `/administration/audit-log`, and `/assistant` gated
their content at all, and they did it as a content-swap on a 200 response,
not a redirect.

This directly contradicted an internal historical document (not included in this public release) and
`docs/STAGING_DEPLOYMENT_RUNBOOK.md` §11.5, both of which describe "sign
out and confirm `/` redirects back to `/login`" as an already-verified
behavior. It was not — that claim was corrected as part of this batch (see
`docs/CURRENT_STATE.md`).

Every write path (every `lib/actions/*.ts` server action) already correctly
checked `getCurrentUser()` and the relevant permission before writing. This
was, and remains, a **read-side gap only**. This fix does not touch or
weaken any existing write-side authorization check.

## The fix

`proxy.ts` at the repo root (Next.js 16's current convention — the
`middleware.ts` name is deprecated; there is exactly one middleware-style
file in this app, not two) now runs on every request except static assets
and:

- **`PUBLIC_PAGE_ROUTES`** (`/login`, `/pilot`) — pages that are
  intentionally public. `/pilot` is public by design (see its own page
  comment and `e2e/pilot-feedback.spec.ts`); `/login` obviously has to be
  reachable while signed out.
- **`PUBLIC_API_ROUTES`** (`/api/health`, `/api/me`) — `/api/health` is the
  uptime-check target and must respond without a session. `/api/me`
  deliberately returns `{ user: null }` rather than an error when signed
  out (see `app/api/me/route.ts`); the proxy preserves that contract
  instead of intercepting it with a 401.

For every other route:

- **Pages** — an unauthenticated request redirects to
  `/login?redirectTo=<original path + query>` rather than rendering
  anything. On successful login, `loginWithCredentials`
  (`lib/auth/actions.ts`) reads that `redirectTo` value back out of the
  submitted form and sends the user to the page they originally asked for,
  instead of always landing on `/`.
- **`/api/*`** — an unauthenticated request gets a JSON `401
  {"error": "Unauthorized"}` instead of a redirect (redirecting a fetch/XHR
  caller to an HTML login page is not a usable contract for an API
  consumer). This is described in the code as an **additive safety net**:
  every non-public API route already calls `getCurrentUser()` itself
  (`app/api/attachments`, `app/api/reports`, etc.); the proxy exists to
  catch a *future* route that forgets to, not to replace those checks.

The session check itself (`getSessionPayload()`, in
`lib/auth/session.ts`) is **optimistic**: it decrypts the session
cookie/JWT and checks its shape, with no database round-trip. This keeps
the proxy cheap enough to run on every request. It is explicitly a first
line of defense, not a replacement for any existing page- or
action-level check — every one of those checks is left exactly as it was.

### Open-redirect prevention

`redirectTo` is attacker-controlled input (a visitor can hand-craft
`/login?redirectTo=https://evil.example` directly, not just receive it from
the proxy). `safeRedirectTarget()` in `lib/auth/actions.ts` validates it at
the one point it's ever trusted — immediately before use in `redirect()` —
requiring a same-origin, absolute path (`/...`) that is not `//...` (protocol-
relative), does not contain `://`, and is not `/login` itself (which would
otherwise create a redirect loop). Any value that fails validation falls
back to `/`.

## Credential seeding and rotation

Two separate problems, two separate fixes — conflating them was the
original design mistake this batch corrects:

1. **Future seeds, on an empty database.** `db/seed/users.ts`'s
   `passwordForRole()` now refuses to fall back to the shared
   `DEV_PASSWORD` when `NODE_ENV === "production"`. It requires a real,
   unique password per role from its own environment variable
   (`SEED_RA_PASSWORD`, `SEED_OPERATIONS_PASSWORD`,
   `SEED_SUPERVISOR_PASSWORD`, `SEED_ADMIN_PASSWORD`,
   `SEED_VENDOR_COORDINATOR_PASSWORD`) and throws — failing the boot loudly
   — if any are missing. `DEV_PASSWORD` remains the default in every
   non-production environment so `npm run dev` / `npm run db:seed` keep
   working with zero setup.
2. **Already-seeded databases.** `db:seed:if-empty` (see
   `db/seed/ensure.ts`) only seeds when the `users` table is empty by
   design — that's the recovery mechanism for a wiped disk, not a way to
   re-run seeding on every boot. That means fixing (1) alone does nothing
   for a database that was already seeded with the old shared
   `DEV_PASSWORD` before this batch. `db/seed/rotate-credentials.ts` is a
   separate, one-time, never-automatically-invoked script
   (`npm run db:rotate-credentials`) that updates the password hash for
   each already-seeded role's user row directly, requiring all five
   `SEED_*_PASSWORD` env vars up front and refusing to partially rotate.
   It never logs a password value, only success/failure per role.

## Backup and restore

`scripts/backup.ts` / `scripts/restore.ts` (`npm run db:backup` /
`npm run db:restore`) snapshot the SQLite database and the uploads
directory to a location independent of the live disk.

The database file is *not* copied with a raw file copy. The app runs
SQLite in WAL mode (`journal_mode = WAL`, set in `db/index.ts`); under WAL,
the `.db` file on its own is not guaranteed to be a consistent snapshot —
committed data can still be sitting in the `-wal` file. `scripts/backup.ts`
uses `better-sqlite3`'s native `.backup()` method, which drives SQLite's own
online backup API and is safe to run against a live database, producing a
single consistent snapshot regardless of WAL state at the moment it runs.

`scripts/restore.ts` defaults to a dry run (describes what it would do and
touches nothing) and requires an explicit `--force` flag to actually
overwrite the live database and uploads directory. It additionally refuses
to run against `NODE_ENV=production` unless `CONFIRM_PRODUCTION_RESTORE=yes`
is set, as a second, explicit guard against an accidental destructive
restore.

**Stage A / Stage B split:** these scripts were written and verified
statically in Stage A (type-checked clean against the project's
`tsconfig.json`, lint-clean). Actually *running* them — a real backup, a
real restore drill, and restoring against an off-disk location — is Stage B
work, performed by the founder with real staging/production access, because
the sandbox this batch was implemented in has no working native
`better-sqlite3` binary for its own platform (see
`docs/CURRENT_STATE.md` for the exact limitation) and no
network access to fetch a working one.

## What Stage B still needs to do

This document covers Stage A (implementation + local static validation)
only. Stage B, to be run by the founder with live credentials, still needs
to: actually run `db:backup` / `db:restore` end-to-end and confirm the
restore drill works; verify the real Anthropic AI provider end-to-end
against a live `ANTHROPIC_API_KEY`; confirm which model identifier
`lib/ai/anthropicProvider.ts` actually uses is current and working; run the
five-role walkthrough against the live, now-authenticated staging site; add
an external uptime check against `/api/health`; and re-verify (and correct
if needed) the `/` redirects-to-`/login`-when-signed-out claim in
an internal historical document (not included in this public release) and `docs/STAGING_DEPLOYMENT_RUNBOOK.md`
§11.5 against the live deployment, not just the local build.
