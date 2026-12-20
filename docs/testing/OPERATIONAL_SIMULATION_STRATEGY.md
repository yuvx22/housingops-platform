# Operational Simulation Strategy

*Founder-approved, September 2026 roadmap pivot. This document describes a
testing strategy — it does not implement any of it. See `docs/ROADMAP.md`'s
canonical near-term sequence for when each layer gets built.*

## Why this exists

HousingOps has strong engineering-level test coverage (see
`docs/CURRENT_STATE.md` Section 14 for current suite counts) but has never
been proven against a complete, adversarial operational lifecycle — the kind
of summer turn where vendors run late, staff call out, and three buildings
are behind schedule at once. Before generalizing onboarding to a second real
university, HousingOps needs to know its operational core survives that,
not just that its unit tests pass.

## The three testing layers

### Layer 1 — Engineering verification (exists today)

Unit/self-test suites per subsystem (`blueprint:selftest`,
`environment:selftest`, `pill:selftest`, `onboarding:selftest`,
`inspection:selftest`, `inspection-ux:selftest`, `knowledge:selftest`,
`ai:eval:selftest`), the AI evaluation harness (`ai:eval`), and the
Playwright e2e suite (`test:e2e`), all run in CI on every push and PR. This
layer verifies that individual features and code paths behave correctly in
isolation. **It does not verify that the operational system, as a whole,
survives a real, adversarial season.** That's what layers 2 and 3 are for.

### Layer 2 — Operational simulation (planned, not yet built)

A small, fully controllable **simulation university** — deliberately small
and completely understood, not a scaled-down real customer — run through a
complete summer-turn lifecycle under a **simulation/operational clock** that
advances time deliberately and repeatably, independent of wall-clock time.

**This clock is a near-term testing mechanism, not the "Calendar
Materializer."** `docs/ROADMAP.md`'s superseded Pill/DNA sequence (Sprint 28)
describes a future, general architecture where any real institution's own
Calendar Template DNA and Anchor Dates deterministically produce that
institution's operational calendar — that work is paused and its restart is
not scheduled. The simulation clock here does none of that: it only
fast-forwards the one small simulation university's operational time so
scenario packs can run repeatably in minutes. Building it is not, and does
not schedule, a resumption of Sprint 28.

Against that foundation, **repeatable scenario packs** inject realistic
operational pressure and failure modes (see below) and check that the
platform's computed state (readiness, risk, assignments, recommendations)
stays correct throughout — not just that no exception is thrown.

### Layer 3 — Founder / customer acceptance testing (planned, not yet built)

The founder exercises the simulation, scenario packs, and clock from every
platform role — RA, Operations, Supervisor, Vendor Coordinator, Admin — the
way a real customer's staff would, to catch what automated scenario packs
can't: confusing UX, missing information, wrong defaults, workflows that are
technically correct but operationally unusable.

## After Layer 3: real-world validation

Once the simulation phase has found and fixed the platform's real
operational weaknesses (`docs/ROADMAP.md` step 7), the path to real usage is:

1. **Bayview University shadow validation** — run HousingOps alongside Bayview University's actual
   operations, non-disruptively, comparing its output against what really
   happened, without anyone depending on it yet.
2. **A controlled Bayview University pilot** — the first real external usage, only
   after shadow validation holds up.
3. **Real usage** — beyond the initial pilot.

## Scenario families (to document now, implement later)

These are the operational situations the scenario packs in Layer 2 are
intended to cover. Documenting the list now, without building it, so the
eventual implementation has a concrete, founder-approved target rather than
an open-ended one:

- **Perfect summer turn** — the baseline happy path: every unit checks out,
  inspects clean, and reaches ready on schedule. The control case every
  other scenario is compared against.
- **Inspection failures** — a meaningful fraction of units fail inspection
  and generate real issues/work.
- **Reinspection loops** — a unit fails, gets vendor work, and needs more
  than one reinspection cycle before it's genuinely ready.
- **Vendor delay** — a vendor doesn't complete assigned work within its
  expected window.
- **Vendor rework** — a vendor's completed work fails reinspection and has
  to be redone.
- **Staffing shortage** — fewer RAs/operations staff available than the
  workload assumes.
