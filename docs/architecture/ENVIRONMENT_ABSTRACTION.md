# Housing Environment Abstraction — Sprint 23

## Why this exists

Sprint 22 (Blueprint Lite) let a founder generate a small synthetic
university (ABC University) into an isolated `db/demo.db`, but the real
operational application — Dashboard, Units, Inspections, Readiness,
Issues/Tasks, the AI Assistant — still only knew how to read Bayview
Housing's data. A compiled Blueprint was structurally real but practically
untestable: there was no way to actually *use* HousingOps against it.

Sprint 23 closes that gap with one seam: every operational page asks "what
housing environment am I operating in?" exactly once (`lib/environment/resolve.ts`),
gets back an `OperationalRepository`, and reads everything through it. Pages
never import `data/units.ts` or a demo-specific module directly, and never
scatter `if (demo) {...} else {...}` blocks of their own — the branch point
is centralized in one file per page (at most), not repeated.

## This is explicitly NOT multi-tenancy

There is no organization-aware authentication, no per-tenant data model, no
expectation of more than a small, fixed set of environments, and no attempt
to make every module demo-aware. Concretely, this sprint does not add:

- organization-scoped auth or session state (a user's role is still global,
  not "role within organization X");
- a generic N-tenant data model (the demo repository is a hand-written
  adapter over Blueprint-compiled tables, not a generic multi-tenant query
  layer);
- demo support for every module — Issues/Tasks/Vendors/Checkout are
  explicitly unsupported in a demo environment (see Capabilities below),
  not half-wired against Bayview's real, unscoped tables.

ABC University is a **synthetic demo environment for founder testing**, not
a production tenant, not a real customer, and not evidence that HousingOps
is multi-tenant today.

## The two environments

### Bayview (legacy adapter — `lib/environment/bayview/`)

A thin wrapper over the **existing, unmodified** `lib/queries/units.ts` /
`data/units.ts` / `data/inventory-selection.ts` / `data/inspections.ts`
modules. Every method delegates verbatim; Bayview's behavior is
byte-for-byte identical to before this sprint. This satisfies the sprint's
explicit instruction: "if its current source remains `data/units.ts`, wrap
it behind the new repository/provider rather than rewriting it
immediately."

### Blueprint demo (`lib/environment/demo/`)

