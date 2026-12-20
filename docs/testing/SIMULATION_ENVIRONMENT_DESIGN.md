# Simulation Environment — Architecture & Design Review

*Phase 3 (`phase-3/operational-simulation-foundation`), founder-approved scope.
The design below (Sections 1–13) was written and approved before any code was
written. Phase 3A ("Simulation Runtime Foundation") has since implemented a
scoped subset of it — see "Phase 3A implementation status" immediately below
for exactly what's real today versus what remains design-only. The original
design sections are preserved unedited beneath it as the historical record
of what was approved and why; they are not a description of current running
code except where the status section says so explicitly.*

## Phase 3A implementation status (uncommitted, founder review pending)

**Built, tested, and verified working:**

- **Dedicated simulation database** (Section 8) — `lib/simulation/db.ts`'s
  `openSimulationDb`/`assertSafeSimulationPath`/`destroySimulationDb`,
  modeled directly on `lib/blueprint/demoDb.ts`. Defaults to
  `db/simulation.db`; guards reject `local.db`, `demo.db`, `production.db`,
  any `/var/data` path, the real `DATABASE_URL`, and (a guard stronger than
  the demo database's own) any path whose name doesn't contain the word
  "simulation" at all. `HOUSINGOPS_TEST_SIMULATION_DB_PATH` gives automated
  tests the same call-time override `HOUSINGOPS_TEST_DEMO_DB_PATH` already
  provides.
- **Deterministic Simulation State University** (Section 3) —
  `lib/simulation/university.ts`. Exactly as specified: 2 buildings
  (Founders Hall, Ridgeline Apartments), 8 floors, 36 units, 6 floor plans,
  120 physical spaces, shared-bathroom groups on non-ADA Founders Hall
  units vs. private bathrooms everywhere else, 8 ADA-designated units, 6
  floor-plan space templates' worth of inspection-config variation
  (including 2 ADA-specific checklist items), a 5-category vendor catalog,
  and 6 real seeded staff accounts across all 5 platform roles. Verified
  deterministic: re-seeding the same file twice produces byte-identical
  counts (`npm run simulation:selftest`).
- **`OperationalClock`** (Section 4) — `lib/clock.ts`. `RealClock` (default;
  behaviorally identical to the `new Date()` it replaced) and
  `SimulationClock` (persisted in the simulation database's own
  `simulation_clock` table — a new, additive migration,
  `db/migrations/0006_lumpy_joshua_kane.sql` — present in every database's
  schema but only ever populated in `db/simulation.db`). Implements
  `now()`/`today()` plus the simulation-only `advanceDays()`/`setTime()`/
  `reset()` controls. No OS clock manipulation, no `Date` monkey-patching.
- **Runtime mode selection + guard** (Section 4/5) — `lib/runtime.ts`'s
  `HOUSINGOPS_RUNTIME_MODE` (`"production"` default / `"simulation"`),
  with `assertSimulationRuntimeAllowed()` throwing if simulation mode is
  requested under `NODE_ENV=production` without an explicit, separate
  `HOUSINGOPS_ALLOW_SIMULATION_IN_PRODUCTION=true` override.
- **Visual unmistakability** — `components/simulation/SimulationModeBanner.tsx`,
  wired into `app/layout.tsx`. Renders nothing at all unless simulation
  mode is active; renders a fixed, high-contrast banner on every page when
  it is.
- **Reset foundation** (Section 7) — `lib/simulation/reset.ts`'s
  `resetSimulation()` (destroy + reseed + clock-reset-to-baseline) and
  `npm run simulation:reset`. Verified idempotent and path-guarded.
- **Time-dependency inventory** (Section 9) — the full, repo-wide catalog
  is now its own document,
  `docs/testing/TIME_DEPENDENCY_INVENTORY.md`, superseding this design
  doc's Section 9 as the authoritative, up-to-date list. Five read-only
  call sites (the dashboard, the daily summary's default date, the
  Assistant's overdue-tasks answer, and the issue/task detail views'
  overdue checks) were migrated onto `OperationalClock` in this phase —
  chosen specifically because they're reads, not writes, so migrating them
  carries zero risk to real Bayview data. Every write-path due-date
  default, and the two client-component form-default date pickers, are
  cataloged as "must use `OperationalClock`" but deliberately left
  un-migrated this phase. Security/session (`lib/auth/session.ts`),
  rate-limiting, and audit/bookkeeping timestamps are cataloged as
  "legitimately real wall-clock" and were **not** touched, per the
  founder's explicit instruction that those must never automatically
  become simulated time.
- **`npm run simulation:selftest`** — 40 checks: path isolation (7),
  deterministic seed counts (12), structural variety (2), clock
  behavior across both modes (7), the production-enablement guard (4),
  reset behavior (4), and — in a `finally` block that runs even on
  failure — byte-for-byte proof that the founder's real `db/local.db`,
  `db/demo.db`, and `db/simulation.db` (all three, not just the one this
  suite is nominally about) are untouched by the run.

**Explicitly deferred to Phase 3B or later, per the founder's stage-gating
instruction — none of this is built yet:**

- `db/index.ts`'s global connection is **not** wired to honor
  `HOUSINGOPS_RUNTIME_MODE` yet. `HOUSINGOPS_RUNTIME_MODE`/the banner/the
  clock are fully real and independently provable, but setting
  `HOUSINGOPS_RUNTIME_MODE=simulation` today does not yet redirect the
  running app's checkout/issues/tasks/vendors/inspections at
  `db/simulation.db` — see "Known gaps" below for why this was
  deliberately not done yet, and what has to be true first.
- Issues/Tasks/Checkout/Vendors are not simulation-aware in any code
  sense (no repository methods, no capabilities wiring) — unaffected by
  this phase, exactly as instructed.
- No vendor or work-order mutation actions were built (Blockers #3–4
  remain exactly as cataloged, unfixed).
- No scenario system, no scenario-specific reset behavior, no summer
  lifecycle automation, no Command Center, no operational intelligence, no
  Pill/onboarding work, no Calendar Materializer.
- Blocker #1 (`saveInspection`'s real path hardcoded to Bayview's
  inventory) was **not** fixed. This is the reason `db/index.ts` wiring
  was deferred rather than attempted: wiring the global connection without
  first fixing this would let someone point the real app at
  `db/simulation.db` and hit broken, confusing inspection behavior — a
  worse outcome than not wiring it yet. Fixing Blocker #1 is the natural
  first step of Phase 3B.

**Known gaps / honest caveats:**

- The simulation substrate (database, clock, banner, guard) is proven to
  work correctly in isolation (via `simulation:selftest` and manual
  verification) but has not yet been exercised by the actual running Next.js
  application end-to-end — that requires the `db/index.ts` wiring called
  out above, which is intentionally not part of this stage.
