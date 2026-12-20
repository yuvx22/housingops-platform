# HousingOps Roadmap

## Canonical near-term sequence (founder-approved roadmap pivot, September 2026)

This section is the current authoritative near-term plan, superseding the
ordering of the sprint-numbered Pill/DNA sequence preserved in
`docs/HISTORY.md`'s appendix (Sprint 27 onward). **This is a resequencing,
not a scope cut: nothing from Sprint 25
(Pill Kernel Foundation) or Sprint 26 (the onboarding experiment) is being
thrown away.** Both are complete, checkpointed, and preserved exactly as
built — see `docs/CURRENT_STATE.md` Sections 9 and 11. The decision is to
prove the operational core under real operational pressure before
generalizing onboarding further. See `docs/VISION.md`'s strategic note for
the reasoning.

1. **Preserve the current platform and onboarding foundation as-is.** No
   further Pill/onboarding feature work until step 7 below is satisfied.
   Sprint 26 stays checkpointed on
   `phase-2/sprint-26-real-onboarding-experiment`, unmerged.
2. **Build a small, controllable simulation university.** A deliberately
   small, fully understood synthetic institution — sized for exhaustive
   manual and automated testing, not for demoing scale. **IMPLEMENTED:**
   Phase 3A (`phase-3/operational-simulation-foundation`, uncommitted,
   founder review pending) built the isolated `db/simulation.db` and the
   deterministic 36-unit Simulation State University seed exactly as
   specified — see `docs/CURRENT_STATE.md` Section 17.
3. **Introduce a simulation / operational clock.** A way to advance
   operational time deliberately and repeatably against the simulation
   university, independent of wall-clock time. **This is a distinct concept
   from the "Calendar Materializer" / Temporal DNA below, not an early
   start on it** — see the clarification immediately after this list.
   **FOUNDATION IMPLEMENTED:** Phase 3A built `lib/clock.ts`'s
   `OperationalClock` (real by default, simulation-controllable when
   active); Phase 3B wired it into the running application on a per-request
   basis and migrated the issue due-date write path onto it — see
   `docs/CURRENT_STATE.md` Section 18. **Founder-facing clock controls and
   milestone navigation are still pending** — advancing/jumping/resetting
   the simulated date today requires a CLI script
   (`npm run simulation:reset`), not an in-app control. The clock exists
   and is wired in; a founder cannot yet drive it from the UI.
4. **Run the complete summer-turn lifecycle against it.** Checkout →
   inspection → issue discovery → vendor/maintenance work → reinspection →
   readiness → final walkthrough → move-in, end to end, against the
   simulation university and clock. **NOT YET VERIFIED END-TO-END:** the
   individual operational modules are now simulation-capable — Phase 3B
   (`phase-3/simulation-capable-core-operations`, uncommitted, founder
   review pending) made checkout, issues, tasks, and vendor/work-orders all
   real, simulation-scoped write paths (previously only inspections and
   reads worked against Simulation, and vendor/work-orders had no write
   path in any environment) — see `docs/CURRENT_STATE.md` Section 18.
   **The individual components being capable is not the same claim as the
   connected lifecycle being proven:** no one has yet walked a single unit
   through checkout → inspection → issue → work order → reinspection →
   readiness → final walkthrough as one continuous, founder-run sequence
   inside Simulation. That end-to-end walk — not further module-building —
   is the natural next step before step 5.
5. **Build operational scenario packs.** Repeatable, named failure/recovery
   scenarios layered on top of the lifecycle run — see
   `docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md` for the full list
   (vendor delay, vendor rework, staffing shortage, missed tasks,
   reinspection loops, readiness conflicts, schedule-behind-building,
   deadline crisis, override/escalation paths).
6. **Founder multi-role acceptance testing.** The founder exercises every
   platform role (RA, Operations, Supervisor, Vendor Coordinator, Admin)
   against the simulation, scenario packs, and clock.
7. **Fix the operational weaknesses this simulation actually finds.** The
   explicit purpose of steps 2–6 — surface real gaps under realistic
   pressure, then close them, before adding more surface area.
8. **Operations Command Center.** `docs/VISION.md` Section 10, built and
   validated against the now-hardened operational core.
9. **Operational intelligence.** Risk forecasting, schedule explanations,
   staffing/reallocation recommendations (`docs/VISION.md` Sections 9–10),
   grounded in a platform now proven under simulated pressure.
10. **Bayview University shadow validation.** Run the (by then hardened) platform
    alongside Bayview University's real operations, non-disruptively, to compare
    HousingOps's output against reality before anyone depends on it.
