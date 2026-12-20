# HousingOps — History

A concise account of how the project got here: the major eras, what
changed in each, why, what was learned, and where that leaves things
today. This is not a batch-by-batch changelog — see the project's internal
development history and git history for that level of detail.

## 1. Initial MVP (mock data)

The original build-out: Dashboard, Checkout, Inspections, Units, Issues,
Tasks, Vendors, Administration, running entirely on in-memory mock data.
Established the product shape and the dark-slate/cyan-accent visual
identity that still governs the app today.

## 2. Database and auth foundation

Migrated off mock data onto Drizzle ORM over SQLite, added real
authentication and the five-role RBAC model (`ra`, `operations`,
`supervisor`, `admin`, `vendor_coordinator`), and seeded a real inventory
(Bayview Housing: 31 buildings, 1,496 units/rooms).

## 3. Operational modules hardening

Deepened each module against the real schema — evidence attachments,
audit logging, cross-module linking (an inspection finding becomes an
issue, an issue can generate a task or vendor work order).

## 4. AI assistance (early)

First AI assistant integration, answering questions against the real
operational database rather than free-form generation.

## 5. Security, CI, and deployment hardening — Batch 17, "Close the Foundation"

An independent July 2026 strategy review (preserved outside this repo
in a local archive folder) found the most severe gap in the project: there was no route-level
authentication middleware — only page-level checks, bypassable by
direct navigation. Batch 17 fixed this (`proxy.ts`), added
`.github/workflows/ci.yml` running lint/build/e2e on every push and PR,
added backup/restore tooling, and did a real Anthropic-key
verification of the AI provider. **This is the point after which "Phase 1"
is considered complete.**

## 6. AI evaluation foundation — Cycle 18

Built a scenario-based evaluation harness (`npm run ai:eval`) to catch
hallucination, permission leaks, and PII exposure in AI responses
systematically instead of by spot-check, ahead of expanding what the
assistant could answer.

## 7. Canonical operational knowledge layer — Sprint 19/20

Rebuilt the assistant around a strict rule: a deterministic, computed fact
is always produced first; the AI may only rephrase it, never originate a
number or claim on its own. "Operations Assistant 2.0."

## 8. Jarvis / inspection intelligence

Early exploration of deeper AI involvement in inspection workflows,
generating natural-language summaries grounded in the deterministic
knowledge layer above.

## 9. Blueprint Lite — Sprint 22

A deterministic (zero-AI) pipeline to ingest a university's structural
data from a spreadsheet: parse → normalize → validate → compile, writing
only into an isolated `db/demo.db`, never the real app database. Built to
answer "could a second university's structure ever be loaded into this
system at all" before answering any harder question about onboarding.

## 10. Environment abstraction — Sprint 23

Introduced `OperationalRepository`, an interface behind which "Bayview's
real database" and "a compiled Blueprint demo" both live, plus
`EnvironmentCapabilities` to declare which modules an environment
supports. Built so Blueprint-compiled organizations could be *read*
through the same UI without rewriting every page — capabilities are
hardcoded per adapter today, not yet derived from anything (see
`docs/CURRENT_STATE.md` Section 8/10).

## 11. Exception-only inspections — Sprint 24

Reworked the inspection UX around flagging exceptions rather than
recording a pass/fail per item, following direct founder feedback that the
per-item confirmation flow was too slow for real walkthroughs.

## 12. Pill Kernel — Sprint 25

Added the schema foundation for a future per-organization configuration
model ("the Pill"): `organizationId` on six operational tables (temporary,
app-layer-enforced, single-org default — not real multi-tenancy yet),
persisted Role DNA and Identity DNA (previously parsed and silently
discarded), explicit building type, and a `pill_versions` draft/active
lifecycle table. Most of this is schema and validation only; see
`docs/CURRENT_STATE.md` Section 10 for exactly what does and doesn't
affect runtime behavior today.

## 13. Sprint 26 — the first genuine customer-style onboarding experiment

The first attempt to run a real, unscripted onboarding flow: a structural
workbook, an operational questionnaire, and a calendar intake, producing a
Draft Pill, built without inventing a test university or pre-filling
founder answers. The founder used it for real — created a session,
uploaded a generated Cedar Harbor University workbook, hit and reported a
real defect in the Update/Validate flow, which was diagnosed and fixed
with a regression test. **Lesson learned:** running a real workbook
through the tool, rather than only synthetic unit tests, surfaced a
UI-state bug (stale follow-up questions after Validate) that every prior
automated suite had missed — a lasting argument for founder-in-the-loop
testing before considering any pipeline done.

**Status: checkpointed and paused, not abandoned. Its restart point is
intentionally not scheduled yet** — see `docs/CURRENT_STATE.md` Section 11
and `docs/ROADMAP.md` for why, and for what has to happen operationally
before that restart point gets set.

## 14. September 2026 — operational-testing roadmap pivot

Before extending onboarding/Pill work any further, the founder made a
deliberate sequencing decision: prove the platform works across a full,
demanding operational lifecycle — under a controllable simulation
university, with an operational clock, repeatable failure/recovery
scenario packs, and real multi-role founder acceptance testing — before
generalizing onboarding to a second real university or building further
toward multi-tenancy. This is a change in **order**, not scope: nothing
from Sprints 25–26 is discarded. See `docs/VISION.md` for the reasoning
and `docs/ROADMAP.md` for the concrete sequence.

