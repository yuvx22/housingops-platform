# Time Dependency Inventory

*Originally compiled for Phase 3A (`phase-3/operational-simulation-foundation`);
updated for Phase 3B (`phase-3/simulation-capable-core-operations`) — see the
"Migrated onto `OperationalClock` in Phase 3B" section below for what moved
since. A complete,
repo-wide catalog of every direct system-time read in the application
(`new Date()`, `Date.now()`), classified by whether it should ever route
through `lib/clock.ts`'s `OperationalClock`, must stay on the real wall
clock regardless of simulation mode, or is unrelated to operational time
entirely. Compiled by grepping `lib/`, `app/`, `db/`, `components/`,
`data/`, and `scripts/` (excluding `__tests__/` and `e2e/`) for every call
site, then reading each one in context — not inferred from naming alone.*

**Why this exists:** the founder's explicit instruction for this phase was
to migrate only the minimal set of call sites needed to prove
`OperationalClock` works, and to otherwise document — not touch — every
other direct time read, with a hard rule that security/session/
infrastructure timestamps must never automatically become simulated time.
This document is that catalog, and the reason each classification was
made.

## Migrated onto `OperationalClock` in Phase 3A

These five read-only call sites now call `getOperationalClock().today()`
instead of a raw `new Date()` or the static `lib/today.ts` constant. All
five are pure reads (an overdue check, a "what day is it" default) — none
of them write new operational data, so migrating them changes what a
question is answered against, never what gets persisted. In production
mode `OperationalClock` returns the exact same value `new Date()` always
did, so this is a zero-behavior-change refactor for Bayview today, and
becomes simulation-aware the moment `HOUSINGOPS_RUNTIME_MODE=simulation` is
set for a process.

| Site | What it decides |
|---|---|
| `app/page.tsx` | Dashboard's "today" reference, used for overdue-issue/tasks-due-soon calculations |
| `lib/reports/daily-summary.ts` | Default `date` parameter for the daily readiness summary |
| `lib/assistant/knowledge/tools/tasks.ts` | The Assistant's "which tasks are overdue" answer |
| `lib/queries/issues.ts` (`getIssueDetail`) | Whether a single issue's detail view marks it overdue |
| `lib/queries/tasks.ts` (`getTaskDetail`) | Whether a single task's detail view marks it overdue |

This migration also fixes a real, pre-existing inconsistency: before this
phase, `lib/queries/issues.ts`/`tasks.ts`'s detail-view overdue checks used
a raw `new Date()`, while the dashboard, the Assistant, and the daily
summary used the static `lib/today.ts` constant — meaning the app could
already disagree with itself about what day it was. All five now agree,
via one shared abstraction.

`lib/today.ts` itself was **not** deleted — see the "must use
OperationalClock (not yet migrated)" section below for why its remaining
consumers are client components that can't call a server-only,
database-backed clock directly.

## Migrated onto `OperationalClock` in Phase 3B

- `lib/actions/issues.ts` (`createIssue`) — a newly created issue's
  `dueDate` now computes from `clock.now()` (7 days added), where `clock`
  is resolved per-request by `withOperationalContext` via
  `getOperationalClock(environmentType)`. For Bayview this is
  behaviorally identical to the previous `new Date()` (Bayview's clock is
  `RealClock`); for Simulation, due dates now correctly compute against the
  simulated instant rather than the real wall-clock date. The fixed 7-day
  policy itself is unchanged — only which clock it reads from moved. This
  closes the specific gap called out in Phase 3A's blocker list (Section 9
  item 7) for this one call site; the other write-path defaults below were
  deliberately left as-is.

Also of note: `getOperationalClock()`'s signature itself changed —
Phase 3A's version read a process-wide `HOUSINGOPS_RUNTIME_MODE` env var
(`lib/runtime.ts`, now retired); Phase 3B's version takes an explicit
`environmentType` parameter resolved per-request from the same cookie the
rest of the environment-selection system already uses. This was required
because a single Next.js process now serves both Bayview and Simulation
requests concurrently — a process-global clock mode can't represent that.

## Must use `OperationalClock` (not yet migrated — deferred, not forgotten)

Real operational decisions that should eventually respect simulated time,
left untouched because migrating them changes what gets **written**, not
just read — each needs its own verification pass, which is exactly the
kind of "huge blind replacement" both phases were told not to do.