11. **A controlled Bayview University pilot.** The first real external usage, only
    after shadow validation holds up.

**Generic Pill/onboarding/generalization work (Sprint 27 onward, detailed
in `docs/HISTORY.md`'s appendix) is paused, not abandoned, and its restart
point is intentionally not
scheduled yet.** It is not assumed to resume automatically after step 7 —
that step only satisfies the operational-proof requirement above; it does
not by itself decide the next-priority question. Whether and when to
resume Pill runtime generalization, unpause Sprint 26, generalize to a
second university, or pursue true multi-tenant architecture will be
reevaluated once there is meaningful operational proof — in particular,
the Bayview University shadow-validation and pilot evidence from steps 10–11 above.

### Two distinct "clock" concepts — do not conflate

- **Simulation / Operational Clock (step 3 above)** — a near-term testing
  mechanism only. It lets HousingOps fast-forward a controlled simulation
  university's operational time so scenario packs can be run repeatably
  in minutes instead of real months. It has no institution-configuration
  ambition and does not generalize beyond the simulation university.
- **Calendar Materializer / Temporal DNA (Sprint 28, in the superseded
  Pill/DNA sequence, detailed in `docs/HISTORY.md`'s appendix)** — a
  future, general architecture in which
  any institution's own Calendar Template DNA plus its yearly Anchor
  Dates deterministically produce that institution's real operational
  calendar. This is generalized institution-configuration work, paused
  along with the rest of Sprint 27+.

**Building the simulation clock in step 3 does not mean Sprint 28's
Calendar Materializer has resumed.** They may end up sharing engineering
ideas later, but building one is not progress toward, and does not
schedule, the other.

## Superseded: the 2026-08-29 Pill/DNA generalization sequence

The Sprint 25–30 Pill/DNA sequence that governed planning before this
pivot is **superseded in ordering, not in content or intent** — Sprint 25
and Sprint 26 were completed exactly as scoped there, and the rest
(Sprint 27 onward) remains the plan for *when* generic Pill/onboarding
work resumes. Per the note above, that resumption is not currently
scheduled. The full original sequence, preserved for continuity, is in
`docs/HISTORY.md`'s appendix.

## Future Research: University Inventory Onboarding Engine

HousingOps should eventually support scalable university onboarding through a guided structural inventory import engine. This is a later phase and should not block the current MVP.

Future research should explore:

- File upload onboarding using CSV, Excel, StarRez exports, or database exports.
- Detecting locations, buildings, floors, units, rooms, room types, floor plans, and bed labels.
- Normalizing duplicate labels such as A2/B2/flex-style records.
- Flagging conflicts instead of silently importing questionable records.
- Showing an admin review screen before final import.
- Allowing admin edits before approval.
- Generating an audit report comparing source totals against HousingOps verified inventory.
- Future API and database connector support.

## Founder-Approved Direction (2026-08-22) — Planned / Not Yet Verified

This onboarding engine is now framed more broadly as the **Housing Blueprint /
Implementation Engine** — see `docs/VISION.md` Section 14 for the full
product-vision framing (the founder's "pill" concept: a customer supplies a
carefully prepared institutional blueprint and HousingOps constructs the
appropriate portal/workflows from it). The structured implementation package
this engine eventually ingests spans: properties → buildings → floors → floor
plans → units → rooms/spaces → assets → inspection rules → calendars → staff
roles → vendors → workflows — a superset of the CSV/Excel/StarRez-export
onboarding above. Bayview Housing remains a test corpus only and must never
become a hard-coded assumption about how a future customer's housing
environment looks. Nothing here authorizes work; it ships only when explicitly
tasked, per `docs/ENGINEERING_GUIDELINES.md`.

**Refined 2026-08-24:** now recorded as a high-priority future capability with
an explicit pipeline (collect → schema validation → normalization →
ambiguity/error report → human review → preview/dry run → deterministic
generation → verification → activation) and four progressive testing scales
(tiny demo/test → small pilot/property → full institution → synthetic
stress-test), plus a future Demo Environment Generator for founder-driven
synthetic demo/test environments. Full detail in `docs/VISION.md` Section 14.

See `docs/HISTORY.md`'s appendix ("The 2026-08-29 Pill/DNA generalization
sequence, in full") for the complete original Sprint 25–30 breakdown,
including what stays architecturally untouched (`OperationalRepository`,
the Blueprint pipeline, provenance tracking, exception-only inspections,
the permission-aware AI knowledge layer) and what was explicitly postponed
regardless of any resequencing (3D visualization, a generic workflow
engine, premature multi-tenancy, and others).