- `EnvironmentType`/`OperationalRepository` (Section 2's read-side
  recommendation — registering `"simulation"` as a proper environment
  type) was not implemented this phase either; today the simulation
  database exists and is fully seeded, but nothing in `lib/environment/`
  knows about it yet. Also natural Phase 3B scope.
- ADA variation is encoded via floor-plan naming/notes convention, not a
  structured schema column — confirmed during implementation that no such
  column exists anywhere in `db/schema.ts`, exactly as Section 3 flagged
  as an open question before implementation began.

Full verification record (lint/tsc/build/all selftest suites/full e2e,
founder database byte-identity before and after) is in this phase's
closeout report, not duplicated here.

**Explicitly out of scope for this phase, per the founder's direction:**
Pill/onboarding generalization (Sprint 26 stays paused), the generic Calendar
Materializer (Sprint 28), the Operations Command Center, and operational
intelligence. Where this design touches something that looks adjacent to
those (e.g. the operational clock, or extending the environment
abstraction), the design deliberately picks the option that does **not**
require resuming that paused work — see the architecture recommendation and
the blockers section for where that tension actually showed up during
inspection.

## Phase 3B implementation status (uncommitted, founder review pending)

**Important architectural deviation from Section 2's original
recommendation, disclosed up front:** Section 2 below recommended running
the simulation as a fully separate application *process*, isolated purely
by `DATABASE_URL`, so that Checkout/Issues/Tasks would work against it with
zero code changes. Phase 3B did **not** build it that way. Instead,
Simulation is a per-request, cookie-selected runtime inside the *same*
running process as Bayview — the same mechanism `blueprint-demo` already
used, extended with a new write-side counterpart. This was a deliberate
change, not a drift: the Phase 3B work order asked for "Admin/founder-only
switching" of runtime mode from inside the running app, which presupposes
one process serving both runtimes, not two separately-deployed instances a
founder would have to switch between at the infrastructure level. A
single, per-process `HOUSINGOPS_RUNTIME_MODE` (Phase 3A's original
mechanism) cannot express this — one Node process must be able to serve an
Bayview request and a Simulation request concurrently, for different
sessions. `lib/runtime.ts` (the process-wide mode switch) and
`components/simulation/SimulationModeBanner.tsx` (its always-global banner)
were therefore retired entirely and replaced by the mechanism described
below. The isolation guarantee Section 2 cared about — Simulation writes
can never land in `db/local.db` or `db/demo.db` — is preserved, just
enforced per-request instead of per-process.

**Built, tested, and verified working:**

- **Blocker #1 fixed** (`saveInspection`'s Bayview-hardcoded path,
  Section 9 item 1) — `lib/actions/inspections.ts` now dispatches on the
  active environment's descriptor type; a new `saveInspectionToSimulation`
  resolves building/unit/organization from the simulation database itself
  (mirroring the existing `saveInspectionToDemo`), never from
  `data/inventory-selection.ts`'s Bayview-only in-memory lookup, and never
  defaults to `ROOT_ORGANIZATION_ID`. Bayview's own path is unchanged.
