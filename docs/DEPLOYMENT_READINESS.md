# HousingOps — Deployment Readiness (Batch 8)

This is an audit and a runbook, not a re-architecture. Batch 8's job was to find
every reason HousingOps can't currently sit behind a real staging URL, close the
ones that are safe to close without touching product behavior, and document the
rest precisely enough that deploying is a checklist, not a guess. No new product
module, AI phase, or verified-inventory change is included here — see `docs/ENGINEERING_GUIDELINES.md`
and an internal historical document (not included in this public release) for why that boundary matters.

Everything below was determined by reading the actual code (`db/index.ts`,
`lib/auth/secret.ts`, `lib/actions/attachments.ts`, the five
`generateStaticParams` routes, `.github/workflows/ci.yml`), not by assuming a
generic Next.js deployment story applies unmodified.

---

## 1. Deployment blockers found

### 1.1 Blocker (fixed this batch) — unclear failure when `AUTH_SECRET` is unset on a read-only filesystem

`lib/auth/secret.ts` falls back to auto-generating a session-signing secret and
writing it to `db/auth-secret.local` when `AUTH_SECRET` isn't set. That write only
works on a writable filesystem — most hosting platforms (serverless functions,
many container platforms' app directories) are read-only or ephemeral outside of a
specific mounted volume. Previously this fallback would throw whatever raw
filesystem error `writeFileSync` produced (e.g. `EROFS`), on the first request that
touched a session, with no indication of what was actually wrong. It now catches
that failure and throws a clear, actionable error naming the real cause and
pointing at `AUTH_SECRET`. See `lib/auth/secret.ts`. **This does not remove the
requirement** — `AUTH_SECRET` must still be set explicitly in any shared
environment; it just fails loudly and correctly instead of confusingly.

### 1.2 Blocker (must be solved by platform choice, not code) — SQLite + local-disk uploads require a persistent filesystem

Two things in this codebase assume a persistent, writable local disk:

- **The database.** `db/index.ts` opens `better-sqlite3` against a file path
  (`DATABASE_URL`, defaulting to `./db/local.db`). SQLite is a single file, not a
  network service — the app process needs direct, persistent filesystem access to
  it. This is fine on any platform with a persistent disk; it is not compatible
  with a stateless/serverless compute model (e.g. Vercel Functions), where the
  filesystem is rebuilt per-deploy and mostly read-only at runtime.
- **Evidence uploads.** `lib/actions/attachments.ts` writes photo/PDF evidence to
  `./storage/uploads` on local disk, and `app/api/attachments/[attachmentId]/route.ts`
  reads it back the same way. Same constraint: needs a persistent, writable disk at
  that exact path.

Neither of these is a bug — they're a deliberate, already-documented architecture
choice (see the comments already in both files) for a single-organization pilot at
modest scale. The blocker is purely that **the deployment platform must provide a
persistent disk**, or both of these need a backend swap (hosted DB + S3-compatible
object storage) before deploying. Section 2 below picks the persistent-disk path
for staging, because it requires zero code changes to either subsystem — see
Section 2 for why, and Section 5 for when the swap is worth it instead.

### 1.3 Blocker context (not new, now precisely documented) — production builds query the database

Five routes use `generateStaticParams` to pre-render detail pages at build time by
querying the database directly: `app/units/[buildingId]/page.tsx`,
`app/units/[buildingId]/[unitId]/page.tsx`, `app/issues/[issueId]/page.tsx`,
`app/tasks/[taskId]/page.tsx`, and `app/inspections/[inspectionId]/page.tsx`. This
means **`npm run build` requires a migrated database to exist at `DATABASE_URL`** —
if the tables don't exist yet, the build fails outright (not just renders empty).
`.github/workflows/ci.yml` already handles this correctly (`db:migrate` then
`db:seed` before `build`); any deployment pipeline must do the same.

This is safe, not a design flaw: every mutation path (`lib/actions/*.ts`) calls
`revalidatePath(...)` after writing, so pages built against seed data (or even zero
rows) self-correct at runtime as real data is created — Next's `dynamicParams`
default (`true`) renders and caches any path not present at build time on first
request. The only real requirement is **build-time DB access with the schema
already migrated**, which may not be the same environment as the running
service's persistent disk on some platforms (build and runtime are sometimes
different containers). `start:deploy` (added this batch, see Section 3) runs
`db:migrate` again immediately before `next start` specifically to make this safe
regardless of whether the build step had access to the real persistent volume.

