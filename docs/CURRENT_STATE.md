# HousingOps — Current State

**Last updated:** September 2026 repository housekeeping / roadmap pivot,
against the `phase-2/sprint-26-real-onboarding-experiment` checkpoint
(commit `9c21950`, unmerged into `main`).

This document replaces `docs/architecture/CURRENT_STATE.md`, preserved
unchanged at an internal historical document (not included in this public release).
That file was last updated for Batch 17 (early August 2026) and predates
Sprints 18 through 26 entirely; it no longer wins over anything.

**Evidence labels used throughout:**
- **repository/CI verified** — confirmed by reading the current code or
  running its test suites during this session.
- **AI-agent verified** — confirmed directly by an AI agent via
  tool calls (test runs, browser/Playwright checks, direct DB queries)
  during a work session, not merely asserted in a prior document.
- **founder verified** — confirmed by the founder actually using the
  feature (e.g. real Sprint 26 onboarding usage).
- **live-system verified** — confirmed against the actual deployed Render
  URL. **Nothing in this document currently carries this label** — the live
  deployment was not re-checked during this housekeeping pass. Treat any
  claim about Render's live state as carried forward from earlier,
  now-archived reports (an internal historical document (not included in this public release)),
  not re-verified today.
- **planned/not yet verified** — designed or scaffolded, not yet exercised
  end to end.

---

## 1. Phase 1 — complete

The original MVP scope (verified structural inventory, Dashboard, Units,
Inspections, Issues, Tasks, Vendors, Administration, audit logging,
role-gating, evidence uploads) shipped, and the Batch 17 closeout ("Close
the Foundation": route authentication, backup/restore, AI live-key
verification, documentation corrections) addressed the one severe gap the
July strategy review found — the missing route-level auth middleware.
**repository/CI verified**: `proxy.ts` enforces session checks on every
route except `/login`, `/pilot`, `/api/health`, `/api/me`.

## 2. Current operational modules

Dashboard, Checkout, Inspections, Units, Readiness Map, Issues, Tasks,
Vendors, Administration (+ Audit Log, Blueprint Lite, University
Onboarding), AI Assistant, Pilot Guide, Feedback. **repository/CI
verified** via the route list in `app/` and the full e2e smoke sweep
(`e2e/smoke.spec.ts`) that loads every one of these pages under an
authenticated session.

Verified real inventory (Bayview Housing, the one real organization): 31
buildings, 1,496 units/rooms, across Harborview Apartments, Harborview Residence
Halls, and Crestline Village. Source of truth:
`core/inventory/import/real-inventory-template.ts`. **repository/CI
verified.**

## 3. Auth / RBAC state

Two layers, both still active and independent:
1. **Route-level middleware** (`proxy.ts`, Batch 17) — an optimistic,
   DB-free session-cookie/JWT check. Redirects pages to `/login`, returns
   JSON 401 for `/api/*`.
2. **Per-page and per-server-action checks** — `canAccessAdministration`,
   role-specific predicates in `lib/auth/permissions.ts`, and an explicit
   `getCurrentUser()` check inside every `lib/actions/*.ts` write path,
   because a Server Action is directly invocable over HTTP independent of
   which page rendered it.

Five fixed platform roles: `ra`, `operations`, `supervisor`, `admin`,
`vendor_coordinator`. **RBAC and organization-scoping are orthogonal** —
role controls *what* an action a signed-in user can perform; nothing
controls *whose* organization's rows they see (see Section 8). **repository/CI
verified**, including `e2e/administration-authorization.spec.ts`'s
direct-Server-Action-invocation regression coverage.

## 4. Render / live deployment

A Render-hosted staging deployment exists (`render.yaml`, persistent-disk
SQLite, `GET /api/health` as the health-check target). **Not independently
re-verified this session** — no live request was made to the deployed URL
during this housekeeping pass. The most recent backup on disk
(kept outside this repo, in a local off-disk-backups folder)
is a real snapshot of `/var/data/local.db` from Render, dated **2026-08-22**
— roughly two weeks stale as of this writing if it's meant to be a live
disaster-recovery backup rather than a one-time verification artifact.

## 5. AI / knowledge layer

