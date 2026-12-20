# Bayview HousingOps

A university housing operations platform covering inspections, work orders, vendor management, room readiness, and an AI-assisted operations assistant. Built solo over roughly two months (Next.js, TypeScript, SQLite/Drizzle ORM), with a deterministic rules engine for operational logic and the Anthropic API for natural-language phrasing and drafting on top of it.

This is a public extraction of a private development project. Building and location names have been replaced with fictional equivalents ("Bayview Housing," "Harborview," "Crestline Village"); all data shipped with this repository is synthetic. The original project's full commit history remains in a private repository.

## Problem statement

A housing operations team manages hundreds of units across a summer "turn" cycle: each room needs an inspection, any issues raised need a work order routed to a vendor, and a supervisor needs an accurate, real-time count of which units are ready for move-in versus blocked. Doing this by hand across spreadsheets and email threads makes it easy to lose track of which blocked units are actually resolved, and hard to answer a simple question like "how many units are ready in Harborview right now" without manually cross-referencing three different lists.

## Key features

- **Room readiness tracking** — live computation of ready / provisionally-ready / blocked / not-inspected counts per building, with blocker attribution (which open issue or vendor delay is holding a unit back).
- **Inspection workflow** — structured inspection forms with configurable item sets per housing type, AI-assisted drafting of inspection items from free-text notes.
- **Work orders and vendor management** — issue-to-task-to-work-order pipeline with vendor assignment and reinspection tracking.
- **Operations assistant** — a chat-style assistant that answers operational questions ("which buildings have the most blocked units," "what's today's task load") by querying live data through a deterministic knowledge layer, then using Anthropic to phrase the answer and draft suggestions — not to decide the answer itself.
- **Role-based access** — five roles (RA, operations, supervisor, admin, vendor coordinator) with independent page-level and assistant-domain permission models.
- **Daily operations summary and reporting** — a daily digest view and exportable reports (PDF/Excel) for building-level status.

## Architecture

```mermaid
graph TD
    Browser["Browser — React 19"]
    Pages["Next.js App Router — Pages & Server Components"]
    Actions["Server Actions — 53 functions across 15 modules"]
    Routes["REST routes — /api/health, /api/me, /api/reports, /api/attachments"]
    AuthLayer["Auth — custom JWT session, 5 roles"]
    Planner["Operational Knowledge Planner — deterministic"]
    Tools["Knowledge Tools — readiness, inspections, vendors, tasks, issues, daily ops"]
    Anthropic["Anthropic API — structured JSON output"]
    Local["Local Deterministic Provider — offline fallback, $0 cost"]
    ORM["Drizzle ORM"]
    DB[("SQLite — 28 tables")]
    Eval["AI Evaluation Harness — 131 scenarios, 5 graders"]

    Browser --> Pages
    Pages --> Actions
    Pages --> Routes
    Actions --> AuthLayer
    Routes --> AuthLayer
    AuthLayer --> ORM
    Pages --> Planner
    Planner --> Tools
    Tools --> ORM
    Planner -->|"phrase answer / draft suggestion"| Anthropic
    Planner -->|"if no API key"| Local
    ORM --> DB
    Eval -. grades .-> Planner
    Eval -. grades .-> Anthropic
    Eval -. grades .-> Local
```

The Anthropic API is never the source of truth for an operational answer. The planner resolves the actual numbers from the database deterministically first; Anthropic is only used to phrase that answer in natural language, draft inspection-item suggestions from free text, or suggest issue-to-task mappings — all through schema-validated structured outputs, not open-ended tool-calling. If no API key is configured, a local deterministic provider produces the same shape of output with canned phrasing, so the app runs fully offline.

## Technology stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS |
| Database | SQLite (`better-sqlite3`) via Drizzle ORM |
| Auth | Custom JWT session (`jose`), httpOnly cookie, 7-day expiry |
| AI | `@anthropic-ai/sdk`, structured JSON-schema outputs; local deterministic fallback provider |
| Testing | Custom `node:assert` self-test harnesses, Playwright (e2e), a custom-built AI evaluation harness |
| Reporting | `@react-pdf/renderer`, `exceljs` |
| CI | GitHub Actions — lint, self-tests, build, Playwright e2e on every push/PR |

## Engineering decisions and trade-offs

- **SQLite over Postgres.** The app runs with zero external infrastructure — clone, install, migrate, seed, run. The trade-off is a single-writer database with no built-in horizontal scaling; a production deployment serving more than one physical database file would need a Postgres migration, which the schema is organized to make straightforward (no SQLite-specific query patterns outside the Drizzle layer).
- **Server Actions over a conventional REST API.** Most mutations are Next.js Server Actions (53 functions across 15 files) rather than REST endpoints, because the UI and the mutation logic live in the same type-safe boundary with no separate API client layer to maintain. Only four routes are true REST endpoints (health check, session info, report generation, attachment download) — anything a non-browser client would need to call directly. The trade-off is that this app doesn't expose a conventional API surface for third-party integration without additional route handlers.
- **Deterministic planner, not an autonomous AI agent.** Operational questions ("how many units are blocked") are answered by direct, auditable database queries. Anthropic's role is constrained to phrasing and drafting through structured JSON-schema outputs, never open-ended tool-calling against the database. This was a deliberate trade-off: it's slower to extend (each new capability needs a planner entry, not just a better prompt) but it means the assistant can never return a wrong number because a model hallucinated a query.
- **Partial multi-tenancy.** Fourteen of 28 tables carry an organization-scoping column, and a second synthetic demo organization is isolated via a physically separate database file rather than row-level tenant isolation. This is an honest limitation, not a finished multi-tenant system — documented further below.