- **Missed tasks** — assigned tasks that don't get completed on time.
- **Readiness conflict** — two signals disagree about whether a unit is
  actually ready (e.g. inspection says ready, an open issue says it isn't).
- **Building behind schedule** — a whole building's turn progress falls
  meaningfully behind its peers.
- **Deadline crisis** — the move-in deadline is close and multiple buildings
  are at risk simultaneously; the platform's prioritization and escalation
  behavior gets exercised under real pressure.
- **Override / escalation paths** — a supervisor or admin needs to
  intervene outside the normal flow (reassign, override a status, escalate
  a vendor issue), and that path must remain auditable.

## Permanent testing rule: never touch real or founder databases

**Automated tests must never open or mutate `db/demo.db`, `db/local.db`, or
any `/var/data/*` path directly.** Every automated test — unit, self-test,
or e2e — must run against a dedicated temporary database created for that
test run and discarded afterward (see the `HOUSINGOPS_TEST_DEMO_DB_PATH`
override pattern already used by `lib/blueprint/__tests__/run.ts` and
`lib/environment/__tests__/run.ts`).

This rule exists because it was violated three times, by accident, and each
time briefly corrupted real state:

- **Sprint 24** — an un-isolated test run wrote into the founder's real demo
  database.
- **Sprint 26** — a later un-isolated e2e run did the same thing again,
  discovered and reverted during a subsequent verification pass.
- **Phase 3B closeout (2026-09-07)** — `playwright.config.ts`'s `webServer`
  had no `DATABASE_URL` override for local (non-CI) runs, so `npm run
  test:e2e` run locally with nothing else set fell back to `db/index.ts`'s
  own default (`./db/local.db`) and wrote real checkout/issue rows into it
  on every run, going back weeks before it was noticed. Full forensic
  inventory of what that produced:
  `docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md` (not cleaned up —
  disposition is a separate, explicit founder decision).

**Resolved failure mode (Phase 3B closeout):** the third incident's root
cause was structural, not a missed override at one call site — the CI job
happened to set `DATABASE_URL` at the workflow level, so CI was always
safe, but nothing equivalent existed for a bare local invocation, and nothing
enforced that any e2e run's database COULDN'T resolve to a protected path.
Fixed with `lib/testing/protectedDatabasePaths.ts`, a single shared guard
now used by `playwright.config.ts` for both the e2e suite's main
application database and its simulation database:

- If `DATABASE_URL` is already set (CI's case), it's honored as-is —
  nothing about CI changed.
- If it is not set (the default local case — exactly what caused this
  incident), a brand-new, unique temporary database path is generated
  automatically. No developer action is required, and repeated/parallel
  local runs can never collide on the same file.
- Either way, the resolved path is validated against every known
  founder/production database basename (`local.db`, `demo.db`,
  `simulation.db`, `production.db`) and Render's `/var/data` persistent-disk
  mount before anything touches it — failing closed even if a caller
  explicitly (if mistakenly) points `DATABASE_URL` at one of them.
- A `globalTeardown` deletes only the database file(s) the run itself
  generated, never a pre-existing file, and never by guessing from a
  filename that merely looks temporary.
- `reuseExistingServer` was also changed from `true` to `false` for local
  runs — it could otherwise silently point the suite at an already-running
  `npm run dev`/`npm run start` process using a completely different,
  unguarded database, bypassing the isolation above entirely. A port
  conflict now fails the run loudly instead of silently testing against the
  wrong database.
- `lib/simulation/__tests__/run.ts` (`npm run simulation:selftest`) carries
  a permanent regression suite for this guard — "Phase 3B closeout: E2E
  database isolation guard" — proving each protected path is refused and a
  freshly generated path is accepted, including the exact historical
  failure mode (an explicit `DATABASE_URL` pointed at `db/local.db`).

Three independent occurrences of the same category of mistake, across three
different phases of work, is exactly the pattern this permanent rule (rather
than a one-off fix each time) is meant to prevent — including for the
simulation university and clock this document describes: they must be built
on their own isolated database(s) from the start, never adjacent to
`db/demo.db` or `db/local.db`, and now, for the e2e suite specifically, that
isolation is structurally the default rather than something each new spec
has to remember on its own.
