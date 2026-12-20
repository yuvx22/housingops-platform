# Historical Local E2E Database Pollution — Inventory (for founder review)

*Compiled during Phase 3B closeout (`phase-3/simulation-capable-core-operations`),
2026-09-07. Read-only investigation of the founder's real `db/local.db` —
no rows were modified or deleted while producing this report, and none are
deleted by the isolation fix that accompanies it (see
`SIMULATION_ENVIRONMENT_DESIGN.md` / `TIME_DEPENDENCY_INVENTORY.md` for the
fix itself). This document is the record of what was found; cleanup, if the
founder wants it, is a separate, explicit, future action.*

## Root cause (see the fix's own write-up for full detail)

`playwright.config.ts`'s `webServer` had no `DATABASE_URL` override for
local runs, and `db/index.ts` defaults to `./db/local.db` when
`DATABASE_URL` is unset. Every local `npm run test:e2e` run that didn't
have `DATABASE_URL` manually exported first — the normal, unadorned way to
run the command — wrote real rows into the founder's actual database.
`reuseExistingServer: true` (local, pre-fix) compounded this: even a
correctly-configured override could have been silently bypassed if a
server was already listening on port 3000 from a separate `npm run dev` or
`npm run start`.

## Method

Every table with a `created_at` timestamp was grouped by date. `2026-07-21`
/ `2026-07-22` (126 checkouts, 36 issues, 18 tasks, 75 inspections, 11 work
orders) is the original `db:seed` baseline — proportioned exactly like
`db/seed/operations.ts`'s known seed volumes, and is not pollution. Every
other date is a small, isolated cluster (1–4 rows) with a distinct
behavioral signature, examined individually below.

## Findings

### 1. `checkout_records` — 11 rows, high confidence: automated e2e pollution

| id | created_at |
|---|---|
| `checkout-harborview-apartments-building-0-unit-0-001-1785788654801` | 2026-08-03 20:24:14 |
| `checkout-harborview-apartments-building-0-unit-0-001-1785864718017` | 2026-08-04 17:31:58 |
| `checkout-harborview-apartments-building-0-unit-0-001-1787378733871` | 2026-08-22 06:05:33 |
| `checkout-harborview-apartments-building-0-unit-0-001-1787378915622` | 2026-08-22 06:08:35 |
| `checkout-harborview-apartments-building-0-unit-0-001-1787378954304` | 2026-08-22 06:09:14 |
| `checkout-harborview-apartments-building-0-unit-0-001-1787381138625` | 2026-08-22 06:45:38 |
| `checkout-harborview-apartments-building-0-unit-0-001-1787599742528` | 2026-08-24 19:29:02 |
| `checkout-harborview-apartments-building-0-unit-0-001-1788571331526` | 2026-09-05 01:22:11 |
| `checkout-harborview-apartments-building-0-unit-0-001-1788806243940` | 2026-09-07 18:37:23 |
| `checkout-harborview-apartments-building-0-unit-0-001-1788806774886` | 2026-09-07 18:46:14 |
| `checkout-harborview-apartments-building-0-unit-0-001-1788821060145` | 2026-09-07 22:44:20 |

