# HousingOps Vision

## Why This Exists

HousingOps runs the operational core of university housing: checkout, inspections,
units, issues, tasks, vendors, and administration. The MVP proves the workflows.
This document describes where the product is headed once the foundation is solid —
a bold north star to build toward deliberately, not a spec to implement now.

Nothing in this document authorizes work. Every capability described here ships
only when explicitly tasked, behind the same safety rules that govern the MVP:
no resident PII, no booking/occupancy data, no raw StarRez source data, and
verified inventory stays verified.

## Strategic note — sequencing pivot (September 2026)

Sections 9, 11, and 14 below (the Timeline Engine, Field Operations, and the
Pill/DNA implementation model) remain the long-term shape of this product —
none of that vision has changed. What has changed is **order**: before
generalizing onboarding to a second real university or widening the Pill
model further, HousingOps needs proof that the operational core actually
holds up across a complete, demanding summer-turn lifecycle — vendor delays,
staffing shortages, reinspection loops, deadline pressure, and the full set
of real failure modes an operations team lives through, not just the happy
path. That proof comes from a small, controllable simulation university run
against an operational clock through repeatable scenario packs, with the
founder acceptance-testing every role across it. See `docs/ROADMAP.md` for
the concrete sequence and `docs/testing/OPERATIONAL_SIMULATION_STRATEGY.md`
for how that simulation is structured.

Concretely: **Sprint 26's onboarding experiment (Section 14's tiny/pilot Pill
scale) is paused, not abandoned.** The checkpointed work stays exactly where
it is, unmerged, ready to resume once the operational-simulation phase has
done its job of finding and fixing the platform's real weaknesses. Resuming
Pill runtime generalization, onboarding/product-shell work, and eventually
true multi-tenant architecture all come after that, in the order
`docs/ROADMAP.md` lays out — not instead of it.

## The Long-Term Shape of the Product

HousingOps should become the command center a housing operations team actually
wants to run their summer turn from — not a form-filling tool, but a system that
sees the whole operation at once, explains itself, and lets a small team do the
work of a much larger one.

### 1. AI-Assisted Housing Operations

Operations staff spend most of their time triaging: which issues are urgent, which
inspections are behind schedule, which vendors are overdue. HousingOps should
surface that triage automatically — prioritized, explained in plain language, and
grounded in the same verified data the rest of the app uses. AI assistance means
reducing the cognitive load of running turn season, not replacing operational
judgment.

### 2. A Graphical Command Center

The dashboard should evolve from a status summary into a real-time operational
picture: buildings, floors, and units rendered as a living map of turn progress,
not just tables and cards. A supervisor should be able to look at one screen and
know, at a glance, where the operation stands and where it's at risk.

See also Section 10 (Daily Operations Command Center) below for a more detailed,
founder-approved sketch of what this screen eventually shows and does.

### 3. Future 3D Building Visualizations

Long-term, verified structural inventory (buildings, floors, units) is rich enough
to support a lightweight 3D or isometric visualization of a property — a way to
navigate a building spatially instead of through nested lists, and to see
inspection/issue/task status overlaid on the physical structure itself. This is
explicitly deferred: no 3D library should be added to the project until this is
scoped and tasked directly. See Section 15 (Digital Twin & Graphical Experience)
below, and an internal historical document (not included in this public release) for why the current readiness
views are deliberately 2D and what would need to be true before 3D earns its cost.

### 4. Scroll-Scrub Readiness Journeys

Turn readiness is a timeline, not a single number. A future readiness view should
let a supervisor scrub through a building or portfolio's turn progress over time —
checkout, inspection, issue resolution, task completion — the way a video timeline
lets you scrub through footage. This favors UI architecture that stays
timeline/scrub-friendly (windowed, indexable data) rather than open-ended,
unbounded lists.

### 5. Voice-to-Inspection

Inspectors work with their hands full, walking units. Voice input should let an
inspector narrate an inspection — condition notes, flagged issues, room-by-room
observations — and have it structured into the same inspection records the rest
of the app already models, without typing on a phone in a hallway. This requires
careful handling: transcription must stay off resident PII entirely and must
produce a reviewable draft before anything is saved.