Built across Cycle 18 (AI Evaluation Foundation) and Sprint 19/20
(Canonical Operational Knowledge Layer): a permission-aware assistant that
answers only from real, computed facts ("phrasing layer, never fact
source" — a deterministic reference is always computed first; the AI may
only rephrase it, never invent a number). A local deterministic provider
runs by default (zero cost); a real Anthropic provider is available and
was independently verified once (`docs/ai/ANTHROPIC_VERIFICATION.md`),
not re-verified this session. A 100+/131-scenario evaluation harness
(`npm run ai:eval`, `npm run ai:eval:selftest`) checks redaction,
permission-gating, and hallucination resistance. **repository/CI
verified**: `knowledge:selftest` 20/20, `ai:eval:selftest` 20/20,
`ai:eval` (local provider) 131/131 as of the Sprint 26 checkpoint.

## 6. Inspection architecture

Exception-only (Sprint 24): tapping an item flags a problem; there is no
per-item explicit Pass/Failed/Not-Applicable state anymore. Space-first
walkthrough, voice/typed notes attach to the exact space+item, a single
"confirm all reviewed" gate replaces per-item confirmation. On submit, a
deterministic-first, validated AI summary is generated (falls back to a
plain deterministic sentence if the AI response can't be validated against
the real facts). **repository/CI verified**: `inspection:selftest` 60/60,
`inspection-ux:selftest` 34/34.

## 7. Blueprint Lite

Sprint 22's deterministic ingestion pipeline: parse (ExcelJS) → normalize →
validate (ERROR/WARNING/AMBIGUITY/UNSUPPORTED/INFO findings) → compile.
Zero AI anywhere in ingestion. Writes only to an isolated `db/demo.db` file
— physically separate from the real app database, never the same file — so
a compiled demo organization can never leak into or overwrite Bayview's
data. **repository/CI verified**: `blueprint:selftest` 35/35.

## 8. Environment abstraction

Sprint 23's `OperationalRepository` interface, with a Bayview adapter
(thin wrapper over the real queries) and a Blueprint-demo adapter (reads
from the compiled demo database). `EnvironmentCapabilities` is a **fixed,
hardcoded pair of constants** (`BAYVIEW_CAPABILITIES`: every module `true`;
`DEMO_CAPABILITIES`: `inventory`/`inspections`/`readiness` `true`,
`issues`/`tasks`/`vendors`/`checkout`/`assistantFullDomain` `false`) — **not
derived from any Pill/DNA configuration**. This is the actual current state
of "module derivation": there isn't any yet. **repository/CI verified**:
`environment:selftest` 40/40, including a founder-real-`db/demo.db`
untouched-after-run regression.

## 9. Pill Kernel (Sprint 25)

Schema/domain foundation for future onboarding/runtime systems, **not** a
runtime-driving system yet in most respects (see the table in Section 10).
- `organizationId` added to `inspections`, `issues`, `tasks`,
  `checkoutRecords`, `vendors`, `workOrders`, defaulting to
  `ROOT_ORGANIZATION_ID = "org-bayview-housing"`. **Explicitly a
  temporary backward-compatibility mechanism, not a multi-tenancy model**
  — see Section 8's organization-scoping limitations below.
- Known, permanent limitation discovered by testing: SQLite refuses
  `ALTER TABLE ADD COLUMN` combining a `REFERENCES` clause with a
  non-`NULL` default, so those six columns have **no database-level
  foreign key** — enforced at the application layer only (every insert
  site sets it explicitly, verified by a source-scanning regression test).
- `taskStaffValues` (a hardcoded fake-name enum) removed in favor of a
  real `assignedUserId` reference; UI unaffected (it already sourced its
  dropdown from mock data, not the schema enum).
- Organization Identity DNA (`timezone`, `brandPrimaryColor`,
  `brandLogoUrl`) now persists on `organizations` — previously collected
  by the Blueprint workbook and silently discarded.
- Building type is explicit, validated workbook input — no more
  inferring it from whether a property's category string contains
  "residence."
- Role DNA (`role_configurations` table) is genuinely persisted now —
  previously parsed, validated, and discarded. **Explicitly not consulted
  by `lib/auth/permissions.ts`** — it's descriptive metadata, not an RBAC
  enforcement point.
- Workflow, Policy, Calendar Template, and Anchor Date DNA are **type +
  validator only** — no workbook sheet, no compiler wiring, always empty
  arrays today.
