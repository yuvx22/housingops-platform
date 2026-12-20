# Architecture — Pill Kernel Foundation (Sprint 25)

This document records what Sprint 25 actually built, in the same
repository/CI-verified discipline as `CURRENT_STATE.md`: every claim below
was either re-run against the real repo during this sprint or is explicitly
marked as not yet verified. It supersedes nothing in `docs/VISION.md`'s
canonical four-layer model (Pill/DNA, Calendar Instance, Operational State,
AI) — it's the implementation record underneath that model's first layer.

Sprint 25's mandate was narrow and explicit: build the schema/domain
**kernel** future onboarding, Timeline, and runtime systems will need. It
did **not** build the onboarding wizard, the Timeline UI, the 3D DNA
interface, or a real customer-style onboarding experiment. Anything below
described as "type-only" or "foundation" means exactly that — a validated,
persistable shape exists; nothing yet reads or activates it at runtime.

## 1. Organization ownership (repository/CI verified)

`organizationId` was added to six previously org-less operational tables:
`inspections`, `issues`, `tasks`, `checkoutRecords`, `vendors`,
`workOrders` (`db/schema.ts`). `inspectionItems` deliberately did **not**
get a direct column — it stays transitively scoped via `inspectionId` ->
`inspections.organizationId`, matching the codebase's existing precedent
(`spaces`, `floorPlanSpaceTemplates` are also scoped transitively, not
denormalized).

**This is not multi-tenancy.** It is ownership plumbing with a single,
deterministic backfill target: `ROOT_ORGANIZATION_ID = "org-bayview-housing"`
(`db/schema.ts`), the one real organization that has ever written into this
physical database. Every write site across `lib/actions/{inspections,
issues,tasks,checkout,ai-suggestions}.ts` and every seed script now sets
this explicitly rather than relying on the column default.

**`ROOT_ORGANIZATION_ID` is a TEMPORARY BACKWARD-COMPATIBILITY MECHANISM
ONLY — it must never be treated as the future multi-organization ownership
model.** It exists solely so six previously org-less tables could gain a
`NOT NULL organizationId` column in one additive migration without a
destructive rewrite. Confirmed (founder-review closeout, post-approval
recheck) that every current write path for `inspections`, `issues`,
`tasks`, `checkoutRecords`, `vendors`, and `workOrders` sets
`organizationId` explicitly — none rely on the column default. This is now
a permanent regression tripwire, not a one-time audit:
`npm run pill:selftest`'s "no write path relies on the DB default" section
(`lib/blueprint/__tests__/pillKernelRun.ts`) source-scans each known
write-path file and fails if the explicit `organizationId:` assignment
count at any of the 7 sites ever drops — deliberately a static/source check
rather than a behavioral one, because the default's value is identical to
what every write path already sets explicitly, so a runtime assertion
alone could never distinguish "set on purpose" from "silently defaulted."

**Future migration requirement:** once an organization-aware
runtime/request context exists (real multi-tenancy), a write with missing
organization context must **fail safely** (reject the write) rather than
silently falling back to Bayview via this default. At that point
`ROOT_ORGANIZATION_ID` must be removed/replaced with a hard-required value
with no fallback, before any second real organization is ever allowed to
write into this same physical database.