**Identifying characteristics:** every row targets the exact same unit
(`harborview-apartments-building-0-unit-0-001`), same `space_name` ("Living
Room"), same `key_status` ("Not Returned"), empty `notes`, and
`logged_by_user_id: user-ra`. This is byte-for-byte what
`e2e/checkout.spec.ts`'s "records a checkout for a verified unit" test
produces: it logs in as `ra@housingops.dev` and always selects
`{index: 1}` for Location/Building/Unit/Key status — deterministic given a
fixed seed, so every run (automated or not) produces an identical row,
differing only in timestamp/id. 11 distinct timestamps = 11 distinct local
`npm run test:e2e` invocations.

**Earliest:** 2026-08-03 20:24:14. **Latest:** 2026-09-07 22:44:20.
**Confidence: high.**

### 2. `issues` — 11 rows, high confidence: automated e2e pollution

| id | created_at |
|---|---|
| `issue-harborview-apartments-building-1-unit-1-117-1785788656371` | 2026-08-03 20:24:16 |
| `issue-harborview-apartments-building-1-unit-1-117-1785864719858` | 2026-08-04 17:31:59 |
| `issue-harborview-apartments-building-1-unit-1-117-1787378736254` | 2026-08-22 06:05:36 |
| `issue-harborview-apartments-building-1-unit-1-117-1787378919154` | 2026-08-22 06:08:39 |
| `issue-harborview-apartments-building-1-unit-1-117-1787378956795` | 2026-08-22 06:09:16 |
| `issue-harborview-apartments-building-1-unit-1-117-1787381142166` | 2026-08-22 06:45:42 |
| `issue-harborview-apartments-building-1-unit-1-117-1787599744450` | 2026-08-24 19:29:04 |
| `issue-harborview-apartments-building-1-unit-1-117-1788571334494` | 2026-09-05 01:22:14 |
| `issue-harborview-apartments-building-1-unit-1-117-1788806246749` | 2026-09-07 18:37:26 |
| `issue-harborview-apartments-building-1-unit-1-117-1788806778331` | 2026-09-07 18:46:18 |
| `issue-harborview-apartments-building-1-unit-1-117-1788821062078` | 2026-09-07 22:44:22 |

**Identifying characteristics:** every row has the identical title
"Bedroom A — A condition check", same unit
(`harborview-apartments-building-1-unit-1-117`), category "Paint", priority
"Urgent", description "A needs supervisor follow-up.", and
`reported_by_user_id: user-ra`. Matches `e2e/inspection-log-issue.spec.ts`,
which navigates to a fixed inspection finding and auto-fills the issue
title from it — deterministic given the same seed. Each issue's timestamp
is 2–3 seconds after its paired checkout row on the same date, meaning
these two specs ran in the same suite invocation, in the same worker batch
— **the 11 dates above correspond to 11 separate local `npm run test:e2e`
runs**, not 22 independent events.

**Earliest:** 2026-08-03 20:24:16. **Latest:** 2026-09-07 22:44:22.
**Confidence: high.**

### 3. `inspections` — 2 rows, low confidence as e2e pollution / high confidence as legitimate manual QA

| id | created_at |
|---|---|
| `inspection-harborview-apartments-building-0-unit-0-004-1788052583237` | 2026-08-30 01:16:23 |
| `inspection-harborview-apartments-building-0-unit-0-001-1788054167670` | 2026-08-30 01:42:47 |

**Identifying characteristics:** each is backed by dozens of `audit_logs`
`draft_saved` rows (103 that day total) spaced 2–8 seconds apart over
roughly 26–29 minutes, item-count incrementing gradually
(0/24 → 24/24) before a final `submitted` entry — the autosave signature of
a **human typing through the inspection form in a browser**, not a
Playwright script (which fills and submits in well under a second). Actors
are `user-supervisor` then `user-admin`, both real seeded demo accounts.
This matches the project's own documented manual-QA convention ("Executed
live against the running dev server", an internal historical document (not included in this public release)),
not the checkout/issues pattern above.

**Confidence this is automated e2e pollution: low. Confidence this is
ordinary, expected manual dev-server QA activity: high.** Included here
for completeness and transparency, not as part of the isolation-hazard
finding — this table is flagged only so it isn't mistaken for something
missed later.

### 4. `tasks` — 0 pollution rows found

All 18 `tasks` rows date to the 2026-07-21 seed baseline. No local e2e run
has ever written a Task into `db/local.db` — the existing e2e suite never
exercised task creation against Bayview's real database before this
phase's own `e2e/simulation-mode.spec.ts` (which targets the isolated
simulation database, not `db/local.db`).

### 5. `audit_logs` / `work_orders` — collateral, not independent findings

`audit_logs` counts move in lockstep with the checkout/issue clusters above
(each write logs one audit row) plus the much larger 08-30 manual-QA
cluster (§3). `work_orders`' 11 rows are entirely the 07-21 seed baseline —
no pollution.

## Summary table

| Table | Pollution rows | Earliest | Latest | Confidence |
|---|---|---|---|---|
| `checkout_records` | 11 | 2026-08-03 | 2026-09-07 | High |
| `issues` | 11 | 2026-08-03 | 2026-09-07 | High |
| `inspections` | 2 | 2026-08-30 | 2026-08-30 | Low (likely legitimate manual QA, not e2e) |
| `tasks` | 0 | — | — | N/A |

## An honest note on attribution

This engineering engagement's own work on Phase 3A/3B spanned roughly
2026-08-26 through 2026-09-07. The 2026-08-30, 2026-09-05, and 2026-09-07
dates fall inside that window, and this session's own early local e2e runs
— before the isolation hazard described above was identified and
explicitly worked around with a manual `DATABASE_URL` override — cannot be
ruled out as a contributor to some of those rows. The 2026-08-03,
2026-08-04, 2026-08-22, and 2026-08-24 dates predate this engagement's
known start and most likely come from earlier development/QA cycles, not
this work.

## Disposition

**No rows have been deleted.** Per instruction, this phase does not
destructively clean `db/local.db`. If the founder wants these 22
identified rows (11 checkouts + 11 issues, §1–2) removed, that should be a
separate, explicit, reviewed action — this report exists so that decision
can be made with full information, not a guess.
