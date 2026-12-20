# HousingOps — Demo Script

A talk track for recording or live-presenting the HousingOps MVP. Pairs with
[`DEMO_SHOT_LIST.md`](./DEMO_SHOT_LIST.md) (what to capture at each step) and
the optional [`e2e/demo-video.spec.ts`](../e2e/demo-video.spec.ts) helper
(automated walkthrough with screenshots/video).

Total run time: **6–8 minutes** at a comfortable narration pace.

## Before you record

- Use a freshly seeded database: `npm run db:reset`.
- Sign in as the **Supervisor** demo account (`supervisor@housingops.dev` /
  `housingops-dev`, seeded by `npm run db:seed`) — Supervisor can access
  every screen in this script, including Administration and the AI
  Assistant. Do not use or reveal any real account credentials.
- Everything on screen is seeded mock data. See "Keep it safe" below before
  you hit record.

## Keep it safe — read before recording

- **No PII / no resident data.** The product intentionally excludes
  resident personal data from the MVP (see `docs/ENGINEERING_GUIDELINES.md`). Don't type any
  into free-text fields (notes, feedback, chat) while recording.
- **No API keys or secrets.** Never show `.env*` files, terminal output
  containing `ANTHROPIC_API_KEY` or similar, or browser dev tools/network
  tabs where a key could appear in a request header.
- **No raw report exports.** Don't open or narrate the contents of files
  under `/api/reports/*` or downloaded PDFs on screen — reference the
  feature by name ("Supervisors can export a readiness report") instead of
  showing generated file contents.
- Stick to the seeded demo accounts (`ra@housingops.dev`,
  `operations@housingops.dev`, `supervisor@housingops.dev`,
  `admin@housingops.dev`, `vendor-coordinator@housingops.dev`, all with
  password `housingops-dev`). These are local dev-only mock accounts, not
  real people.

## Script

### 1. Login (`/login`)
"HousingOps is a university housing operations platform for summer turn
management." Show the sign-in form and the dev role switcher (local dev
only). Sign in as **Supervisor**.

### 2. Dashboard (`/`)
"This is the Command Center — a supervisor's daily view." Call out the
readiness percentage, open issues/tasks counts, and the activity feed. Note
the confirmed structural baseline (buildings, physical units) is verified
inventory, not resident data.

### 3. Readiness Map (`/readiness-map`)
"The Graphical Readiness Map rolls building-level readiness up by housing
area, and flags the highest-risk buildings first." Hover a building tile to
show the readiness legend/colors.

### 4. Units → Building → Unit (`/units` → `/units/[buildingId]` →
`/units/[buildingId]/[unitId]`)
"Units is the verified structural inventory — buildings, floors, and
physical rooms, with no resident data attached." Click into a building to
show readiness distribution and floor stack, then click into a single unit
to show its inspection/issue history at the room level.

### 5. New Inspection with AI notes (`/inspections/new`)
"RAs run inspections and can hand the AI assistant free-text notes instead
of clicking through every field." Select a location, building, and unit.
Type a short, generic note (e.g. "Kitchen sink is leaking and needs
repair. Living room has trash on the floor.") — no resident names, no
real addresses. Click **Generate AI Draft** and narrate the labels: *AI
Draft*, *Human review required*, *Preview only until approved*. Apply the
reviewed items.

### 6. Inspection detail → AI issue/task suggestions
(`/inspections/[inspectionId]`)
Open a completed inspection. Click **Generate AI Suggestions** and show how
the assistant either points at an existing issue ("Existing issue found")
or proposes a new one ("AI Suggested") — always with a human accept step,
never auto-created.

### 7. Issues (`/issues`)
"Issues are the operational record of anything blocking a unit from being
ready." Show the list, filters, and one issue detail.

### 8. Tasks (`/tasks`)
"Tasks track the work needed to clear those issues — assigned to RAs,
Operations, or vendors." Show the list and one task detail.

### 9. Supervisor AI Assistant (`/assistant`)
"This is grounded in real seeded data — it always cites the
building/unit/issue/task it's answering from, and refuses to answer
questions it has no data for." Click a suggested prompt (e.g. *"Which
buildings are most at risk?"*) and show the citation link. Optionally show
the refusal behavior with an out-of-scope question.

### 10. Audit Log (`/administration/audit-log`)
"Every mutation — human or AI — is recorded here: who, when, and what
changed. Read-only, and it's how we keep the AI features auditable."

### 11. Pilot Guide (`/pilot`)
"This is the reference document pilot users get — role-specific
walkthroughs, known limitations, and how to send feedback." Close on the
**Send feedback** link.

## Wrap-up line

"Everything you just saw runs on seeded mock data — no resident PII, no
external integrations yet. That's deliberate: HousingOps is built for a
database + StarRez integration phase after this pilot."