Reads whatever Blueprint was last compiled into `db/demo.db` (Sprint 22)
through the exact same canonical shapes (`UnitBuilding`/`UnitDetail`/
`UnitOperationalDetail` from `data/units.ts`, widened from Bayview-only
string literals to plain `string` fields — see `data/units.ts`'s own
comments) — so the **same** Units/Readiness/Unit-detail UI components
render either source unmodified (Section 7's core proof).

Two fields on a Blueprint space are carried separately and deliberately
never conflated:

- `rawLabel` — the label exactly as compiled into the physical `spaces`
  table (the Blueprint's raw `display_label`, e.g. "Bedroom A").
- `displayLabel` — that same label with any Terminology substitution
  applied at *read* time (e.g. "Bed Space A").

A Terminology row renames the *term* ("bedroom" → "Bed Space"), not a
specific space's whole label — substitution happens by replacing the
matched term's own text within the original label, which is what keeps
"Bedroom A" → "Bed Space A" (not the wrong, generic "Bed Space" for every
bedroom). See `lib/environment/demo/repository.ts`'s `terminologyLabel`.

**Known, deliberate implementation tradeoff:** rather than refactor
`lib/queries/units.ts` into a generic factory parameterized by database
connection and structural source, `lib/environment/demo/mapping.ts`
re-implements the same readiness-derivation logic (inspection/issue
overlay → `UnitReadinessStatus`) against `db/demo.db`'s identical schema.
This duplicates roughly 150 lines of logic between the two files instead of
sharing one, but avoids the risk of a shared-factory refactor subtly
changing Bayview's behavior for its ~1,500 real units under sprint time
pressure. A future sprint could unify these once the pattern is proven
stable in production use.

## Environment identity (Section 3)

```
bayview        type: legacy           displayName: "Bayview Housing"
demo-abc-university  type: blueprint-demo   displayName: "ABC University"
```

A demo environment's `id`/`displayName`/`organizationKey` always come from
the compiled Blueprint's own `organizations` row (`lib/environment/demo/registry.ts`)
— never hardcoded to "ABC University." A differently-named Blueprint
produces a differently-named environment automatically.

## Environment selection (Section 4)

- A plain `housingops_environment` cookie (`lib/environment/resolve.ts`)
  records which environment a session is using. It is never trusted blindly:
  every read validates the requested id against `listAvailableEnvironments()`
  and falls back to Bayview for anything invalid, stale, or unavailable
  (`pickEnvironment`, unit-tested in `lib/environment/__tests__/run.ts`).
- Switching (`lib/actions/environment.ts`) never mutates either
  environment's data — it only writes which one the cookie points at.
- The switcher itself lives in `components/auth/AccountPanel.tsx` (the
  sidebar footer every signed-in user already sees on every page) precisely
  so nobody can forget which environment is active — a demo environment
  additionally gets a loud, dedicated banner (`components/environment/EnvironmentBanner.tsx`)
  on every operational page.
- Environment switching (viewing) requires the same policy as Blueprint
  preview — Supervisor + Admin. Actually *generating/resetting* a demo
  environment stays Admin-only (Sprint 22's existing, stricter policy,
  unchanged by this sprint).

## Production restriction (Section 5)

Demo browsing reuses Sprint 22's `BLUEPRINT_DEMO_ENABLED` flag
(`isDemoGenerationAllowedInThisEnvironment`, gated on
`NODE_ENV=production`) rather than introducing a second flag — this
sprint's explicit decision is that **one** flag governs both "may this
process generate a demo environment" and "may this process expose demo
browsing." No Render environment variable was added or changed to make
this decision; in production, absent that flag, only Bayview is ever
listed as available, even if `db/demo.db` happens to exist on disk.

`lib/environment/demoConnection.ts`'s `withDemoDb` never falls back to any
other database when `db/demo.db` doesn't exist — it returns `null`, and
every caller treats that as "no demo environment available, generate one
through Blueprint locally," never as "silently use Bayview data instead."

## Capabilities (Section 19)

```ts
type EnvironmentCapabilities = {
  inventory: boolean;
  inspections: boolean;
  readiness: boolean;
  issues: boolean;
  tasks: boolean;
  vendors: boolean;
  checkout: boolean;
  assistantFullDomain: boolean;
};
```

Bayview: everything `true`. Demo: `inventory`/`inspections`/`readiness`
`true`, everything else `false`. Pages check the relevant capability at the
top and render `components/environment/UnsupportedInDemo.tsx` instead of
ever calling the underlying (Bayview-scoped, unqueried-for-demo) query —
leak-proof by construction (the query is never invoked), not by filtering
a result after the fact.

The Inspections **list/detail** pages are a deliberate partial exception:
inspections run against a demo unit really are saved to `db/demo.db` and
really affect that unit's readiness (see below), but the history/browsing
UI for reviewing past inspections isn't wired to read demo data yet — it
says so honestly (`reason` prop on `UnsupportedInDemo`) rather than
claiming inspections aren't supported at all.

## Inspections actually write to the demo environment (Section 9)

Because `db/demo.db` carries the exact same Drizzle schema as the real
database, `lib/actions/inspections.ts`'s `saveInspection` branches on the
active environment and, for demo, writes through `withDemoDb` to the SAME
isolated file Sprint 22 already proved safe (physically separate, never
`DATABASE_URL`) — re-validating the building/unit/checklist server-side
from the environment repository, exactly like the Bayview path does
against its own hardcoded data, rather than trusting anything the client
sent. This means a founder can actually run and submit a full inspection
against ABC University and see Units/Readiness reflect it immediately.

New Inspection's cascading Location → Building → Unit → Spaces selector
(`components/inspections/NewInspectionForm.tsx`) accepts an optional
`environmentUnits` prop, computed server-side only for a demo environment
(`app/inspections/new/page.tsx`); when absent, every code path is
byte-for-byte what it was before this sprint (Bayview still resolves its
selection tree client-side via `data/inventory-selection.ts`, unchanged).

## Jarvis context bridging (Section 10)

Sprint 21's inspection-intelligence engine (`lib/inspection/`) was already
alias-aware — `spaceReference.ts`'s `findGenericSynonymMatch` already
accepted a `SpaceAliasMap` and its own comment anticipated
"institution-configured aliases." `lib/environment/inspectionContext.ts`
proves that input can be built correctly from Blueprint configuration:
`buildSpacesInOrder` / `buildSpaceAliasMap` / `createEnvironmentInspectionSession`
turn an `EnvUnitInspectionSelection` into exactly the inputs
`createInspectionSession` and the alias resolver expect. This is
configuration-aware *plumbing*, not a new language-understanding cycle —
zero changes to `lib/inspection/`'s own logic.

## AI Assistant data isolation (Section 14)

`lib/assistant/knowledge/planner.ts` gates on `KnowledgeContext.environment`:
when the active environment isn't `assistantFullDomain`, only three
inventory aggregate-count capabilities (`total-units`, `building-count`,
`total-floor-count`) answer, using environment-derived numbers passed in
via `organizationSummary` — every other capability (including
`unitsInBuilding`/`compareUnitCounts`, which still resolve building names
against Bayview's own signal-matching) is refused with an explicit
"the `<environment>` demo environment doesn't have `<domain>` data yet"
message before any handler runs a query, not filtered out of a result
afterward.

## Known limitations

- The Bayview/demo readiness-derivation logic is duplicated rather than
  shared (see "Blueprint demo adapter" above).
- Inspection history browsing (`/inspections`, `/inspections/[id]`) isn't
  wired to demo data yet, even though inspections themselves are real.
- Only 3 of the assistant's ~30 capabilities are demo-aware; the rest
  refuse rather than risk answering the wrong environment's building.

**Resolved in the Sprint 23 isolation closeout:** the New Inspection page
previously queried Bayview's live-rename overlay
(`getBuildingDisplayNames()`/`getUnitDisplayNames()`) unconditionally, even
when a demo environment was active (harmless — the result was simply
unused in that path — but against the spirit of strict isolation). Fixed
by adding `OperationalRepository.getDisplayNameOverlays()`: Bayview's
implementation calls the real overlay queries; the demo implementation
returns empty maps without ever touching Bayview's database. The page now
calls `repository.getDisplayNameOverlays()` instead of importing
`lib/queries/inventory-names.ts` directly — the environment abstraction
owns the decision, not a page-level `if (demo)`. Proven with instrumentation
at the `better-sqlite3` connection level (not just by checking displayed
data) in `lib/environment/__tests__/run.ts`.

## Path toward a real multi-university platform

```
HousingOps Platform
      ↓
Organization Environment      <- this sprint's seam
      ↓
Blueprint Configuration       <- Sprint 22
      ↓
Operational Repositories      <- this sprint
      ↓
Role-Specific Application
```

Today there are exactly two environment providers, hand-written. The
natural next step is *not* inventing a generic N-tenant abstraction
prematurely — it's proving this exact seam holds up under real founder
testing (multiple demo universities generated/reset repeatedly, real role
walkthroughs against a demo), then generalizing `OperationalRepository`
once the shape of "what a repository needs to support" is empirically
settled rather than guessed.