## Database architecture

28 tables via Drizzle ORM, grouped by domain:

| Domain | Tables |
|---|---|
| Identity & organization | `organizations`, `roles`, `users`, `role_configurations` |
| Property structure | `locations`, `housing_areas`, `buildings`, `floors`, `unit_rooms`, `spaces`, `floor_plans`, `floor_plan_space_templates` |
| Inspections | `inspections`, `inspection_items`, `inspection_config_items`, `terminology_mappings` |
| Operations | `issues`, `tasks`, `checkout_records`, `vendors`, `work_orders` |
| Blueprint / configuration | `blueprint_provenance`, `pill_versions` |
| Audit & support | `audit_logs`, `attachments`, `import_batches`, `feedback`, `simulation_clock` |

Seven migrations move the schema from its initial shape through role configuration, inspection item generalization, and blueprint provenance tracking.

## API documentation

**REST routes** (the only true HTTP method+path endpoints):

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness/readiness check, used by uptime monitoring |
| GET | `/api/me` | Current session identity |
| GET | `/api/reports/[kind]` | Generates a PDF/Excel report by kind |
| GET | `/api/attachments/[attachmentId]` | Streams an uploaded attachment |

**Server Actions** (the real mutation surface — invoked directly from client components, not addressable over HTTP by external clients): 53 functions across `lib/actions/` covering checkout (11), work orders (7), tasks (7), issues (7), inventory administration (5), blueprint configuration (3), auth (3), AI drafting/suggestions (4), and single-purpose actions for environment switching, feedback, and inspection summaries.

## Installation

Requires Node.js 20+.

```sh
git clone <this-repo>
cd housingops-app
npm install
cp .env.example .env.local   # no values are required to run locally
npm run db:migrate
npm run db:seed      # populates synthetic demo data
npm run dev
```

The app runs fully offline with no API key set — the AI assistant falls back to the local deterministic provider. To exercise the real Anthropic integration, set both `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` in `.env.local`. The cost-estimation scripts (`npm run ai:verify-anthropic`, `npm run ai:eval -- --provider anthropic ...`) look up real per-token pricing by model ID and refuse to run against a model they don't have a verified rate for, rather than silently guessing — see `scripts/verify-anthropic.ts` and `scripts/evaluate-ai.ts`.

## Demo instructions

Seeding creates 5 users (one per role) sharing the documented placeholder password `housingops-dev` — not a real secret, just a fixed local-dev value. Sign in as each to see the role boundary: a supervisor sees portfolio-wide readiness and can run the assistant; a vendor coordinator sees only vendor-facing views; an RA has no assistant access at all, by design. The seeded portfolio: 31 buildings, 69 floors, 1,496 units/rooms, 2,805 spaces, 75 inspections, 36 issues, 18 tasks, 8 vendors, 11 work orders, 125 checkout records.

## Testing and verified results

All results below were independently re-run against this codebase, not copied from prior notes.

| Suite | Result |
|---|---|
| Custom self-test harnesses (7 suites: blueprint, inspection, simulation, knowledge, pill, inspection-ux, environment) | 300 assertions, all passing |
| Playwright e2e — smoke suite | 24/24 passing |
| Playwright e2e — full suite | 11 specs, 44 test definitions (not all executed in this environment — see Limitations) |
| AI evaluation harness — local deterministic provider | 131/131 scenarios passing (this measures the deterministic planner and output-shape correctness, not real-model language quality) |
| AI evaluation harness — real Anthropic sample | A 6-scenario smoke sample passed 6/6 at $0.0095 total cost. This is not a statistically meaningful accuracy measurement against the full scenario set — no full-suite real-model run has been performed, and none is claimed here. |
| Build / lint / typecheck | All pass, clean install |

No code coverage tooling is used in this project; "tests passing" refers to the counts above, not a coverage percentage. `npm audit` reports some remaining findings in upstream dependencies after applying all non-breaking fixes — see Limitations.

## Screenshots

All captured locally against seeded synthetic data — no real names, buildings, or records.

**Dashboard**
![Dashboard](screenshots/dashboard.png)

**AI operations assistant**
![AI assistant](screenshots/ai-assistant.png)

**Tasks (closest equivalent to a scheduling view — there is no dedicated calendar feature)**
![Tasks](screenshots/tasks-schedule.png)

**Inspections**
![Inspections](screenshots/inspections.png)

**Building / unit management**
![Building management](screenshots/building-management.png)

**Room readiness map**
![Room readiness](screenshots/room-readiness.png)

**Daily summary (analytics)**
![Analytics](screenshots/analytics.png)

## Limitations and future improvements

- Multi-tenancy is architectural, not fully enforced — a second real organization writing to the same database would need additional row-level isolation work.
- No application-level code coverage measurement.
- No structured logging or observability stack — logging is console-based.
- The AI evaluation harness's only real-Anthropic data point is a small 6-scenario smoke sample; a full-suite run against the real model (rather than the local deterministic provider) would be needed before citing an actual LLM accuracy number.
- The full Playwright suite beyond the smoke spec was not re-executed for this README's verified-results table; see the test-results section of this repository's CI configuration for what runs on every push.
- A handful of `npm audit` findings remain in transitive dependencies of the Excel-export library after applying all non-breaking fixes; resolving them fully requires a major downgrade of that library and has been left as a deliberate, disclosed trade-off rather than an unannounced breaking change.

## License and attribution

See `NOTICE.md` for third-party dependency licenses. This project's own license has not yet been chosen — see the publication plan accompanying this repository for the options under consideration.