- `pill_versions` — a Draft → Validating → Approved → Active → Superseded
  lifecycle, schema and one validation function only. No activation
  service, no UI.

**repository/CI verified**: `pill:selftest` 32/32.

## 10. What's Pill-related but runtime-driving vs. genuinely inert

| Feature | Status |
|---|---|
| `organizationId` columns (6 tables) | Written correctly on every insert (verified), but **nothing reads/filters by it yet** — bookkeeping only, not yet behavior-changing. |
| Building type (`buildings.buildingType`) | **Runtime-driving** — feeds real `unitType` derivation in the compiler. |
| Role DNA (`role_configurations`) | Persisted, but **inert** — not read by `lib/auth/permissions.ts` or anywhere else at runtime. |
| Organization Identity DNA (timezone/branding) | Persisted, but **inert** — not rendered or consulted anywhere in the UI yet. |
| `EnvironmentCapabilities` | **Runtime-driving** (genuinely gates which modules an environment exposes) but **not Pill-derived** — a hardcoded constant per adapter type, independent of any Pill configuration. |
| Workflow / Policy / Calendar Template / Anchor Date DNA | **Fully inert** — type-only, no source ever populates them, nothing reads them. |
| `pill_versions` | One real "draft" row now exists (Cedar Harbor, created via Sprint 26 onboarding), but nothing transitions it out of draft or acts on it. |

## 11. Sprint 26 — onboarding experiment (checkpointed, unmerged, paused)