### 1.4 Non-blocker, confirmed clean

- **No hardcoded secrets, localhost URLs, or machine-specific paths** found in
  `app/`, `lib/`, `db/`, or `core/` outside of the intentionally-local dev
  fallbacks covered above (checked via `grep -rn "process.env\."`).
- **The dev role switcher is already correctly gated** — `lib/auth/actions.ts`
  redirects away from `loginAsDevUser` whenever `NODE_ENV === "production"`.
  Nothing to change here.
- **Seed scripts are idempotent.** `db/seed/inventory.ts`, `operations.ts`, and
  `users.ts` each delete-then-insert inside a transaction, so re-running
  `npm run db:seed` against an already-seeded database is safe (used by the new
  `db:reset` script — Section 3).
- **No unnecessary dependencies were added.** This batch adds zero new npm
  packages.

---

## 2. Staging deployment path — recommendation

**Recommendation: a persistent-disk Node.js host — Render or Fly.io — running
`next start` as a single long-lived instance, with a persistent volume mounted at
the project root so `db/local.db` and `storage/uploads/` land on durable storage.**
Railway is an equally reasonable third option in the same category.

**Why not Vercel**, despite being the "obvious fit for a Next.js App Router
project" per an internal historical document (not included in this public release): Vercel Functions are
stateless and largely read-only at runtime, and the build and running function are
different, ephemeral environments. That breaks all three of: the SQLite database
file, local-disk evidence uploads, and (per Next's own self-hosting docs,
`node_modules/next/dist/docs/01-app/02-guides/self-hosting.md`) the on-disk ISR
cache that this app's `revalidatePath` pattern relies on for correctness. Vercel
becomes the right choice again **after** a hosted-database + object-storage
migration (Turso/Postgres + S3-compatible storage) — that's real, scoped work
(see an internal historical document (not included in this public release)), not something to force into this batch
just to reach Vercel specifically.

**Why a persistent-disk host instead of that migration, for staging right now:**
the goal stated for this batch is a staging environment that proves the
already-hardened app works behind a real URL — not a database engine swap. A
persistent-disk platform requires **zero changes** to `db/index.ts` or
`lib/actions/attachments.ts`: the exact same SQLite file and local-disk uploads
that already work in local dev and CI keep working, just on a durable volume
instead of an ephemeral one. This is the lowest-risk way to satisfy "decide the
best staging deployment path" without also taking on an unrelated backend
migration's risk in the same batch. The hosted-DB/object-storage migration
remains the documented next step once staging has proven the app out (Batch 9+,
per an internal historical document (not included in this public release)) — nothing here forecloses it.

### Concrete Render setup (Fly.io/Railway are analogous)

1. New **Web Service**, Node runtime, connected to this repo /
   `feature/deployment-readiness` (or `main` once merged).
2. **Build command:** `npm ci && npm run build`
3. **Start command:** `npm run start:deploy` (added this batch — runs
   `db:migrate` immediately before `next start`, so the running instance is
   always against a migrated schema regardless of what the build environment
   could see; see Section 1.3).
4. **Persistent disk**, mounted at the service's working directory root (e.g.
   `/opt/render/project/src`) so it covers both `db/` and `storage/` with no
   code change. On the very first deploy, `db/local.db` won't exist yet on the
   fresh volume — run `npm run db:seed` once via the platform's shell/console
   after the first successful deploy to populate it (the same seed data used in
   local dev and CI; see `docs/ENGINEERING_GUIDELINES.md` — mock/seed data only, no resident PII).
5. **Environment variables** (Section 3): `AUTH_SECRET` (required), `DATABASE_URL`
   pointing at the mounted disk if not using the default relative path,
   `ANTHROPIC_API_KEY` (optional), `NODE_ENV=production` (usually set
   automatically by the platform).
6. Confirm the deployed URL: login as all five seeded roles, one
   inspection→issue→task chain, an evidence upload/download round trip, and all
   four PDF/CSV report kinds. Do not invite anyone else in yet — staging is for
   confirming the deploy itself, per the batch's own scope.