See also Section 11 (Field Operations / "Jarvis" Inspection Experience) below
for the founder-approved, fuller shape of this workflow.

### 6. Supervisor AI Assistant

A conversational assistant scoped to a supervisor's operational data — able to
answer questions like "what's blocking Building C's turn" or "which vendor is
falling behind" — using the same verified and mock operational data as the rest
of the app. It should cite what it's looking at, not present answers as ground
truth from nowhere.

### 7. Human Approval Before AI Actions

This is the one rule every future AI capability inherits, without exception: an
AI assistant may **propose** an action — flag an issue, draft a task, suggest a
priority change — but it must never **execute** a mutation directly. Every
AI-originated change surfaces as a reviewable proposal that a human explicitly
approves before it touches real operational data. AI accelerates judgment; it
does not replace accountability. This preserves the auditability the product is
built on.

### 8. Role-Specific Product Experiences

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

RBAC should eventually govern not only whether an action succeeds, but what
information and navigation each role receives in the first place. Today's
authorization model (`lib/auth/permissions.ts`) is three coarse per-role flags
checked at the page/server-action layer; the sidebar itself is currently static
and identical for every role (see Batch 17 Stage B 17.6 for the live
verification of what this does and doesn't mean for security — the underlying
actions are independently authorized regardless of what the sidebar shows).
The long-term direction is real role-scoped experiences:

- **RA** — assigned check-in/out, inspections, reinspections, and the relevant
  issues and unit history for their own assignments, not the whole portfolio.
- **Operations** — staffing, assignments, readiness, inspections, operational
  progress and bottlenecks across their scope.
- **Supervisor** — an operational command center: staffing, exceptions,
  approvals, performance, and AI recommendations (see Section 10).
- **Vendor Coordinator / vendor-facing workflows** — only assigned/relevant
  maintenance and vendor work, evidence, instructions, deadlines, and
  completion reporting. Never the full operational surface.
- **Admin** — full configuration, users, permissions, inventory, audit, and
  implementation controls.
- **Student** — a later resident/student portal (Section 13).

Design principle: **authorization + data scope + role-specific UX** together,
not authorization alone. A role should not be overwhelmed with modules
irrelevant to its job. This is a UX/product direction, not a security
requirement — the existing per-action authorization checks remain the actual
security boundary regardless of how much the navigation is eventually
tailored.

### 9. Summer Operations / Timeline Engine

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

This is intended to become a major HousingOps differentiator: a system that
understands the complete summer-turn lifecycle well enough to plan it, not just
record it after the fact.

**Lifecycle (approximate):** semester checkout → checkout exceptions/fines/
evidence → initial inspections → issue discovery → vendor/maintenance/cleaning
work → reinspections → issue closure → unit readiness → final walkthrough →
move-in. Parallel operations may include cleaning crews, lawn/grounds work,
pressure washing, and other scheduled vendors.

**Inputs the engine should eventually understand:** hard deadlines; checkout
dates; RA/staff availability; assigned responsibilities; vendor
availability/capacity; remaining units; inspection/reinspection backlog; issue
severity/dependencies; historical/observed throughput; floor-plan/work
complexity; readiness state; schedule buffer/risk.

**What it should do:** dynamically produce fair and achievable daily plans, and
continuously recalculate them as actual progress changes. Example future
outputs: required inspections/day, recommended targets, workload per person,
building/team assignments, vendor workload, predicted completion date,
schedule buffer, and risk warnings.

**Optimization objective:** maximize the probability that units are genuinely
ready by the deadline — never maximize superficial task completion or
encourage rushed inspections.

**Architecture principle:** deterministic rules/optimization and verified
operational data drive the core schedule. LLMs explain, interact with, and
augment the plan — they never hallucinate an operational schedule from
scratch. This follows the same rule already governing every AI capability in
this product (Section 7 above, and `lib/ai/`): never trust a model when a
deterministic query or calculation can answer the question exactly.

### 10. Daily Operations Command Center

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

A future evolution of Section 2's graphical command center. It should combine,
in one operational picture: housing requests, cancellations, assignments,
maintenance requests, scheduled/completed checkouts, inspections, vendor work,
reinspections, newly-ready units, blockers, throughput, and deadline risk.