A three-part intake pipeline (structural workbook → operational
questionnaire → calendar intake) feeding a Draft Pill, writing only to the
isolated `db/demo.db`, explicitly built with no pre-authored test
university. **founder verified**: the founder created a real session
("University of Hyderabad"), uploaded a generated Cedar Harbor University
workbook, and submitted it. A real founder-reported defect ("Update and
Validate does not work") was found and fixed — the follow-up-questions
list wasn't refreshing after Validate/Submit; it now does, with visible
pending states.

**Current status: checkpointed, not merged, paused by explicit roadmap
pivot (this document), not abandoned.** Branch
`phase-2/sprint-26-real-onboarding-experiment`, commit `9c21950`, pushed to
`origin`, zero commits ahead/behind that checkpoint, **not merged into
`main`, no PR opened.** See `docs/ROADMAP.md` for why and what resumes it.
**repository/CI verified**: `onboarding:selftest` 54/54, plus a dedicated
e2e regression (`e2e/onboarding-validate.spec.ts`) against a real dev-mode
server matching the founder's own setup.

The onboarding pipeline never activates/compiles a founder's real answers
into a queryable environment — that step (Draft Pill → Approved → compiled
environment) was explicitly out of scope and remains **planned/not yet
verified**.

## 12. Organization-scoping limitations (current, real)

- Single real organization (`org-bayview-housing`) has ever written into
  the shared app database. A second real organization (`org-cedar-harbor-university`)
  now exists too, but only as inert Draft Pill/DNA-layer rows (Section 10)
  — zero operational rows are attributed to it.
- **No read path in `lib/queries/*` or `lib/actions/*` filters by
  `organizationId`.** This is safe today only because there is
  functionally one tenant's operational data in this database. Before a
  second real organization could ever write real operational rows here,
  every read path would need an explicit `eq(table.organizationId,
  currentOrgId)` filter — a full audit of exactly which paths need this
  was completed in Sprint 25 and is documented in
  `docs/architecture/PILL_KERNEL.md` Section 6.
- The six `organizationId` columns have no database-level foreign key
  (Section 9) — enforced at the application layer only.

## 13. Vendors / Work Orders limitations (current, real)

- **There is no server action to create or edit a vendor.** Every vendor
  row in the database exists only via the seed script
  (`db/seed/operations.ts`). The Vendors page is view-only against
  seeded/mock data.
- Work orders are derived from issues at seed time, the same way; there is
  no real vendor-coordination workflow beyond viewing.
- For any Blueprint-compiled (demo/onboarding) organization, the `vendors`,
  `tasks`, `issues`, and `checkout` modules are disabled at the
  `EnvironmentCapabilities` layer entirely (Section 8) — independent of
  the above.

## 14. Testing / evidence state (as of the Sprint 26 checkpoint)

| Suite | Result |
|---|---|
| `onboarding:selftest` | 54/54 |
| `pill:selftest` | 32/32 |
| `blueprint:selftest` | 35/35 |
| `environment:selftest` | 40/40 |
| `inspection:selftest` | 60/60 |
| `inspection-ux:selftest` | 34/34 |
| `knowledge:selftest` | 20/20 |
| `ai:eval:selftest` | 20/20 |
| `ai:eval` (local provider) | 131/131 |
| `npm run test:e2e` | 58/58 (two web servers: production-mode + dev-mode for the onboarding-specific regression) |
| `.github/workflows/ci.yml` | Runs lint + build + e2e on every push/PR against a freshly migrated and seeded database |

**AI-agent verified** — every number above was independently re-run, not
carried forward from a prior report, as part of the Sprint 26 closeout and
this housekeeping pass.

## 15. What is explicitly not production-ready

- Real multi-tenancy (Section 12) — single-org read paths, no DB-level FK
  on the new ownership columns.
- Pill/DNA runtime activation — Workflow, Policy, Calendar Template, and
  Anchor Date DNA are inert (Section 10); there is no Calendar Materializer,
  no work-generation engine, no Pill Compiler → Runtime wiring.
- A genuine onboarding-to-live-environment pipeline — a Draft Pill never
  compiles into a real, queryable environment today.
- Vendor/work-order management (Section 13) — view-only.
- A CSV or other non-XLSX Blueprint source adapter (evaluated in Sprint 26,
  deliberately not built — see `docs/architecture/ONBOARDING_EXPERIMENT.md`
  Section 12).
- Anything claiming current, re-verified live-Render status (Section 4).

## 16. Immediate new product priority (the roadmap pivot)

HousingOps is intentionally prioritizing **operational depth and
simulation validation** before further generic university
onboarding/generalization work. See `docs/ROADMAP.md` for the full
sequence — in short: preserve the current onboarding foundation as-is,
build a small controllable simulation university, add an operational
clock, run the complete summer-turn lifecycle against it with repeatable
scenario packs, have the founder acceptance-test every role across that
lifecycle, fix what the simulation finds, then move toward a real Bayview University
shadow validation and controlled pilot. Pill runtime generalization and
onboarding/product-shell work resume **after** that operational proof, not
instead of it — see `docs/VISION.md`'s pivot note for why.

## 17. Phase 3A — Operational Simulation Foundation (uncommitted, founder review pending)

The first concrete step of Section 16's pivot. **AI-agent verified** via
`npm run simulation:selftest` (40/40) plus the full existing regression
gate (lint/tsc/build, every other `*:selftest` suite, full e2e — all
unaffected); **not yet founder-verified, not yet merged into `main`.**

Built: an isolated `db/simulation.db` (same guarded-path pattern as
`db/demo.db`, extended to also refuse the demo database and any
non-"simulation"-named path); a deterministic 36-unit Simulation State
University (2 buildings, 8 floors, 6 floor plans, 120 spaces, 8 ADA units,
5 vendor categories, 6 staff accounts across all 5 roles); an
`OperationalClock` abstraction (`lib/clock.ts`) with a real-time
implementation (production, unchanged behavior) and a simulation
implementation (persisted, founder-controllable, advances/resets on
command); a `HOUSINGOPS_RUNTIME_MODE` switch with a guard against
accidental production enablement and an unmistakable visual banner when
active; and a destroy-and-reseed reset tool.

**Not yet done, by design (staged for Phase 3B):** the real app's
database connection (`db/index.ts`) is not yet wired to honor simulation
mode — Issues/Tasks/Checkout/Vendors/Inspections still only ever run
against Bayview's real data. In particular, Blocker #1 from
`docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md` (`saveInspection`'s real
path is hardcoded to Bayview's inventory, independent of which database
it's pointed at) has not been fixed — wiring the app to the simulation
database before fixing that would produce confusing, broken inspection
behavior, so it was deliberately left for the next stage. No scenario
system, no vendor/work-order mutation actions, no lifecycle automation.

Full detail, including the complete time-dependency inventory, in
`docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md`'s "Phase 3A implementation
status" section and `docs/testing/TIME_DEPENDENCY_INVENTORY.md`.

## 18. Phase 3B — Simulation-Capable Core Operations (uncommitted, founder review pending)

Makes the operational modules from Section 17 actually work in Simulation
mode, per the founder's explicit mission: "Founder can switch HousingOps
into Simulation mode and perform real operational actions against the
simulation university without touching Bayview or Blueprint demo data."
**AI-agent verified** via the expanded `npm run simulation:selftest`, a new
10-test `e2e/simulation-mode.spec.ts`, and the full existing regression
gate (lint, `tsc --noEmit`, build, every other `*:selftest` suite, the full
62-test e2e suite including all 52 pre-existing tests — all pass);
**not yet founder-verified, not yet merged into `main`.**

**Architectural change from Phase 3A:** `lib/runtime.ts`'s process-wide
`HOUSINGOPS_RUNTIME_MODE` switch was retired. Simulation is now a
per-request, cookie-selected runtime living in the same process as
Bayview — a new `EnvironmentType` (`lib/environment/simulation/registry.ts`)
plus a new write-side counterpart to `OperationalRepository`,
`withOperationalContext()` (`lib/environment/operationalDb.ts`), which
resolves `{db, organizationId, clock, environmentType}` per request. This
was necessary so one running process can serve concurrent Bayview and
Simulation sessions and so an Admin can switch at runtime, as the work
order required — see `SIMULATION_ENVIRONMENT_DESIGN.md`'s Phase 3B section
for the full reasoning and the resulting deviation from that design's
originally-recommended separate-process architecture.

Built: Blocker #1 fixed (`saveInspection` now resolves building/unit from
whichever database is active, never Bayview's hardcoded inventory, never
defaulting to `ROOT_ORGANIZATION_ID` in Simulation); Checkout/Issues/Tasks
each individually made environment-aware for create/read/update
(simulation-scoped, Bayview behavior unchanged); a real vendor/work-order
write path (create-from-issue → schedule → accept/start →
complete/rework-required → cancel, plus vendor reassignment) where
previously none existed for any environment; issue due dates now compute
from the per-request `OperationalClock` instead of the real wall clock; a
visible cyan "SIMULATION" banner and switcher/account-panel indicators,
Admin-only, disabled by default via `SIMULATION_MODE_ENABLED`.

**Important distinction: components being capable is not the same claim as
the lifecycle being proven.** Each module above was verified independently
(its own e2e coverage, its own selftest checks) writing correctly into
Simulation in isolation. No one has yet walked a single unit through the
*connected* sequence — checkout → inspection → issue → work order →
reinspection → readiness → final walkthrough — as one continuous,
founder-run pass inside Simulation. See `docs/ROADMAP.md` step 4, corrected
in this same closeout pass to say exactly this instead of implying the
lifecycle itself was demonstrated.

**Not yet done, by design (out of this phase's explicit scope):** scenario
packs, the Simulation Control panel's clock/reset UI (a CLI-level
`simulation:reset` exists; no in-app button), Command Center, operational
intelligence, Pill/onboarding resumption, redesigning the fixed 7-day issue
due-date policy, redesigning the checkout workflow, and staffing
optimization for tasks.

**Pre-existing local e2e database-pollution risk — found during this
phase's own closeout, and fixed before commit (not merely documented):**
local (non-CI) `npm run test:e2e` runs previously had no `DATABASE_URL`
override in `playwright.config.ts`'s `webServer`, unlike CI — so a locally
run e2e suite wrote real checkout/issue rows into the founder's actual
`db/local.db` on every run, going back weeks. `docs/testing/
E2E_LOCAL_DB_POLLUTION_INVENTORY.md` is the full forensic inventory of what
was found (22 rows across `checkout_records`/`issues`, high confidence;
`db/local.db` was **not** cleaned up — that's a separate, founder-reviewed
decision, not part of this fix). The isolation gap itself is closed:
`lib/testing/protectedDatabasePaths.ts` plus `playwright.config.ts`'s
`globalSetup`/`globalTeardown` now generate, guard, and clean up a
brand-new isolated temporary database for every local e2e run automatically
— see `docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`'s updated
isolation-rule section for the resolved failure mode.

Full detail in `docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md`'s "Phase 3B
implementation status" section and the updated
`docs/testing/TIME_DEPENDENCY_INVENTORY.md`.