Alongside the pivot, this same effort did a repository-wide housekeeping
pass: archived pre-Sprint-18 planning documents, retired
the old file-based work-order process, relocated non-project personal
files, and untracked regenerated AI-eval scratch output. **Lesson
learned:** two separate incidents (Sprint 24 and Sprint 26 test runs) each
briefly wrote into the founder's real `db/demo.db` because a test wasn't
correctly isolated onto its own database file — both were caught and
reverted, and the fix is now a standing rule (see
`docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`): automated tests must
never open `db/demo.db`, `db/local.db`, or any `/var/data/*` path
directly, only dedicated temporary databases.

## Appendix: the 2026-08-29 Pill/DNA generalization sequence, in full

`docs/ROADMAP.md`'s canonical near-term sequence (Section 14 above)
supersedes this sequence's **ordering**, not its content — Sprint 25 and
Sprint 26 below were completed exactly as scoped. Sprint 27 onward remains
the plan for *when* generic Pill/onboarding work resumes; per
`docs/ROADMAP.md`, that resumption is not currently scheduled and will be
reevaluated after real operational proof, particularly Bayview University
shadow-validation and pilot evidence. Preserved here verbatim for
continuity.

Following an independent Pill/DNA architecture review conducted at Sprint 24
closeout, this was the authoritative near-term sequence at the time,
superseding any prior informal phase ordering. **Terminology correction,
still in effect: Blueprint Lite is the structural Pill foundation, not
complete university onboarding.** Full onboarding requires operational DNA
(Workflow/Role/Policy/Module) and temporal DNA (Calendar Template/Anchor
Dates), neither of which exist yet — see `docs/VISION.md` Section 14's
canonical-architecture-update subsection for the full Pill/DNA model, the
four-layer distinction (Pill/DNA, Calendar Instance, Operational State,
AI), and the (not-yet-implemented) Pill versioning direction.

- **Sprint 25 — Pill Kernel Foundation.** *(Completed.)* Schema/domain
  foundation, not UI: organization ownership/scoping for operational
  records; remove the hardcoded fake task-assignee roster and other
  single-customer schema artifacts; persist the currently-discarded
  organization configuration (timezone, branding); widen the canonical
  Pill/Blueprint types for Workflow, Policy, Role, Calendar Template, and
  Anchor Date concepts (additive, no compiler wiring required yet); lay
  design foundations for Draft/Approved/Active Pill versions without
  implementing versioning itself.
- **Sprint 26 — First Genuine Customer-Style Onboarding Experiment.**
  *(Completed, checkpointed, paused — see Section 13 above.)* HousingOps
  hands the founder a blank onboarding package; the founder acts strictly
  as the university customer/implementation contact and fills it out
  without modifying application code. Hybrid intake: workbook/CSV for
  high-volume tabular structural data, a wizard/questionnaire for
  decision-shaped Workflow/Policy/Form/Role DNA, and a small structured
  calendar section for yearly anchors. HousingOps must identify
  missing/ambiguous information and ask follow-up questions rather than
  silently guessing.
- **Sprint 27 — Pill Compiler → Runtime.** *(Not started; restart not
  scheduled.)* Approved operational DNA begins actually controlling
  HousingOps behavior: modules/workflows, inspections, checkout, readiness
  policy, roles/permissions, forms/requirements, and operational
  capabilities — replacing the hardcoded equivalents Sprint 25 made
  obsolete.
- **Sprint 28 — Temporal DNA / Calendar Materializer.** *(Not started;
  restart not scheduled. Not to be confused with the near-term Simulation
  / Operational Clock in `docs/ROADMAP.md` step 3 — that is a testing
  mechanism scoped to the simulation university, not this generalized
  institution-configuration architecture.)* Calendar Template DNA plus
  yearly Anchor Dates deterministically produce a Calendar Instance,
  supporting both relative-offset and dependency-gated milestones.
- **Sprint 29 — Clock / Event → Work Engine.** *(Not started; restart not
  scheduled.)* Materialized milestones begin activating workflows and
  generating actionable work: milestone → workflow activation →
  workload/tasks → assignments/queues → completion → state changes →
  dependencies unlock → schedule/risk recalculation.
- **Sprint 30+ — Operational Intelligence.** *(Not started; restart not
  scheduled — distinct from `docs/ROADMAP.md` step 9's operational
  intelligence, which is grounded in the operational-simulation proof
  rather than in this Pill/DNA sequence.)* Once deterministic
  scheduling/work generation exists: risk forecasting, schedule
  explanations, staffing/reallocation recommendations, throughput
  intelligence, and later AI-assisted messy-document onboarding with its
  own evaluation harness.
- **Later:** the 2D HousingOps Implementation Studio / Pill editor; a
  second, independently-authored university onboarding (proving
  generalization the way Bayview proved it for structural inventory);
  commercial multi-tenant infrastructure; the resident/student platform;
  the operational digital twin.

**Explicitly postponed regardless of any resequencing:** a literal 3D "DNA
brain" visualization; a generic BPMN/workflow-engine investment; large new
voice/ASR investment beyond what already exists; the resident portal;
premature billing/commercial multi-tenancy; AI-assisted document ingestion
before the canonical DNA schema exists to extract into.

**What stays architecturally untouched regardless of sequencing** —
confirmed still strategically correct by the same review, not to be
refactored as part of closing this gap: the `OperationalRepository`/
environment abstraction; the Blueprint parse → normalize → validate →
compile pipeline; provenance tracking; stable internal keys vs. editable
display labels; the exception-only inspection UX; the permission-aware AI
knowledge layer; and the deterministic-core-plus-AI-narration pattern.
These are foundation, not prototype — the gap is in what's built *on top
of* them, not in them.