This repo intentionally does not include a Render/Fly/Railway config file or
Dockerfile — the three build/start commands above are the entire platform-specific
surface, and hardcoding one platform's config into the repo before a platform is
actually chosen would be exactly the kind of premature architecture this batch is
supposed to avoid.

---

## 3. Environment variables

| Variable | Required? | Where used | Notes |
|---|---|---|---|
| `AUTH_SECRET` | **Required** in any shared/staging/production deployment. Optional locally. | `lib/auth/secret.ts` | Signs session JWTs. Local fallback auto-generates and writes `db/auth-secret.local`, which requires a writable disk and only makes sense on one developer's own machine. Generate with `openssl rand -hex 32`. |
| `DATABASE_URL` | Optional — defaults to `./db/local.db`. | `db/index.ts`, `drizzle.config.ts` | SQLite file path. In a deployment, point this at a file on the platform's persistent volume if not using the default relative path (Section 2). |
| `ANTHROPIC_API_KEY` | Optional everywhere. | `lib/ai/index.ts` | Enables the real Anthropic API for AI notes drafting, suggestions, and chat. Unset = local deterministic provider, fully offline, no cost, no external call. Safe to leave unset on staging until the real-AI path is deliberately being verified (per an internal historical document (not included in this public release), this has not yet been manually tested against the real API). |
| *(upload/object storage)* | N/A — no env var exists yet. | `lib/actions/attachments.ts` | Evidence uploads always go to local disk at `storage/uploads`. See Section 1.2 for the persistent-disk requirement this implies, and Section 5 for the object-storage migration that removes it. |

`NODE_ENV` is not something you set by hand — `next build`/`next start` set it to
`production` automatically; `next dev` sets it to `development`. It already gates
the dev role switcher (`lib/auth/actions.ts`) and the session cookie's `secure`
flag (`lib/auth/session.ts`).

`.env.example` (repo root) documents all of the above in place; copy it to
`.env.local` for local development.

---

## 4. Seed / reset scripts (added this batch)

- `npm run db:seed` already existed and is idempotent (Section 1.4) — safe to
  re-run any time.
- `npm run db:reset` (new) — deletes the local SQLite file and its WAL/SHM
  sidecar files, re-runs migrations, then re-seeds. For local dev or a staging
  volume you want to snap back to a clean known state; never point this at data
  you want to keep.
- `npm run start:deploy` (new) — `db:migrate` immediately before `next start`,
  for use as the deployment platform's start command (Section 2, Section 1.3).

---

## 5. What's still local-only, and why that's the right call for this batch

- **Database engine (SQLite) and evidence storage (local disk)** are unchanged.
  Section 2 explains why a persistent-disk platform is the correct staging answer
  right now rather than forcing a hosted-DB/object-storage migration into this
  batch. That migration is real, scoped work for later — an internal historical document (not included in this public release)
  already has the shape of it (Turso/Postgres for the database; any
  S3-compatible bucket for uploads, touching only `lib/actions/attachments.ts`
  and the attachment-serving route per that file's own comments) — worth doing
  once staging has proven the app out, or before a real multi-instance/serverless
  deployment is needed.
- **No actual deploy was performed.** Per this batch's explicit instruction, this
  document is the audit and the runbook; executing "New Web Service, connect
  repo, click deploy" against a real hosting account is a real-world,
  hard-to-fully-reverse action (billing, a real public URL, a real account) that
  belongs to a human decision, not an autonomous batch. Section 2's steps are
  ready to execute.

---

## 6. Local dev and CI impact

- `npm run dev` is unaffected — no env vars are required, exactly as before.
- `.github/workflows/ci.yml` is unaffected — it already sets `AUTH_SECRET` and
  `DATABASE_URL` explicitly and already runs `db:migrate`/`db:seed` before
  `build`, so none of this batch's changes alter its behavior.
- `npm run test:e2e` locally is unaffected for anyone who already had a seeded
  `db/local.db` (the common case); a fresh clone still needs
  `npm run db:migrate && npm run db:seed` once first, same as before this batch —
  now also achievable in one step via `npm run db:reset`.