Beyond display, HousingOps intelligence should identify *why* the operation is
ahead or behind schedule and recommend concrete reallocations or
interventions — grounded in real operational data (Section 9's engine and the
verified queries the rest of the app already uses), not generated from
nowhere.

### 11. Field Operations / "Jarvis" Inspection Experience

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

A future evolution of Section 5's voice-to-inspection idea into a full
phone-first field workflow:

- An RA should be able to identify/navigate to a property → building → unit by
  touch or voice.
- HousingOps should know the unit's floor plan and load the correct ordered
  inspection checklist.
- Voice-assisted inspection should let dictated observations become structured
  findings — while requiring human confirmation before submission, same as
  every other AI-assisted draft in this product.
- Evidence such as photos should be associated with the exact space/item/issue.
- Vendor users should see exactly what requires work in a unit and leave
  completion notes/evidence.
- Reinspectors should see the original finding and the vendor's completion
  history.
- Every unit should develop a chronological operational history: checkout →
  inspection → finding → work assignment → vendor completion → reinspection →
  cleaning → final walkthrough → ready.

Human approval remains required for every consequential write, without
exception — this workflow does not get an exemption from Section 7's rule.

**Known limitation (founder-verified live, 2026-08-24):** a first pass at
voice-assisted inspection notes exists today (browser-native dictation feeding
the AI notes assistant), and live testing during the Batch 17 Stage B 17.6
walkthrough found it well short of the quality this section describes —
slow/inaccurate transcription, multi-space dictation collapsed into a single
space, issues from other rooms dropped, and ordinary terms like "unit"
incorrectly redacted. See
`docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md` for the full finding.
This section's requirements are refined below specifically to close that gap;
none of it is implemented yet:

- **Contextual dictation quality** at a Wispr-Flow-like bar — materially
  better than generic browser speech-to-text.
- **Streaming speech recognition**, not a single batch transcription pass.
- **Housing/institution vocabulary** (building names, unit identifiers,
  fixture/category terms) recognized correctly rather than mangled or
  redacted as if it were a person's name.
- **Inspection state/context tracking** — the system should know which
  unit/space is being inspected and use that as grounding context throughout
  the session, not just for a single isolated utterance.
- **Multi-space issue extraction** — a single free-form dictation covering
  several rooms must be decomposed into per-space findings, not collapsed
  into whichever space happens to be mentioned first or most.
- **Correction/backtracking** — an inspector should be able to verbally
  correct or retract something just said, mid-session.
- **Deterministic floor-plan/checklist validation** — extracted findings
  should be checked against the unit's actual known spaces/checklist
  deterministically, not left purely to model judgment.
- **Completeness enforcement** — the system should be able to tell the
  inspector which required checklist items weren't covered by the dictation.
- **Human confirmation before submission** — unchanged from Section 7/above;
  no exception for voice input.
- **A formal evaluation suite**, measuring at minimum: transcription
  accuracy, space-attribution accuracy, extraction precision/recall,
  hallucination rate, and latency. Same principle as Section 24 (AI Platform
  Direction) in the master transfer document: no accuracy claims before a
  real evaluation harness exists.

**Progress (Development Cycle 18, 2026-08-26):** the general-purpose
evaluation harness this bullet calls for now exists —
`docs/ai/EVALUATION_FOUNDATION.md` — and includes a dedicated
`inspection-extraction` scenario category (20 scenarios) that measures
exactly the space-attribution/extraction dimensions above against the
current deterministic engine, including a verbatim reproduction of this
section's founder-verified multi-space finding. This is evaluation-only;
none of Section 11's actual capability gaps were addressed in Cycle 18.