- **Simulation registered as a real `EnvironmentType`** —
  `lib/environment/simulation/registry.ts` + `.../repository.ts` add
  `"simulation"` alongside `"legacy"`/`"blueprint-demo"` in the existing
  cookie-based registry (`lib/environment/resolve.ts`), gated by a new
  `isSimulationModeAllowedInThisEnvironment()` check
  (`lib/simulation/authorization.ts`) so it is disabled by default and
  requires an explicit `SIMULATION_MODE_ENABLED` flag — off by default, so
  it cannot accidentally activate on Render. Switching is restricted to
  roles `canManageSimulationEnvironment()` allows (Admin, matching the
  existing demo-switcher's own role gate).
- **A new write-side counterpart to `OperationalRepository`** —
  `lib/environment/operationalDb.ts`'s `withOperationalContext()`. Where
  `OperationalRepository` was already read-only and structural,
  `withOperationalContext` resolves the active per-request environment into
  a real `{ db, organizationId, clock, environmentType }` and hands it to
  every write path. For `"blueprint-demo"` it returns a clean `{error}`
  (that module stays unavailable in a demo environment, unchanged);
  for `"simulation"` it opens a fresh `openSimulationDb(..., runMigrations:
  false)` connection (see the migration-performance fix below) scoped to
  `SIMULATION_ORGANIZATION_ID`, and closes it in a `finally` block; for
  everything else it hands back Bayview's real global `db` and
  `ROOT_ORGANIZATION_ID`, unchanged from today.
- **Checkout, Issues, and Tasks made environment-aware** —
  `lib/actions/checkout.ts`, `issues.ts`, `tasks.ts` were rewritten so every
  action wraps its body in `withOperationalContext(...)`. Reads
  (`lib/queries/checkout.ts`, `issues.ts`, `tasks.ts`) now accept an
  optional `context` parameter (default: Bayview's real `db`), so existing
  Bayview callers are unchanged. A new
  `lib/queries/operationalUnitContext.ts` resolves building/unit/space
  selection from whichever database is active instead of Bayview's
  hardcoded inventory helpers. Simulation writes record `actorUserId: null`
  (there is no simulation login; see the code comments in each actions
  file for the full reasoning) with the real human's name still recorded in
  the audit summary text — the one documented exception is task
  assignment, which cycles through Simulation's own real seeded `users`
  rows (`getSimulationStaffCycle`), because who a task is assigned to is
  simulated business data, not "who clicked the button."
- **Vendor / work-order write path built** (Blockers #3–4, previously
  "zero create/mutate actions exist for either table anywhere") —
  `lib/actions/workOrders.ts` implements
  create-from-issue → schedule → accept/start → complete | mark
  rework-required (a new `"Rework Required"` status added to
  `workOrderStatusValues` in `db/schema.ts`) → cancel, plus vendor
  reassignment, all real persisted rows via `withOperationalContext`, all
  guarded to refuse outside Simulation. `components/vendors/
  SimulationVendorsWorkspace.tsx` is the minimal UI for it. No
  marketplace, vendor portal, billing, or SLA engine was built — exactly as
  scoped.
- **OperationalClock made per-request** — `getOperationalClock()` now takes
  an explicit `environmentType` argument resolved from the same per-request
  cookie, rather than reading a process-wide mode. Issue due dates
  (`lib/actions/issues.ts`) now compute from `clock.now()` instead of a raw
  `new Date()` — see `TIME_DEPENDENCY_INVENTORY.md`'s update for the full
  list of what moved and what didn't. The fixed 7-day due-date policy
  itself was **not** redesigned, per the work order's explicit instruction;
  it is retained as a known, documented business-rule limitation (Section 9
  item 7's clock gap is now closed; the policy-shape question is separate
  and untouched).
- **UI indicator** — `components/environment/EnvironmentBanner.tsx` (now an
  async Server Component) renders a distinct cyan "SIMULATION — Simulation
  State University — [simulated date]" banner, unmistakable from the
  existing amber Blueprint-demo banner and from Bayview's bannerless
  default. `components/administration/EnvironmentSwitcherCard.tsx` and
  `components/auth/AccountPanel.tsx` (+ `/api/me`) surface the same state
  in the admin switcher and the account panel. No Simulation Control
  Center was built — this is deliberately just an indicator plus the
  existing demo-style switcher, per the work order's "keep this simple"
  instruction.
- **Real concurrency bug found and fixed**: `openSimulationDb()` was
  unconditionally re-running drizzle's migrator on every per-request
  connection open (Simulation connections are opened fresh per request,
  mirroring the demo pattern — no pooling). Under real concurrent Next.js
  request load (several components opening connections nearly
  simultaneously) this caused a reproducible ~12-minute hang, invisible to
  the single-threaded `simulation:selftest` script. Fixed with a
  `runMigrations: boolean = true` parameter, `false` from all per-request
  callers, plus a `busy_timeout = 5000` pragma as defense-in-depth. Found
  only by e2e testing under real browser load — the reason the work order's
  requirement for separate e2e coverage (distinct from the self-test
  script) mattered in practice, not just in principle.
- **Tests**: `simulation:selftest` expanded with a new Phase 3B section
  (~30 checks: registry wiring, per-request clock resolution, the
  production-safety gate); a new `e2e/simulation-mode.spec.ts` (10 tests)
  covers runtime selection, inspection/issue/task/checkout write isolation,
  an adversarial cross-environment check (a Simulation-only issue must not
  appear after switching back to Bayview), the full work-order lifecycle,
  and readiness isolation. Full gate: `simulation:selftest`,
  `inspection-ux:selftest`, `inspection:selftest`, `environment:selftest`,
  `blueprint:selftest`, `pill:selftest`, `knowledge:selftest`,
  `ai:eval:selftest`, lint, `tsc --noEmit`, build, and the full 62-test
  Playwright e2e suite (52 pre-existing + 10 new) all pass; see the phase's
  closeout report for the full record, including a byte-identity proof that
  `db/local.db`/`db/demo.db` were untouched by this phase's own
  verification work. A **pre-existing**, unrelated local-e2e
  database-isolation gap was found during this same verification pass and
  fixed before commit as a required closeout correction — see "Local e2e
  database isolation fix" immediately below.

**Local e2e database isolation fix (required closeout correction, fixed
before commit):** `npm run test:e2e` run locally with no `DATABASE_URL` set
previously fell back to `db/index.ts`'s own default (`./db/local.db`), so
ordinary local e2e runs silently wrote real rows into the founder's actual
database — see `docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md` for the
full forensic record of what that produced (not cleaned up; a separate,
founder-reviewed decision). Fixed with a new shared guard module,
`lib/testing/protectedDatabasePaths.ts`, used by `playwright.config.ts` to:
generate a brand-new, unique, temporary database for the e2e run's main
application connection automatically whenever `DATABASE_URL` isn't already
set (the default local case); still honor an explicit `DATABASE_URL` as-is
when one is set (CI's job-level env is unaffected); validate either path
against every known founder/production database name and Render's
persistent-disk mount before use, failing closed instead of silently
running; and clean up only the file(s) it generated itself, via a new
`globalTeardown`, never a pre-existing database. `reuseExistingServer` was
also changed from `true` to `false` for local runs — it could otherwise
silently point the suite at an already-running `npm run dev`/`npm run
start` process using a completely different, unguarded database,
bypassing every guarantee above. See
`docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`'s isolation-rule section
for the permanent record of this resolved failure mode.

**Explicitly deferred, per the work order's explicit exclusions — none of
this is built yet:**

- Scenario packs (Section 6), the Simulation Control panel's clock buttons/
  reset UI (a CLI/API-level `simulation:reset` exists; no in-app control
  surface was built), the Operations Command Center, operational
  intelligence, and Pill/onboarding resumption.
- Readiness (Section 8 of the work order) was verified not to leak
  Bayview data while Simulation is active, but was **not** redesigned —
  exactly as instructed.
- Inspection `scheduledDate`'s fallback-to-"today" default and the two
  client-component date-picker defaults (`NewCheckoutForm`,
  `NewInspectionForm`) still read `lib/today.ts`'s static string rather
  than the per-request clock — unchanged from Phase 3A's own "not yet
  migrated" list; see `TIME_DEPENDENCY_INVENTORY.md`.
- `Date.now()`-based ID-uniqueness salts (Section 9 item 11) were not
  revisited.

## Mission

> Prove HousingOps can repeatedly and correctly run an entire housing
> operational lifecycle under normal and abnormal conditions in a small,
> controllable simulation.

Everything below is designed against that single sentence: repeatable,
correct, complete lifecycle, small, controllable.

---

## 1. What inspection of the current codebase found

This section is the factual basis for every design decision below. Full
detail was gathered by direct code inspection (`lib/environment/`,
`lib/blueprint/`, `db/`, `lib/actions/`, `lib/queries/`, `.github/workflows/`,
and a repo-wide date/time sweep); only the load-bearing findings are
reproduced here.

### 1.1 Environment abstraction (`lib/environment/`)

`OperationalRepository` (`lib/environment/types.ts`) is a **read-only**
interface with roughly 11 methods: org summary, locations/buildings/units/
floors, unit operational detail, readiness board/totals, the inspection
selection tree, and display-name overlays. **It has no methods for issues,
tasks, vendors, or checkout at all.** Environment selection happens once per
request via a cookie (`resolveActiveEnvironment` in `resolve.ts`); the
registry (`registry.ts`) always includes Bayview and adds at most one
`blueprint-demo` environment if `db/demo.db` exists and
`BLUEPRINT_DEMO_ENABLED` is set — **the registry supports exactly one demo
slot at a time.**

`EnvironmentCapabilities` is a real runtime gate (`BAYVIEW_CAPABILITIES`:
all `true`; `DEMO_CAPABILITIES`: `issues`/`tasks`/`vendors`/`checkout`
`false` by explicit design). Pages that render these modules call
`getActiveRepository()` purely to read the capability flag, then — when
`true` — call query functions (e.g. `getHousingIssues()`) that hit the
**process-global `db` singleton directly, with zero environment
parameterization.** Adding a third environment *type* for the read-side
(inventory/inspections/readiness/dashboard) is a small, well-precedented
extension. Making Issues/Tasks/Vendors/Checkout environment-aware is not —
today there is no seam for it at all.

### 1.2 Demo/Blueprint environment (`lib/blueprint/`)

`db/index.ts` opens the real app database as a **lazy, process-global
singleton** keyed off `process.env.DATABASE_URL` (default `./db/local.db`),
read once per process — it cannot be redirected per-request.

By contrast, `lib/blueprint/demoDb.ts`'s `openDemoDb(targetPath?)` is
genuinely reusable: it creates an arbitrary SQLite file if needed and runs
the *same* migrations as the real database — schema-identical, physically
separate. `assertSafeDemoPath` hard-blocks `DATABASE_URL`'s resolved path,
`local.db`/`production.db` basenames, and any `/var/data` prefix, as
defense in depth. `resolveDefaultDemoDbPath()` honors a
`HOUSINGOPS_TEST_DEMO_DB_PATH` override for test isolation.

The parse → normalize → validate → compile pipeline already proved it can
produce a small, coherent synthetic university (the 100-unit Cedar Harbor
workbook from Sprint 26). But the compiler only ever populates
inventory/inspection-configuration tables — not issues, tasks, vendors, or
checkout — so a Blueprint-compiled university would still need those
tables seeded by some other mechanism regardless.

### 1.3 Database / seeding / reset tooling

There is already a complete, reusable "fresh file → migrate → seed"
pattern: `npm run db:reset` deletes whatever `DATABASE_URL` (default
`db/local.db`) points at, plus its WAL/SHM sidecars, then runs
`db:migrate` + `db:seed`. `db/seed/` is already split by concern
(`inventory.ts`, `operations.ts` for issues/tasks/vendors/work-orders,
`checkout.ts`, `users.ts`). **Nothing new needs inventing here** — a
simulation database just needs its own path and its own seed content.

### 1.4 Existing test infrastructure

Two isolation mechanisms are in active use today: `HOUSINGOPS_TEST_DEMO_DB_PATH`
(redirects `openDemoDb` calls for a single test run), and CI's global
`DATABASE_URL: /tmp/housingops-ci.db` (the entire CI job — lint, build, e2e —
runs against one isolated temp file, migrated and seeded fresh, never
touching a real database). **Locally, Playwright's `webServer` has no DB
override at all** — local e2e runs hit whatever `DATABASE_URL`/`db/local.db`
the developer already has. This is the actual mechanism behind the two
previously-documented `db/demo.db` pollution incidents
(`docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`). Any new automated
simulation test suite must follow the `HOUSINGOPS_TEST_*_DB_PATH`-override
pattern from day one, not the "hope `DATABASE_URL` is already safe" pattern.

### 1.5 Date/time usage — no central clock exists

Grepping `lib/`, `app/`, `db/` for `new Date()`/`Date.now()` found **zero
central clock abstraction**. Every call site reads the system clock
directly, with one narrow, inconsistently-applied exception:
`lib/today.ts` exports a fixed `TODAY = "2026-07-10"` string used in exactly
three places (`lib/assistant/knowledge/tools/tasks.ts:7`,
`lib/reports/daily-summary.ts:17`, `app/page.tsx:41`). Everywhere else that
makes a real operational decision by comparing to "now" uses a raw
`new Date()`, including — critically — `lib/queries/issues.ts:99` and
`lib/queries/tasks.ts:108`'s own separate overdue calculations, meaning
**two different parts of the app can already disagree about what day it is**
even without a simulation in the picture. Full list of operational-logic
(decision-making, not bookkeeping) call sites, since these are exactly what
an `OperationalClock` seam must cover:

| Site | What it decides |
|---|---|
| `lib/queries/issues.ts:99` | Is this issue overdue? |
| `lib/queries/tasks.ts:108` | Is this task overdue? |
| `lib/actions/issues.ts:82` | New issue's `dueDate` = now + 7 days |
| `lib/actions/ai-suggestions.ts:269` | AI-created issue's `dueDate` = now + 7 days |
| `lib/actions/ai-suggestions.ts:312` | AI-created task's `dueDate` = now + 3 days |
| `lib/assistant/knowledge/tools/tasks.ts:7` | Overdue check (already via `TODAY`) |
| `app/page.tsx:41`, `lib/reports/daily-summary.ts:17` | Dashboard/daily-summary "today" (already via `TODAY`) |

Roughly 25 other sites are pure audit timestamps (`createdAt`/`updatedAt`/
`resolvedAt`) — those are history, not decisions, and don't need a
controllable clock. About 15 more use `Date.now()` purely as an ID-uniqueness
salt — irrelevant to correctness, but worth noting they'd produce
technically-valid-but-uninformative or theoretically colliding IDs if the
clock were held perfectly still while several records are created in the
same simulated instant.

### 1.6 Auth/roles and dashboards

A founder multi-role-switching mechanism **already exists**:
`components/auth/DevRoleSwitcher.tsx`, gated on `NODE_ENV !== "production"`,
lists every seeded user and signs in as any of them with one click. This is
directly reusable for founder acceptance testing across all five roles —
it just needs the simulation's seeded users to be visible to it, and its
availability gated on "is this the simulation instance," not solely
`NODE_ENV` (since a hosted simulation could otherwise run as
`NODE_ENV=production`, per the app's own build/start scripts, and silently
lose this tool).

`app/page.tsx` already dispatches the dashboard on environment type at one
centralized point (`if (repository.descriptor.type === "blueprint-demo") …`).
No hardcoded Bayview-only logic blocks adding a third branch.

### 1.7 Operational module lifecycles

State machines, as they exist today (all confirmed by direct schema/action
reading):

- **Checkout** — `Pending → In Progress → Ready for Inspection → Completed`
  (+ `Improper Checkout`). No Bayview-specific hardcoding in the state
  machine itself.
- **Inspections** — `inspectionType` already enumerates `Checkout Inspection
  | Initial Turn Inspection | Reinspection | Final Walkthrough` — the whole
  lifecycle's inspection types are already modeled. `status`: `Scheduled →
  In Progress → Completed | Reinspection Required`. Exception-only findings
  (Sprint 24). Reinspection is a real second row via a self-referencing
  `reinspectionOfId` FK, not just a flag.
- **Issues** — `Open → Assigned → In Progress → Waiting for Vendor →
  Reinspection Required → Resolved`. `dueDate` defaults to `now + 7 days`,
  hardcoded (see 1.5).
- **Tasks** — `Unassigned → Assigned → In Progress → Blocked/Completed/
  Overdue`. `taskType` already enumerates `Inspection | Reinspection |
  Vendor Escort | Maintenance Follow-Up | Cleaning Verification | Final
  Walkthrough | General Operations` — lifecycle-complete taxonomy already
  exists.
- **Vendors / work orders** — `workOrderStatusValues`: `Requested →
  Scheduled → In Progress → Completed/Cancelled`, with real FK columns for
  `vendorId` (required) and `issueId`/`taskId` (nullable). **Confirmed: zero
  create/mutate actions exist for either table anywhere in `lib/actions/`
  — both are seed-data only, for every environment, not just Bayview's.**
- **Readiness** — computed on read (`lib/queries/units.ts`), not a stored
  column: `Not Inspected | Needs Work | Reinspection Required |
  Provisionally Ready | Ready`, derived from live inspection/issue state at
  query time. No Bayview-specific hardcoding in the calculation itself.

**The combined picture:** the lifecycle is modeled in vocabulary
end-to-end, but not wired end-to-end by automatic transitions. Checkout →
inspection and issue → reinspection are both UI-redirect-with-URL-params
patterns today, not auto-populated stored links (though the FK columns
exist). Inspections never automatically create an issue from an exception
finding — that's a separate, presumably manual step. Work orders cannot be
created or advanced through any current action at all.

**The single most important individual finding:** `saveInspection`'s real
(non-demo) code path unconditionally hardcodes
`organizationId: ROOT_ORGANIZATION_ID` and resolves building/unit through
`data/inventory-selection.ts`'s `getVerifiedInventoryBuildingById`/
`getVerifiedInventoryUnitById` — an **in-memory, hardcoded lookup against
Bayview's real building/unit IDs, not a database query.** This path is
structurally incapable of writing an inspection for any organization or
inventory other tha Bayview's actual real data, regardless of what
`DATABASE_URL` points at. Only the `blueprint-demo` branch
(`saveInspectionToDemo`) resolves building/unit from the database. This is
the load-bearing fact behind the architecture recommendation below.

---

## 2. Proposed architecture

**Recommendation: the simulation runs as its own application instance, with
its own database file and its own operational clock mode — not as a fourth
cookie-selected environment sharing Bayview's process, and not layered on
top of the Blueprint/onboarding demo environment.**

```
                    ┌─────────────────────────┐        ┌──────────────────────────┐
                    │   Production instance    │        │   Simulation instance     │
                    │  DATABASE_URL=local.db    │        │ DATABASE_URL=simulation.db│
                    │  OPERATIONAL_CLOCK=real   │        │ OPERATIONAL_CLOCK=sim     │
                    │  env type: legacy         │        │ env type: simulation      │
                    └───────────┬──────────────┘        └────────────┬─────────────┘
                                │                                     │
                     Real app code, unmodified for                Real app code, unmodified for
                     checkout/issues/tasks (global                 checkout/issues/tasks (global
                     db singleton resolves here)                   db singleton resolves here)
```

Why this, rather than extending `OperationalRepository` into a full
read/write, multi-tenant interface (the alternative that was seriously
considered):

- **It costs almost nothing for three of the four lifecycle modules.**
  Checkout, issues, and tasks already bypass the repository abstraction
  entirely and read/write the process-global `db` singleton. Point that
  process's `DATABASE_URL` at an isolated simulation file, and those three
  modules work against the simulation database with **zero code changes** —
  the same code that runs Bayview today runs the simulation, unmodified.
- **It avoids quietly resuming paused Pill/onboarding-generalization work.**
  Turning `OperationalRepository` into a genuine multi-tenant, read-write
  interface is real progress toward exactly the "Pill runtime generalization"
  the founder explicitly said not to resume yet (it's materially the same
  shape of problem as Sprint 27's "Pill Compiler → Runtime"). The
  separate-instance approach gets a working simulation without touching that
  door at all.
- **It avoids the single-demo-slot registry conflict.** The `blueprint-demo`
  registry entry supports exactly one database at a time. A simulation
  sharing that slot would conflict with the founder's own preserved Cedar
  Harbor/Hyderabad onboarding sessions in `db/demo.db`, or force choosing
  between them.
- **It keeps reset semantics simple and separate.** A Draft Pill's lifecycle
  (draft → validating → approved) has nothing to do with a scenario's
  reset-to-known-state semantics; conflating them would complicate both.

The one thing still worth doing on the read side: register **`simulation`**
as a proper `EnvironmentType` (alongside `legacy` and `blueprint-demo`) so
that inventory/inspection/readiness/dashboard code — which *does* go
through `OperationalRepository` — resolves correctly, gets its own
capabilities entry (all capabilities `true`, since unlike the demo
environment the simulation must exercise the *full* lifecycle), and gets
its own dashboard branch, following the exact pattern `blueprint-demo`
already established. This is a small, additive change to a registry that
was designed to be extended this way — not a redesign of the abstraction.

**Net effect:** two independent isolation mechanisms doing two different
jobs, matching what each module actually needs:
- **`DATABASE_URL`** isolates the write-side (checkout/issues/tasks/
  vendors/work-orders), because that's the level those modules actually
  operate at today.
- **Environment type** isolates the read-side (inventory/inspections/
  readiness/dashboard/capabilities), because that's the level those
  modules actually operate at today.

### Should the existing Blueprint/demo infrastructure be reused, adapted, or kept separate?

**Adapt the underlying mechanics; keep the runtime environment separate.**

Reuse directly:
- The `openDemoDb`-style isolated-file-creation-plus-migration pattern, as
  the direct template for a new `openSimulationDb`.
- The `assertSafeDemoPath` defense-in-depth pattern — mirrored as its own
  `assertSafeSimulationPath`, not shared with the demo guard, so a bug in
  one can never silently exempt the other.
- Optionally, the Blueprint parser/compiler as an *authoring convenience*
  for the simulation university's structural data (write it as a workbook,
  run it through the same pipeline that produced Cedar Harbor). This is
  optional — a hand-written seed script modeled on `db/seed/inventory.ts`
  is equally valid and arguably simpler for a fixed, hand-designed 30–40
  unit spec that won't change shape often.

Do not reuse:
- The `blueprint-demo` registry slot/environment type itself (single-slot
  conflict, wrong lifecycle semantics — see above).
- The Draft Pill / onboarding questionnaire pipeline (would pull in paused
  Sprint 26 work for no benefit — the simulation's inventory is fixed and
  hand-designed, not customer-supplied).
- `DEMO_CAPABILITIES`'s `issues`/`tasks`/`vendors`/`checkout: false` gate —
  irrelevant once the simulation is its own process rather than a
  cookie-selected environment sharing Bayview's.

---

## 3. Simulation University specification

Deliberately named **Simulation State University (SSU)** — distinct from
Cedar Harbor University (the Sprint 26 onboarding-experiment artifact), to
avoid any confusion between that paused workstream and this active one.

**Total: 36 units across 2 buildings, 6 floor plans.**

### Buildings

- **Founders Hall** (traditional residence hall, double-loaded corridor,
  shared hall bathrooms) — 20 units.
- **Ridgeline Apartments** (apartment-style, private en-suite bathrooms,
  full kitchens) — 16 units.

### Floor plans (6 total — enough real variation to exercise checklists and readiness differently per type)

| Floor plan | Building | Beds | Bathroom | Notes |
|---|---|---|---|---|
| Standard Double | Founders Hall | 2 | Shared (hall) | Baseline residence-hall unit |
| Standard Single | Founders Hall | 1 | Shared (hall) | |
| ADA Double | Founders Hall | 2 | Private, accessible | Roll-in shower, wider doorway |
| 2-Bed / 1-Bath Apartment | Ridgeline Apartments | 2 | Private | Baseline apartment unit |
| 4-Bed / 2-Bath Apartment | Ridgeline Apartments | 4 | Private (×2) | Largest unit type |
| ADA 1-Bed Apartment | Ridgeline Apartments | 1 | Private, accessible | Roll-in shower, lowered fixtures |

This gives genuine variation across every axis the mission asked for:
residence hall vs. apartment, shared vs. private bathrooms, single vs.
multi-occupant, and ADA vs. standard — on only 36 units.

**Open question, not resolved here:** it's unconfirmed whether `db/schema.ts`
already carries a structured ADA/accessibility attribute on units or floor
plans. If not, ADA variation may need to be encoded by floor-plan
name/notes convention rather than a queryable column for this first pass —
flagged for implementation, not decided in this design.

### Staff (seeded real user accounts, not mock data)

- 2 RAs (one assigned per building)
- 1 Operations staff member
- 1 Supervisor
- 1 Vendor Coordinator
- 1 Admin

Enough to make role-scoped views (RA sees only their building's
assignments, etc.) meaningful even though one founder plays every role in
sequence.

### Vendor categories (3–5 seeded vendor records, once write actions exist — see blockers)

Plumbing, Electrical, General Maintenance/Carpentry, Cleaning/Custodial,
Pest Control — enough distinct categories to exercise different work-order
types and different vendor-delay/rework scenarios without needing more than
a handful of vendor records.

### Inspection variation

All four already-modeled inspection types (Checkout, Initial Turn,
Reinspection, Final Walkthrough) get exercised across shared vs. private
bathrooms and standard vs. ADA units, using per-floor-plan checklist items
(Form/Checklist DNA — already real for inspection items, per
`docs/VISION.md` Section 14) so that, e.g., an ADA unit's checklist
includes grab-bar/clearance items a Standard Double's does not.

---

## 4. Operational clock design

Two concepts, kept explicitly distinct per the founder's direction:

- **Simulation / Operational Clock (this design)** — a near-term testing
  mechanism that lets the simulation instance fast-forward its own
  operational time. Scoped entirely to the simulation database; has no
  institution-configuration ambition.
- **Calendar Materializer / Temporal DNA** — the paused, future, general
  architecture (Sprint 28) where any real institution's own calendar
  configuration produces its operational calendar. Not touched by this
  design. Building the clock below does not resume that work.

### Interface

```ts
interface OperationalClock {
  now(): Date;
}
```

- **`RealClock`** (production/Bayview, default) — `now()` returns
  `new Date()`. No behavior change from today.
- **`SimulationClock`** — `now()` returns a persisted "current simulated
  instant," stored as a single row in a new `simulation_clock` table inside
  the simulation database itself (so it survives dev-server restarts and
  resets exactly when the rest of the simulation data resets). Exposes
  operations used only by the simulation control surface:
  - `advance(deltaMs)` — for the requested `+1 day` / `+3 days` / `+1 week`
    controls.
  - `jumpTo(date)` — for "jump to milestone," where milestones are
    scenario-defined named timestamps (see Section 6).
  - `reset(toDate)` — sets the clock back to a scenario's defined start
    time, called as part of a full scenario reset.

Which implementation a running process uses is decided once, at boot, by
an env var (e.g. `OPERATIONAL_CLOCK_MODE=simulation`, default
`production`), read in a new `lib/clock.ts` module — mirroring exactly how
`db/index.ts` already decides its connection once per process from
`DATABASE_URL`. No per-request cookie logic is needed, because the
simulation is already a fully separate process under this architecture.

**Every one of the operational-logic call sites in Section 1.5's table**
would call `OperationalClock.now()` instead of `new Date()` or the
standalone `TODAY` constant — including retiring `lib/today.ts` in favor of
this real interface, since a static string was always a narrower version
of the same idea.

**Explicitly not manipulating the OS clock**, per the founder's direction —
this is an application-level virtual clock only, consistent with the fact
that readiness/overdue status are already computed on read rather than
stored, so advancing the virtual clock is sufficient on its own; nothing
needs to be "replayed."

### Control surface

A small, admin-only "Simulation Control" panel (buttons: `+1 day`,
`+3 days`, `+1 week`, `Jump to milestone…`, `Reset`), rendered **only** when
`OPERATIONAL_CLOCK_MODE === "simulation"` *and* the active database path
matches the expected simulation path — a deliberate belt-and-suspenders
check so this control surface can never accidentally render against
production, even under a configuration mistake.

---

## 5. Complete lifecycle model

```
checkout → inspection → issue → work order → cleaning → reinspection → readiness → final walkthrough → move-in
```

Mapped onto what already exists (Section 1.7) plus what the simulation
needs newly built:

| Stage | Exists today? | Notes |
|---|---|---|
| Checkout | Yes | Full state machine present |
| Inspection | Yes | All 4 types modeled; exception-only findings |
| Issue (from a finding) | Partially | Issue creation from a finding is a manual step, not automatic — matches real operations, scenario scripts must treat it as a real operator action |
| Work order (vendor assignment) | **No live path** | Schema exists (`vendorId`/`issueId`/`taskId` FKs); zero create/mutate actions exist for any environment today |
| Cleaning | Modeled as a `taskType` | `Cleaning Verification` already in the enum |
| Reinspection | Yes | Real second row via `reinspectionOfId` |
| Readiness | Yes | Computed on read from live inspection/issue state |
| Final walkthrough | Yes | `Final Walkthrough` is a modeled inspection type and task type |
| Move-in | Not modeled | No explicit "move-in" record exists; likely represented as the terminal readiness state (`Ready`) plus a final walkthrough completion — sufficient for this phase's purposes, not a new table |

This confirms the lifecycle is realistic to run end-to-end **once the work
order gap is closed** (Section 7, Blockers #3–4) — every other stage
already has real, usable machinery.

---

## 6. Scenario system

A **scenario pack** is:

1. A deterministic seed function (modeled on `db/seed/operations.ts`) that
   produces a specific, reproducible starting state on top of the base
   Simulation University inventory — e.g. "Vendor Delay" seeds one work
   order already overdue, one vendor already behind on two other jobs.
2. A defined clock start time.
3. A named milestone list (e.g. `"Week 1 Deadline"`, `"Move-In Day"`) the
   clock's "jump to milestone" control can target.
4. A short, written "expected beats" script — what should happen, and by
   when, if the simulation and the founder's actions are both working
   correctly. This is the acceptance checklist for that scenario, not
   executable code.

**Determinism and resettability** fall out of this almost for free, given
the tooling already inspected in Section 1.3/1.4: reset = delete the
simulation database file (+ WAL/SHM sidecars) and re-run migrate + the
chosen scenario's seed function — exactly `db:reset`'s existing pattern,
parameterized by scenario name. Same seed, same clock start, same result,
every time.

### Initial four scenario packs

- **Perfect summer turn** — every unit checks out and reaches ready on
  schedule with no complications. The control case every other scenario is
  compared against, and the first one the founder should run end-to-end.
- **Normal messy summer** — a realistic baseline: some inspection failures,
  some reinspection loops, no single dramatic failure — the "average
  season" case.
- **Vendor delay** — one or more work orders seeded already behind their
  expected completion window, to exercise overdue detection and
  operations/supervisor escalation behavior.
- **Deadline crisis** — the simulated move-in deadline is close and
  multiple buildings are behind, exercising prioritization and
  escalation under real time pressure.

(The full 11-scenario-family list already recorded in
`docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md` remains the target for
later passes; these four are the founder-specified starting set.)

---

## 7. Reset model

- **Unit of reset: one scenario, one simulation database file.** Resetting
  never partially reverts — it always returns to a scenario's exact defined
  starting state (data *and* clock), because partial resets are exactly
  the kind of nondeterminism that would defeat the mission's "repeatably
  and correctly" requirement.
- **Mechanism:** delete `db/simulation.db` (+ sidecars) and re-run
  migrate + the target scenario's seed function — mirrors `db:reset`
  exactly, just parameterized.
- **Triggered by:** the Simulation Control panel's `Reset` button (Section
  4), or a CLI script (`npm run simulation:reset -- --scenario=vendor-delay`)
  for scripted/CI use.
- **Speed:** should be sub-few-seconds, given SQLite and a 36-unit dataset
  — fast enough that resetting between founder acceptance sessions isn't a
  deterrent to actually doing it.

---

## 8. Isolation strategy

**The simulation gets its own database file — `db/simulation.db` — not a
shared abstraction layered on `db/demo.db` or `db/local.db`.**

Reasoning: physical file separation is the simplest, most-proven mechanism
available (it's exactly what already protects `db/demo.db` from
`db/local.db`), it avoids the single-demo-slot registry conflict (Section
2), and it lets the simulation reset independently without any risk to the
founder's preserved onboarding-draft data.

Concretely:
- `openSimulationDb(targetPath?)` — modeled directly on `openDemoDb`.
- `assertSafeSimulationPath` — modeled directly on `assertSafeDemoPath`,
  as its own independent guard (not shared code) blocking `local.db`,
  `demo.db`, `production.db` basenames and any `/var/data` prefix.
- `resolveDefaultSimulationDbPath()` — honors a
  `HOUSINGOPS_TEST_SIMULATION_DB_PATH` override, exactly matching the
  existing `HOUSINGOPS_TEST_DEMO_DB_PATH` pattern, so automated tests never
  touch the founder's actual `db/simulation.db` either.
- `.gitignore` gets `/db/simulation.db` and its sidecars, matching the
  existing `db/demo.db`/`db/local.db` entries.

**The standing rule already recorded in
`docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md` — automated tests must
never open `db/local.db`, `db/demo.db`, or any `/var/data/*` path directly
— is extended to explicitly include `db/simulation.db` too**, with the same
override-path requirement.

---

## 9. Identified blockers (catalogued, not fixed)

Every current Bayview-specific or real-time-specific assumption found
during inspection that would prevent the simulation from working correctly,
in priority order:

1. **`saveInspection`'s real path is hardcoded to Bayview.** It sets
   `organizationId: ROOT_ORGANIZATION_ID` unconditionally and resolves
   building/unit via an in-memory lookup against Bayview's real inventory
   (`data/inventory-selection.ts`), not a database query. **This is the
   highest-priority blocker** — no inspection can be saved against the
   simulation's inventory until this resolves building/unit from the
   database instead. Nothing else in this design works without this being
   fixed first, in any architecture.
2. **No `OperationalRepository` methods exist for issues, tasks, vendors,
   or checkout.** Not a blocker under the recommended architecture (Section
   2) — the separate-process/`DATABASE_URL` model sidesteps it entirely —
   but worth being explicit that simply flipping `EnvironmentCapabilities`
   flags on for a hypothetical environment-cookie-based simulation would
   **not** actually work today without building this repository surface.
3. **No vendor create/mutate actions exist at all**, for any environment.
   Blocks "vendor delay"/"vendor rework" scenarios from being driven
   through the real UI; scenario starting states must be seeded directly
   until this is built.
4. **No work-order create/mutate actions exist at all**, for any
   environment. Same consequence as #3, and the largest functional gap
   relative to the four requested initial scenarios specifically (two of
   four depend on work-order state).
5. **Checkout → inspection and issue → reinspection are UI-redirect/
   URL-param patterns, not automatically populated stored links.** Fine for
   a human clicking through the real UI (exactly how founder acceptance
   testing will exercise it) but means any scripted/automated scenario
   action (rather than founder-driven) would need to wire these links
   itself.
6. **Inspections never automatically create an issue from an exception
   finding.** That link is a separate, presumably manual, UI-triggered
   step — matches real operations, but scenario scripts must not assume it
   happens automatically.
7. **No central clock/`now()` abstraction exists**, and the one partial
   exception (`lib/today.ts`'s `TODAY`) is applied to only 3 of the ~7
   operational-logic call sites — the other 4, including the issue
   due-date default itself, read the real system clock directly. This is
   the definitional blocker for `OperationalClock` (Section 4); the exact
   call sites needing migration are listed in Section 1.5's table.
8. **The `blueprint-demo` registry supports exactly one demo database at a
   time.** Not a blocker under the recommended architecture, but would be
   one if the simulation were instead built as a second `blueprint-demo`-
   style environment sharing that slot.
9. **The dev-only role switcher is gated purely on `NODE_ENV !==
   "production"`.** If the simulation is ever hosted anywhere, it likely
   runs its build/start scripts the same way production does
   (`NODE_ENV=production`), silently hiding the exact tool founder
   acceptance testing (Section 10) depends on. Needs its availability keyed
   off "is this the simulation instance," not solely `NODE_ENV`.
10. **`assignedUserId` (Sprint 25's real user-FK column on tasks) is not
    written by any current UI or action.** Task assignment today flows
    entirely through the legacy `assignedStaffName` free-text field,
    populated from a hardcoded mock roster (`data/tasks.ts`). Meaningful
    RA-scoped task views need this wired to real seeded users first.
11. **`Date.now()`-based ID-uniqueness salts** (~15 sites) would produce
    technically-valid-but-uninformative, or in principle colliding, IDs if
    the clock is held perfectly still while several records are created at
    the same simulated instant — minor, but a real interaction with a
    frozen virtual clock worth being aware of.

**None of the above have been fixed as part of this design pass**, per
the founder's explicit instruction. They are the concrete punch list for
whichever implementation phase gets approved next.

---

## 10. Founder acceptance testing procedure

1. Start the simulation instance (`npm run simulation:dev` or equivalent —
   naming TBD at implementation time), which boots the real, unmodified
   application UI against `db/simulation.db` with
   `OPERATIONAL_CLOCK_MODE=simulation`.
2. Reset to a chosen scenario, starting with **Perfect Summer Turn** — the
   happy path validates the full lifecycle end-to-end before any harder
   scenario is attempted.
3. Use the (simulation-aware) dev role switcher to sign in as each role in
   turn and perform that role's real responsibilities against the
   scenario:
   - **RA** — walk a checkout, perform an inspection.
   - **Operations** — review readiness, assign/monitor tasks.
   - **Supervisor** — review exceptions and escalations.
   - **Vendor Coordinator** — view and complete assigned work.
   - **Admin** — oversee configuration and the audit log.
4. Advance the operational clock (`+1 day`/`+3 days`/`+1 week`/jump to a
   named milestone) between sessions to progress the scenario's timeline
   realistically, instead of waiting on real calendar time.
5. Record observed gaps or defects per role, per scenario, against that
   scenario's written "expected beats" script (Section 6) — the concrete
   log format and location can be defined once acceptance testing actually
   begins, not in this design.
6. Repeat across all four initial scenario packs.
7. Only once all four pass acceptance does the roadmap's step 7 ("fix
   operational weaknesses found through simulation") get scoped from the
   accumulated findings — before any Command Center or operational
   intelligence work begins, per the approved roadmap ordering.

---

## 11. Testing strategy (for the simulation harness itself)

- **`simulation:selftest`** — a new self-test suite, mirroring the existing
  `blueprint:selftest`/`environment:selftest` pattern, covering: clock
  advance/reset math, scenario-fixture loading, and the path-safety guard
  correctly rejecting `db/local.db`, `db/demo.db`, and any `/var/data` path.
  Runs against a temp file via `HOUSINGOPS_TEST_SIMULATION_DB_PATH`, never
  the founder's real `db/simulation.db`.
- **Playwright e2e coverage** for the Simulation Control panel, run against
  its own isolated per-test database file — same principle already applied
  to the rest of the e2e suite.
- **CI** — extend `.github/workflows/ci.yml` to also run
  `simulation:selftest` against the existing isolated
  `/tmp/housingops-ci.db`-style temp path. No new infrastructure required;
  this is additive to the existing job.
- This all follows the permanent isolation rule already recorded in
  `docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`, extended to name
  `db/simulation.db` explicitly (Section 8 above).

---

## 12. Implementation sequence (proposed, not started)

A bounded phasing for whenever this design is approved to build — presented
so the founder can approve, reorder, or cut scope before any code is
written.

- **3a — Clock + isolation foundation.** `lib/clock.ts`
  (`OperationalClock`/`RealClock`/`SimulationClock`); migrate the Section
  1.5 call sites onto it, retiring `lib/today.ts`; `openSimulationDb` +
  `assertSafeSimulationPath` + `resolveDefaultSimulationDbPath`;
  `simulation:reset`/`simulation:seed`/`simulation:dev` scripts.
- **3b — Simulation University data.** Author the 36-unit SSU structural
  data (via the Blueprint pipeline as an authoring convenience, or a
  hand-written seed script — either is acceptable); seed the 5 staff users
  and vendor records; **fix Blocker #1** (`saveInspection`'s hardcoded
  Bayview lookup) — required before inspections work against any
  non-Bayview data, in any architecture, so it belongs at the start of
  actual implementation regardless of sequencing preferences elsewhere.
- **3c — Lifecycle completion.** Minimal, real create/update actions for
  `vendors` and `workOrders` (Blockers #3–4), scoped only as far as the
  four initial scenarios require — not a general vendor-management UI.
  Wire `assignedUserId` into real task-assignment (Blocker #10).
- **3d — Scenario system.** The scenario-fixture format; the four initial
  packs; the Simulation Control panel (reset + clock controls), guarded so
  it can never operate against production (Section 4).
- **3e — Founder acceptance pass.** Run the procedure in Section 10 across
  all four scenarios; feed findings into the roadmap's step 7 before
  Command Center/operational-intelligence work begins.

---

## 13. Success criteria

- The full lifecycle (checkout → inspection → issue → work order →
  cleaning → reinspection → readiness → final walkthrough → move-in) can
  be walked end-to-end for at least one unit, through the real UI, in each
  of the four initial scenario packs — without ever touching `db/local.db`,
  `db/demo.db`, or `/var/data`.
- The operational clock advances (`+1 day`/`+3 days`/`+1 week`/jump-to-
  milestone) and resets deterministically, with every date-dependent
  decision in the app (overdue flags, issue due dates, readiness
  staleness) correctly reflecting simulated "now," not the real wall-clock
  date.
- The founder can complete a full acceptance pass as all five roles against
  at least Perfect Summer Turn and Vendor Delay without needing direct
  database edits or engineering intervention mid-run.
- Resetting a scenario returns the simulation database to an identical,
  reproducible starting state — same seed, same clock start — every time.
- Zero incidents of simulation tooling touching a real founder database,
  verified by the same guard-function unit-test pattern already proven for
  `assertSafeDemoPath`.
- Every blocker in Section 9 is either fixed or consciously, explicitly
  deferred with a stated reason before founder acceptance testing begins in
  earnest — not silently worked around.

---

*Stopping here for founder review and approval, per instruction. No
implementation has begun.*