| Site | What it decides | Why deferred |
|---|---|---|
| `lib/actions/ai-suggestions.ts:269` | An AI-suggested issue's `dueDate` defaults to now + 7 days | Write-path default; AI-suggestion flow is not simulation-aware at all yet (out of Phase 3B's scope — not one of the six modules named in the work order) |
| `lib/actions/ai-suggestions.ts:312` | An AI-suggested task's `dueDate` defaults to now + 3 days | Same |
| `lib/actions/inspections.ts:163` and `:317` | A new inspection's `scheduledDate` falls back to "today" if none is supplied | Write-path default; still reads `new Date()` directly even after Blocker #1's fix — the inspection module's own scheduling default was not in scope for the clock migration this phase, only its Bayview-hardcoding was fixed |
| `components/checkout/NewCheckoutForm.tsx` (via `lib/today.ts`) | A new checkout record's date-picker default | Client Component; cannot call the server-only `OperationalClock` without a prop threaded down from a server-rendered parent |
| `components/inspections/NewInspectionForm.tsx` (via `lib/today.ts`) | A new inspection's date-picker default | Same |

## Legitimately real wall-clock time — must never automatically simulate

Per the founder's explicit instruction, these stay on the real system clock
**even while the rest of the application is running in simulation mode.**
Two categories:

**Security and system behavior** — correctness or safety would be
compromised if these ever followed simulated time:

| Site | Why it must stay real |
|---|---|
| `lib/auth/session.ts:40` (`expiresAt = new Date(Date.now() + SESSION_DURATION_MS)`) | Session expiry is a security control; a session must expire after real elapsed time regardless of what operational date the simulation displays |
| `lib/ai/rateLimiter.ts:10` | Rate limiting protects real API cost/abuse and must track real elapsed time |
| `lib/actions/blueprint.ts:56,112` (`analyzedBlueprints` TTL cache) | An in-memory cache expiry is infrastructure behavior, not operational data |

**Audit/bookkeeping timestamps** — record when a real action actually
happened; simulating them would falsify the audit trail, not enhance it:

- Every `updatedAt`/`resolvedAt` write in `lib/actions/checkout.ts`,
  `tasks.ts`, `issues.ts`, `inventory-admin.ts`, `inspections.ts` (roughly
  20 call sites) — "when was this row actually written," not an
  operational decision.
- `generatedAt` fields in `lib/reports/daily-summary.ts`,
  `inspection-summary.ts`, `building-readiness.ts`, `inventory-audit.ts`,
  and their corresponding PDF documents' `new Date(data.generatedAt)`
  display formatting (these parse an already-computed field for display —
  not a fresh "now" read at all) — "when was this report generated."
- `lib/blueprint/templateGenerator.ts:91,114` (`workbook.created = new
  Date()`) — an Excel file's own "created" metadata.
- `scripts/backup.ts`, `scripts/verify-anthropic.ts`,
  `scripts/evaluate-ai.ts` — real backup filenames, real API latency
  measurements, real evaluation run IDs. Operator tooling that measures
  real elapsed time against real external services; simulation mode has no
  bearing on any of it.

## Unrelated to operational simulation

Not time-telling at all — flagged here only so a future pass doesn't
re-investigate them under the mistaken impression they were missed.

- **`Date.now()` as an ID-uniqueness salt** (~20 sites across
  `lib/actions/*.ts`, `db/seed/inventory.ts`) — e.g. `issue-${unit.id}-${Date.now()}`.
  Their role is entropy, not a time value; nothing reads the timestamp
  back out of the ID. Minor, purely theoretical note: if the simulation
  clock is ever held perfectly still while a scenario script creates
  several records in the same tick, these salts stop being unique per
  millisecond the way they are today — worth a real (not urgent) look
  before scenario automation (Phase 3B+) creates records in a tight loop.
- **Client-side date-string-to-epoch sort comparators** —
  `components/tasks/TasksWorkspace.tsx`, `checkout/CheckoutWorkspace.tsx`,
  `issues/IssuesWorkspace.tsx`'s `getDateValue()`, and
  `units/BuildingDetailWorkspace.tsx`'s `getInspectionSortValue()`. Each
  parses an already-known date **string** into epoch milliseconds purely
  to sort a table column — none of them ever call `new Date()` against
  "now."
- **`data/issues.ts:602-605`'s `getIssueDetail`** — an older, pre-database
  mock-data function that hardcodes a literal `"2026-07-10"` comparison.
  Confirmed dead code: grepped every importer of `@/data/issues`, and the
  live issue-detail route (`app/issues/[issueId]/page.tsx`) imports
  `getIssueDetail` from `@/lib/queries/issues` (the migrated,
  database-backed version) instead. Not reachable from any live route;
  left as-is.
- **`lib/clock.ts` and `lib/simulation/university.ts`'s own internal
  `new Date()` calls** — these implement the clock itself (the solution),
  not a remaining dependency on the system clock.

## Keeping this inventory current

Re-run the greps below whenever new operational logic is added, and update
the relevant table above rather than letting new call sites go
uncategorized:

```bash
grep -rn "new Date(" --include='*.ts' --include='*.tsx' lib app db components data scripts | grep -v __tests__ | grep -v /e2e/
grep -rn "Date\.now()" --include='*.ts' --include='*.tsx' lib app db components data scripts | grep -v __tests__ | grep -v /e2e/
```