**Progress (Phase 2 Sprint 21, 2026-08-26):** this section's core capability
gaps are now substantially addressed. `lib/inspection/` introduces the
inspection-session/context model, a multi-space segmentation engine that
tracks a running "current space" as dictation is walked (rather than
classifying every clause in isolation), correction/backtracking parsing
("scratch that", "actually that's Bedroom B, not Bedroom A", "change that
from failed to needs attention"), deterministic structural validation
against a unit's real space list, and a completeness engine
("37/42 required items verified"). `lib/inspection/speech/` separates
speech recognition from language understanding behind a
`SpeechRecognitionProvider` interface, wrapping the existing browser-native
recognition without changing it — still no paid transcription provider, per
this section's explicit deferral. `lib/ai/redact.ts` was rewritten from a
pure-capitalization heuristic to a context/type-aware one (vocabulary-first,
then reporting-verb vs. operational-verb signals), backed by a new
extensible housing vocabulary layer (`lib/inspection/vocabulary.ts`) that
keeps institution-specific terms (e.g. "Crestline", "Harborview") swappable
rather than hard-coded as universal schema, per Section 14. The Cycle 18
evaluation suite's `inspection-extraction` category moved from 45% to 100%
(29/29, up from 20 scenarios) and `terminology-redaction` moved from 56.3%
to 100% (25/25, up from 16 scenarios), with permissions/privacy-adversarial
holding at 100% and zero existing gold scenarios weakened. A small
real-Anthropic sample (~$0.04 total) confirmed the same behaviors hold
against the real model. Full detail in the Sprint 21 final report. Not yet
built: the full phone-first guided-mode step-through UI, streaming speech,
and per-checklist-item (rather than per-space) voice attribution — the
architecture supports these but this sprint prioritized the intelligence
layer over UI per the work order's explicit scope guidance.

**Unseen-holdout validation (2026-08-27):** the 100% tracked-benchmark result
above was checked against a ~40-case synthetic holdout set deliberately kept
outside the tracked gold scenarios, covering messy/run-on speech, delayed
corrections, ambiguous/invalid space references, and unseen redaction
phrasings. The frozen Sprint 21 code scored 65% on first measurement,
honestly surfacing several real defects (short-keyword substring
false-positives, e.g. "ant" matching inside "constantly"; an explicit but
nonexistent space like "Bedroom F" silently falling back to Bedroom A rather
than being rejected; a similar silent-guess bug for bare "bedroom" mentions
on units with multiple lettered bedrooms; a handful of retraction phrasings
and a redaction false-negative risk in the operational-verb signal). Each of
these was a genuine implementation defect, not a benchmark-tuning issue, and
was fixed without changing any tracked gold scenario; the holdout then
re-scored 77.5%. Remaining known gaps -- corrections referring back several
clauses (not just the most recent statement), single sentences with
internally contradictory pass/fail language, and a long tail of
keyword-vocabulary phrasings not yet covered -- are real limitations of the
current deterministic-keyword approach, left unfixed this pass rather than
patched ad hoc against the holdout itself. **The 100% tracked-benchmark
score measures HousingOps' post-transcription understanding and redaction
of synthetic text input, not real microphone/Web-Speech transcription
accuracy** -- the founder's original browser-speech latency/recognition
complaint (Section 11's "Known limitation" note above) remains unresolved
and unmeasured by this or any prior cycle's evaluation suite. Full detail,
including the grader-integrity audit, in the Sprint 21 final report.

**Sprint 21 closeout (2026-08-27) — three generalization measurements and a
bounded final fix pass.** After the first holdout reached 77.5%, two further
architectural hardening passes (a unified space-reference resolver shared by
segmentation's boundary detector and final resolver; safe, token-overlap-
based delayed-correction targeting with a "never mutate the most recent
finding on an uncertain match" invariant; general negation/contraction
normalization) raised it to 97.5% (39/40) and produced a second,
independently-phrased holdout that scored 61.1%, then 66.7% after the same
architecture change — revealing that generalization to casual/synonym-heavy
run-on speech and inflectional variation lagged well behind generalization
to structural/correction variety. A **third, fully independent 40-case
blind holdout** was then built as the final generalization gate and scored
**34/40 (85.0%)** against the then-frozen implementation — the official
result, preserved exactly as measured. Category detail: extraction 84.6%,
structural validation 100%, completeness 100%, redaction 75% (87.5%
excluding one confirmed test-authoring error, not a system defect), and one
category — delayed-correction reference extraction — at 66.7%, driven by a
specific, well-diagnosed rigidity (destination extraction couldn't tolerate
"X is actually in Y" word order) rather than an unknown or unbounded gap.

Per founder decision, three bounded closeout fixes addressed this without a
fourth holdout: (1) phone-number redaction now matches any combination of
parentheses/spaces/dashes/periods/contiguous digits in a 3-3-4 grouping
(previously "(615)5550122" survived redaction entirely -- a genuine privacy
defect, now fixed and covered by 5 new tests, with short unit/building/room
identifiers and bare years confirmed to still NOT be mistaken for phone
numbers); (2) reassignment/status-change reference extraction was rewritten
to separate "what is being requested" (destination space/status, found via
the same canonical resolver used everywhere else) from "what prior finding
is being referenced" (the remainder, matched via correctionTargeting.ts's
token-overlap machinery) — now tolerating "the faucet problem is actually in
the bathroom" / "...was actually in bathroom two" / "actually move the
faucet problem to bathroom two" as one mechanism, with the same
never-guess/never-mutate-the-most-recent-finding invariant proven by 12 new
tests (correct target, wrong-space target, ambiguous tie, no target,
connector-word variation, word-order variation); (3) the canonical space
resolver now maps an ordinal to a lettered space category ("the second
bedroom" -> Bedroom B) when, and only when, the unit's lettered instances
form an unambiguous contiguous a/b/c/... sequence -- a gapped or
non-contiguous set is left unresolved rather than guessed. Two subtle
interaction bugs were found and fixed during this pass itself (a
run-on utterance containing both a retraction cue and an unrelated space
falsely triggering reassignment; the word "actually" alone colliding with
ordinary emphatic speech like "it's actually fine") -- both fixed with
general, non-phrase-specific guards, not literal-string patches.

**Post-fix regression results (measurement only, per the founder's explicit
instruction -- NOT a new unseen-generalization claim):** tracked 131/131
unchanged; Holdout 1 regression 39/40 (97.5%, unchanged); Holdout 2
regression 23/36 (63.9%, nominally down from 24/36 only because one case
that Holdout 2 originally expected to stay unresolved -- "the second
bedroom" on a contiguous A-D floor plan -- now correctly resolves per fix
3, which the older test file predates and was left unmodified); **Holdout 3
post-fix regression 37/40 (92.5%)**, with the previously-weakest category
(delayed-correction) improving and the phone-redaction gap closed, while
the **official blind Holdout 3 result of record remains 34/40 (85.0%)**,
exactly as first measured, per the founder's explicit instruction never to
overwrite a blind holdout result with a post-fix number.

**Metric-language discipline, maintained through closeout:** the
**development benchmark is 131/131** (a known, fixed synthetic-text set) --
this is never described as "100% accurate." The **unseen-generalization
signal is Holdout 1 (97.5%) / Holdout 2 (63.9%, mostly finite-vocabulary
gaps the founder explicitly directed not to chase by adding literals) /
Holdout 3 (85.0% official blind, 92.5% post-fix)**. **Real microphone/
browser Web Speech transcription accuracy remains completely unmeasured and
unresolved** by any part of Sprint 21 -- nothing here is Wispr-Flow-quality
voice transcription, only post-transcription text understanding and
redaction.

### 12. Mobile Strategy

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

Field workflows (Section 11 especially) must become excellent on mobile.
Direction: prefer strong responsive/PWA field workflows before prematurely
maintaining separate native applications. Native apps can be considered later
when camera, offline operation, notifications, voice, QR/NFC, or other device
capabilities genuinely justify the added maintenance burden of a separate
native codebase — not by default.

### 13. Student / Resident Platform (Later)

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

Later, HousingOps should support a student-facing housing lifecycle:
application → preferences → assignment → contract/pre-arrival → check-in →
residency → maintenance/requests → room changes → checkout/history.

This is intentionally **later**: handling real student data materially
increases privacy/security/compliance responsibilities (FERPA-aware process,
retention/deletion policy, data-processing review — see the PII and Privacy
Boundary guidance in the master transfer document). No student/resident PII
work begins until that foundation is deliberately scoped and tasked.

### 14. Housing Blueprint / Implementation Engine

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

Bayview Housing must remain a test corpus, not a hard-coded product
assumption — see `docs/ROADMAP.md` for the existing structural-inventory-import
framing this extends. Future institutional onboarding should use a carefully
collected, structured implementation package describing: properties →
buildings → floors → floor plans → units → rooms/spaces → assets → inspection
rules → calendars → staff roles → vendors → workflows. A trained
implementation employee collects and validates this information; HousingOps
ingests the structured package and automatically configures/generates as much
of the institution's operational environment as safely possible, flagging
conflicts and low-confidence records for human review rather than silently
guessing.

This is the founder's earlier "pill" concept: the customer supplies a
carefully prepared institutional blueprint; HousingOps understands it and
constructs/configures the appropriate portal and workflows.

**Refined direction (founder-approved, 2026-08-24) — high priority, planned
only, not implemented:** the structured package this engine ingests should
eventually cover properties, buildings, floors, floor plans, units, spaces,
assets, staff roles, inspection templates/rules, vendors, calendars/
workflows, and readiness rules.

**Intended pipeline:** collect structured institution package → schema
validation → normalization → ambiguity/error report → human review →
preview/dry run → deterministic generation → relationship/count verification
→ activation. Every stage before activation is reversible/non-destructive;
nothing generates a live customer environment without a human explicitly
approving the preview.

**Progressive onboarding/testing scales** — the same engine, exercised at
increasing size and realism:

1. **Tiny demo/test pill** — a handful of buildings/units, for engine
   development and quick iteration.
2. **Small pilot/property pill** — a single real (or realistic) property,
   sized for an actual pilot customer.
3. **Full institution pill** — a complete university's housing portfolio,
   at Bayview-Housing-corpus scale or larger.
4. **Synthetic stress/load-test pill** — a generated, non-real dataset sized
   to find performance and correctness limits before a real customer ever
   hits them.

**Future Demo Environment Generator:** the same engine should eventually let
the founder generate small, coherent, synthetic HousingOps environments for
manual demos and testing on demand — and scale that generation up toward
larger/mass datasets — without hand-writing inventory fixtures. This directly
serves the tiny/synthetic ends of the progressive scale above.

*Progress, Sprint 22/23:* Blueprint Lite (Sprint 22) implemented the tiny
demo/test pill end of this — an onboarding workbook compiles into an
isolated `db/demo.db`. Sprint 23 wired the actual operational application
(Dashboard, Units, Inspections, Readiness, AI Assistant) to read from either
Bayview or a compiled demo environment through one `OperationalRepository`
seam (see `docs/architecture/ENVIRONMENT_ABSTRACTION.md`), so a generated
demo university is now actually usable for founder testing, not just
structurally present. This is explicitly not the multi-tenant platform
described above — two hand-written environment adapters, not a generic
N-tenant abstraction — see that document's "known limitations" and "path
toward a real multi-university platform" for what's still missing.

**Canonical architecture update (founder-approved, 2026-08-29, following an
independent Pill/DNA architecture review) — planned / not yet implemented
beyond what's explicitly noted:** this review examined the actual schema,
Blueprint pipeline, and environment abstraction (not just this document) and
confirmed the founder's concern directly: **Blueprint Lite is the structural
foundation of the Pill, not complete university onboarding.** Of the
concepts below, only Structural DNA and most of Identity DNA are real today;
Workflow, Role/Permission, Policy, Module, and Calendar/Timeline DNA do not
exist yet at any level (no schema, no ingestion, no runtime effect). Stop
describing Blueprint Lite as if it already spans operations — say
"structural Pill foundation" instead, everywhere in product conversation and
documentation, until the gap below actually closes.

**The Pill / DNA model.** The Pill is the institution's versioned
configuration kernel. It eventually describes:

- **Identity DNA** — institution name, code, timezone, branding.
- **Structural DNA** — campuses, properties, buildings, floors, floor plans,
  units, spaces, capacities, relationships. *(Real today — Blueprint Lite's
  existing scope.)*
- **Vocabulary DNA** — the institution's own terms ("Bedroom" / "Bed Space" /
  "Sleeping Space" / "Suite" / "Unit" / "Hall"), preserved separately from
  the stable internal keys that never change when a label does. *(Real
  today, for space terminology specifically — not yet extended to issue
  categories, task types, or role names.)*
- **Form / Checklist DNA** — floor-plan-specific inspection items, checkout
  requirements, required evidence, fields, approvals. *(Partially real —
  inspection items only.)*
- **Workflow DNA** — which operational processes (checkout, check-in,
  inspections, readiness, maintenance/work orders, vendors, cleaning,
  reassignment, administrative requests, approvals, exceptions) this
  institution actually runs, and their requirements. *(Not implemented.)*
- **Role / Permission DNA** — the institution's own roles and what each can
  do. *(Not implemented — RBAC is currently five fixed, global roles.)*
- **Policy DNA** — readiness definitions, escalation rules, approval logic,
  required steps, exception conditions. *(Not implemented — currently one
  hardcoded global rule shared by every institution.)*
- **Calendar Template DNA** — the shape of the institution's yearly
  operational cycle (see the Temporal DNA / Timeline direction below).
  *(Not implemented.)*
- **Anchor Dates** — the small set of concrete dates (semester end, move-in
  day, etc.) an institution supplies each cycle, which a Calendar Template
  turns into a real dated schedule. *(Not implemented.)*
- **Branding / UI configuration** — logo, color, display conventions.
  *(Fields exist in the workbook; not yet persisted or used anywhere
  downstream — a known, tracked gap, not a design decision.)*
- **Module configuration** — which parts of HousingOps this institution
  uses. *(Not implemented — currently two hardcoded constants, one per
  environment type, independent of anything in a Blueprint.)*
- **Integrations** — later; explicitly deferred, not a near-term concern.

**Four layers, kept distinct.** This distinction is architectural, not
cosmetic, and every future Pill-related feature must respect it:

1. **Pill / DNA** — what this institution *is* and how it operates. Would
   still be true if every operational record were reset to zero. Example:
   "every 4×4 has Bedrooms A–D."
2. **Calendar Instance** — what this particular year/semester/cycle
   requires. Derived deterministically from Calendar Template DNA + Anchor
   Dates, the same way Blueprint's compiler deterministically derives a
   structural environment from a workbook. Not hand-edited directly, not
   raw operational state, and not permanent DNA either — regenerable.
3. **Operational state** — what has actually happened in the live
   operation. Example: "Bedroom A's blinds are broken today." Always the
   output of a human or vendor action (or a deterministic derivation of
   one, like a computed readiness status) — never something a Pill declares
   in advance.
4. **AI** — interprets, explains, assists, and predicts. Never silently
   redefines authoritative truth in any of the three layers above. This is
   the same "phrasing layer, never fact source" rule already enforced
   consistently in `lib/assistant/knowledge/`, `lib/inspection/`, and the
   Sprint 24 inspection-summary feature — extended explicitly to the Pill
   and Calendar layers as they're built.

**Versioning direction (architectural requirement, not yet implemented).**
Future Pill edits must produce new configuration versions rather than
silently mutating historical configuration — an approved, activated Pill is
a record an institution's whole operational history depends on, and
retroactively changing it out from under that history is a correctness
hazard, not just a convenience gap. The intended lifecycle:

```
Draft Pill → validation → implementation review → approved Pill version → activation
```

This is documented here as a firm future requirement so the next schema
widening (Sprint 25) can leave room for it — an `approved_at`/`version`
concept on the eventual Pill record, not a retrofit — without building
versioning itself in Sprint 24 or Sprint 25.

**What this review confirmed should be preserved as-is, without refactoring
during any closeout:** the `OperationalRepository`/environment-abstraction
seam; the Blueprint parse → normalize → validate → compile pipeline;
provenance tracking; the stable-internal-key-vs-editable-display-label
separation; the exception-only inspection UX (Sprint 24); the
permission-aware AI knowledge layer (`lib/assistant/knowledge/`); and the
deterministic-core-plus-AI-narration pattern applied consistently across all
of the above. None of this needs to change — it needs more real DNA behind
it. See `docs/ROADMAP.md` for the resulting sprint sequencing.

### 15. Digital Twin & Graphical Experience

*Founder-approved, 2026-08-22. Planned / not yet verified — no implementation yet.*

Long-term plans include two distinct graphical directions, not one:

- **Operational digital twin** — interactive campus/property/building/floor/
  unit visualization with readiness, issues, vendor activity, and operational
  status layered on the physical structure. This is the eventual 3D evolution
  of Section 3 above, and of the existing 2D readiness views described in
  an internal historical document (not included in this public release).
- **Public/student graphical experience** — a highly polished,
  animated/3D housing exploration experience where prospective or admitted
  students can navigate a property or campus, highlight buildings, explore
  floor plans, and eventually tours/amenities.

Both are strategically valuable but should not distract from the
operational/intelligence foundation (Sections 9–11) prematurely. Neither
authorizes adding a 3D library or beginning implementation — see
an internal historical document (not included in this public release) for what would need to be true first.

### 16. Operational Knowledge Layer for the Assistant

*Founder-approved, 2026-08-24. Planned / not yet verified — no implementation yet.*

**Known limitation (founder-verified live, 2026-08-24):** during the Batch 17
Stage B 17.6 walkthrough, the Supervisor AI Assistant (Section 6) correctly
answered some questions but failed a basic factual one — the total number of
HousingOps units. Inspection confirmed why: the Assistant currently
implements exactly four hard-coded question intents (building risk, today's
attention items, vendor-blocking work, walkthrough-ready units) with no
general operational knowledge layer behind it. See
`docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md` for the full finding.
This is a real product gap, not a security issue.

**Direction:** the Assistant must eventually have reliable, permission-aware
access to a canonical operational knowledge layer covering inventory,
buildings/floors/units/spaces, readiness, inspections, issues, tasks,
vendors, checkout activity, audit/history, and relevant operational metrics.
It should answer deterministic factual questions — like total unit counts —
from verified system data, rather than relying on a narrow hard-coded
context window or model inference. This is the same principle already
governing every AI capability in this product (Section 7, and Section 9's
Timeline Engine): never trust a model when a deterministic query can answer
the question exactly. "Permission-aware" means the knowledge layer itself
respects the asking user's role/data scope (Section 8), not just the page
that happens to host the chat.

**Progress (Development Cycle 18, 2026-08-26):** this gap is now measured,
not just described. `docs/ai/EVALUATION_FOUNDATION.md`'s `operational-facts`
and `multi-hop` scenario categories (34 scenarios total) run the exact
total-unit-count question and 33 others like it against the real Assistant,
producing a repeatable 50–57% baseline pass rate that quantifies this
section's gap precisely — including a new finding this cycle surfaced: the
Assistant's plain substring intent-matching sometimes answers an unrelated
supported question instead of refusing, which reads as compliance without
actually being grounded in the question asked. No knowledge-layer
implementation work was done; Cycle 18 was measurement only.

**Progress (Phase 2 Sprint 19/20, 2026-08-26):** this section's core
direction is now implemented. `lib/assistant/knowledge/` replaces the four
hard-coded intents with a permission-aware, extensible knowledge layer
covering inventory, readiness, checkout, inspections, issues, tasks,
vendors, and history — deterministic tools produce structured facts, an AI
provider only ever rephrases them (never invents them), matching this
section's "reliable, permission-aware access to a canonical operational
knowledge layer" requirement directly. The total-unit-count question now
answers correctly. Full architecture in
`docs/ai/OPERATIONAL_KNOWLEDGE_LAYER.md`; the Cycle 18 evaluation suite's
`operational-facts` and `multi-hop` categories both moved from ~50-57% to
100% as a direct result, re-run honestly against the same unmodified gold
scenarios.

## How We Get There

Each of these is a distinct, separately-scoped initiative. The path is:

1. Keep the MVP workflows correct, fast, and trustworthy.
2. Keep data and presentation layers decoupled so richer views (map, timeline, 3D)
   can be layered on without rewriting the operational core.
3. Introduce AI and voice capabilities behind explicit human-approval gates from
   day one — never bolt approval on after the fact.
4. Add new dependencies (3D, voice, AI SDKs) only when a specific initiative is
   scoped and tasked — not speculatively.

HousingOps should end up feeling like software built for the people actually
running a summer turn: fast, clear, a little bit futuristic, and always honest
about what's verified, what's inferred, and what a human still needs to decide.