**Foreign-key debt (known limitation, discovered by testing, not by
inspection):** SQLite's `ALTER TABLE ADD COLUMN` refuses a column that
combines a `REFERENCES` clause with a non-`NULL` default (`Cannot add a
REFERENCES column with non-NULL default value`). The only way to add a
real FK to an existing populated table in SQLite is the destructive
rebuild-and-copy procedure — exactly what this sprint's "no destructive
rewrite" constraint ruled out, and this closeout re-confirms that decision
stands: **no table rebuild was performed.** The six new `organizationId`
columns therefore have **no database-level foreign key** and are enforced
only at the application layer (every insert site sets a valid id; see the
query/auth audit in Section 6 for what that does and doesn't cover). This
is temporary technical debt, tracked explicitly, to be addressed once
organization-scoped runtime (real multi-tenancy) or a future database
migration makes a safe table rebuild possible — not an oversight, and not
something to be fixed opportunistically outside that context.

**Migration:** `db/migrations/0005_robust_james_howlett.sql`, purely
additive (`CREATE TABLE` x2, `ALTER TABLE ADD COLUMN` x11, zero drops).
Verified by:
- Applying it to a scratch copy of `db/local.db` (not the live file) —
  `PRAGMA integrity_check` = `ok`, `PRAGMA foreign_key_check` = clean,
  pre/post row counts identical on all six tables (77/50/18/137/8/11),
  zero `NULL` ownership on any row.
- Then applying it for real to the actual local dev `db/local.db` (not
  Render, not production) with the same verification repeated.
- Render/production was never touched.

## 2. Task assignee model (repository/CI verified)

Removed the hardcoded `taskStaffValues` enum array (a fixed list of fake
staff names baked into the schema). `assignedStaffName` is now a plain
`text` column (`"Unassigned"` default); a new nullable `assignedUserId`
column (`references users.id`) was added alongside it as the real
reference-model foundation. "Unassigned" is represented structurally (a
literal default string, matched by the domain, not a fake person's name).
No UI changes were required — the actual dropdowns
(`components/tasks/NewTaskForm.tsx`, `TasksWorkspace.tsx`) already sourced
options from `data/tasks.ts`'s separate mock array, not the DB enum. This
is explicitly not a staffing scheduler.

## 3. Organization Identity DNA (repository/CI verified)

`organizations` gained `timezone`, `brandPrimaryColor`, `brandLogoUrl`
(all nullable). The Blueprint Organization sheet has collected these since
Sprint 22 (`lib/blueprint/workbookSchema.ts`) but `compileBlueprint()`
silently discarded them — closed in `lib/blueprint/compiler.ts`'s
organization insert/update block. No theming system or logo-rendering
pipeline was built; this is storage only.

## 4. Explicit building type (repository/CI verified)

Removed the heuristic in `lib/blueprint/compiler.ts` that inferred a
building's type by checking whether its parent property's free-text
`category` string contained `"residence"`. `building_type` is now a
required workbook column (`lib/blueprint/workbookSchema.ts`), validated in
`lib/blueprint/build.ts` (`INVALID_BUILDING_TYPE` ERROR on missing/invalid
value against `apartment | residence_hall | crestline`), and the compiler
reads `building.buildingType` directly. Both fixtures
(`abcUniversity.ts`, `brokenExample.ts`) were updated with valid values;
`npm run blueprint:selftest` (35/35) passes with the new field required.

## 5. Widened Pill/Blueprint model (repository/CI verified, type-only except Role DNA)

`lib/blueprint/types.ts` additively widened the canonical `Blueprint` type
with five new DNA categories. All are wired into the real
parse -> validate pipeline (`lib/blueprint/build.ts` calls each validator
in `lib/blueprint/dnaValidation.ts` over the corresponding array), so
nothing here is floating/untested code — but only Role DNA has a workbook
sheet or is persisted anywhere.

| DNA category | Status | Persisted? | Workbook sheet? |
|---|---|---|---|
| Role DNA (`BlueprintRoleConfig`) | Evolved from decorative to real | Yes — `role_configurations` table | Yes — `Roles` sheet gained `display_label` |
| Workflow DNA (`BlueprintWorkflow`) | Type + validator only | No | No |
| Policy DNA (`BlueprintPolicy`) | Type + validator only | No | No |
| Calendar Template DNA (`BlueprintCalendarMilestone`) | Type + validator only | No | No |
| Anchor Dates (`BlueprintAnchorDate`) | Type + validator only | No | No |

Role DNA specifically got real persistence because the work order singled
it out: the Roles sheet was "parsed, validated, and then never read
anywhere except a dry-run row count" — the permanent invariant this sprint
establishes is that **parsed and validated canonical Pill configuration
must either be persisted, explicitly marked unsupported, or rejected — it
must not simply disappear.** `roleKey` still maps onto one of the five
fixed platform RBAC roles (`db/schema.ts`'s `roleKeys`); `displayLabel` is
purely a per-institution UI relabeling, independent of the permission
grant. `lib/auth/permissions.ts` was **not** touched — RBAC enforcement is
unchanged.

Workflow/Policy/Calendar/Anchor DNA are deliberately type-only this
sprint, per explicit instruction ("Start bounded. Do NOT create a generic
BPMN engine," "Do not materialize calendars yet," "avoid adding huge
policy/workflow spreadsheets"). Their validators
(`validateWorkflowDNA`, `validatePolicyDNA`, `validateCalendarDNA`,
including full DFS-based dependency-cycle detection) are real and tested
against synthetic inputs in `lib/blueprint/__tests__/run.ts`, but no
workbook sheet feeds them and the compiler never writes them anywhere yet
— that is intake/persistence work for a future sprint.

## 6. Query/auth organization-scope audit (repository/CI verified)

Full audit performed against the live repository (file:line citations for
every read path across `lib/queries/*.ts`, `lib/actions/*.ts`,
`lib/environment/demo/repository.ts`, `lib/auth/permissions.ts`).

**Finding:** every write site now correctly attributes `organizationId`.
**No read path filters by `organizationId`.** This is safe today only
because Bayview is the sole organization ever written into the shared app
database — `db.select()...from(table)` with no organization filter cannot
leak between tenants when there is only one tenant. The demo environment's
isolation holds for a different reason entirely: it's a **physically
separate SQLite file** (`db/demo.db`, via `withDemoDb()`), not a column
filter — most demo reads don't filter by `organizationId` either, and
don't need to, for the same reason.

`lib/auth/permissions.ts` (23 lines) has zero concept of organization
scoping. RBAC and org-scoping are fully orthogonal today: role controls
*what* an action a user can perform, nothing controls *whose*
organization's rows they see. This is an intentional, explicitly scoped
gap — closing it is real multi-tenancy work, out of bounds for this
sprint.

**Before any second real organization writes into this shared database,**
every read path enumerated in the audit needs an explicit
`eq(table.organizationId, currentOrgId)` filter (or a request-scoped query
wrapper). This list is the actual to-do for that future sprint, not a
vague warning.

## 7. Pill configuration version/status foundation (repository/CI verified, foundation only)

New `pillVersions` table (`db/schema.ts`): `id, organizationId,
versionNumber, status, sourceWorkbook, createdByUserId, approvedByUserId,
approvedAt, activatedAt, supersededAt, createdAt`. Status lifecycle is
`draft -> validating -> rejected | approved -> active -> superseded`.
`validatePillVersionStatus` (`lib/blueprint/dnaValidation.ts`) enforces
which timestamp fields must/must not be set for each status
(`MALFORMED_VERSION_STATUS` finding) and is unit-tested. No
version-creation service, activation flow, or UI exists — this is schema
and one pure validation function only, per "we do not need a complete
Configuration Studio or activation service yet."

`blueprintProvenance` gained a nullable `pillVersionId` FK (this one *does*
have a real DB-level FK, since it was added to a table that had zero rows
at ALTER time in every environment tested — the REFERENCES-plus-default
restriction in Section 1 only bites when the target table already has
rows and the new column needs a non-NULL default).

## 8. Module-derivation contract (documented; capabilities.ts unchanged)

`lib/environment/capabilities.ts` defines `BAYVIEW_CAPABILITIES` (every
module `true`) and `DEMO_CAPABILITIES` (`issues/tasks/vendors/checkout/
assistantFullDomain: false`) as two **hand-written, hardcoded constants** —
not derived from any Pill/DNA configuration. This is the actual current
state of "module derivation": there isn't any. A given environment's
available modules are a fixed property of *which adapter* it uses
(Bayview vs. Blueprint-demo), not of anything a Pill configuration
declares.

The work order explicitly separated two future concepts this sprint does
not build: (a) **product/commercial entitlement** — which modules an
institution's contract includes — versus (b) **operational workflow
configuration** — how an enabled module actually behaves for that
institution (Workflow/Policy DNA from Section 5). Neither is wired to
`EnvironmentCapabilities` yet. The contract for a future sprint: module
*availability* should eventually be computed from an organization's
Pill/entitlement record (not hardcoded per adapter type), while Workflow
DNA configures *behavior within* an already-available module. Sprint 25
deliberately did not attempt this rewire — `EnvironmentCapabilities`
remains exactly as it was, since replacing it is not "small and safe."

## 9. Readiness policy foundation (documented; units.ts unchanged)

`lib/queries/units.ts` computes unit readiness via a fully hardcoded
formula: a base score per `UnitReadinessStatus`
(`Ready: 100, "Provisionally Ready": 88, "Needs Work": 56,
"Reinspection Required": 70, "Not Inspected": 18`) minus `4 *
openIssueCount`, clamped at 0. None of these numbers, nor the
Ready/Provisionally-Ready/Needs-Work status thresholds themselves, come
from configuration — they are literal constants in application code,
identical for every institution.

Policy DNA (Section 5) is the typed shape a future sprint would use to
make this configurable (`BlueprintPolicy` with `policyType: "readiness"`
and a typed `rules` bag), but no wiring from `roleConfigurations`/policy
records into `lib/queries/units.ts` exists yet, and none should be added
without a real customer requiring a different formula — the work order
was explicit that a risky full readiness-engine rewrite was out of scope
unless required for organization scoping, which it is not. This section
exists so the eventual policy-wiring sprint starts from an accurate
description of the current formula rather than rediscovering it.

## 10. What Sprint 25 explicitly did not build

Per the work order's DO-NOT-BUILD list, still true as of this sprint:
onboarding wizard, genuine onboarding experiment, Pill Compiler runtime
wiring beyond the existing Blueprint compile pipeline, Timeline calendar
UI, calendar materialization/event-generation engine, AI document
ingestion, 2D Studio, 3D DNA interface, real multi-tenant auth, billing,
student portal, new speech provider, generic workflow/BPMN engine.

## 11. Verification run this sprint

- `npx tsc --noEmit -p tsconfig.json` — clean.
- `npm run lint` — clean.
- `npm run blueprint:selftest` — 35/35.
- `npm run environment:selftest` — 40/40 (including the founder's real
  `db/demo.db` untouched-after-run check).
- `npm run inspection:selftest` — 60/60.
- `npm run inspection-ux:selftest` — 34/34.
- `npm run pill:selftest` — 32/32 (25 original + 7 new write-path tripwire
  checks added at founder-review closeout, Section 12).
- `npm run knowledge:selftest` — 20/20.
- `npm run ai:eval:selftest` — 20/20.
- `npm run ai:eval` (local provider, zero cost) — 131/131.
- `npm run build` — succeeds.
- `npm run test:e2e` — 52/52, run against an isolated CI-style database
  matching `.github/workflows/ci.yml` exactly.
- `git diff --check` — clean (no whitespace errors, no conflict markers).
- Migration tested against a scratch copy of `db/local.db` before being
  applied to the real local dev database; Render/production untouched.

## 12. Founder-review closeout: ownership-safety re-check (post-approval)

After founder approval, one bounded re-check was performed before commit —
no feature work, no schema change:

- Re-verified (not just re-asserted) that every current insert path for the
  six organization-owned tables sets `organizationId` explicitly: all 13
  call sites across `lib/actions/{inspections,issues,tasks,checkout,
  ai-suggestions}.ts` and `db/seed/{operations,checkout}.ts` were read
  directly and confirmed.
- Turned that one-time audit into a permanent regression tripwire:
  `npm run pill:selftest` gained a "no write path relies on the DB default"
  section that source-scans each of the 7 known write-path files and fails
  if the explicit `organizationId:` count at any site drops. Verified the
  tripwire actually fires (temporarily deleted one assignment, confirmed
  the test failed with the expected message, restored the file, confirmed
  32/32 passes again) rather than trusting it unverified.
- Strengthened the `ROOT_ORGANIZATION_ID` comment in `db/schema.ts` and
  Section 1 above to state explicitly, in the founder's own terms: this
  default is a **temporary backward-compatibility mechanism only**, not the
  future multi-organization ownership model; once organization-aware
  runtime/request context exists, missing organization context must **fail
  safely** rather than silently default to Bayview; and the default must
  eventually be removed/replaced.
- Re-confirmed the foreign-key debt decision stands as documented in
  Section 1 — no table rebuild was performed, the gap remains explicit,
  temporary technical debt.
- No changes to Workflow DNA, Policy DNA, Role DNA architecture, Calendar
  DNA, module derivation, readiness behavior, or UI.
- `npx drizzle-kit generate` confirmed the comment-only `db/schema.ts` edits
  produced **zero** SQL diff ("No schema changes, nothing to migrate").
