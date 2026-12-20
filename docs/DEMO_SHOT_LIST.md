# HousingOps — Demo Shot List

Capture checklist paired with [`DEMO_SCRIPT.md`](./DEMO_SCRIPT.md). Use this
when recording video or grabbing individual screenshots — for each other,
each of these can also be captured automatically by
[`e2e/demo-video.spec.ts`](../e2e/demo-video.spec.ts) (`npm run test:e2e --
demo-video`).

Account: **Supervisor demo user** (`supervisor@housingops.dev`), seeded
data only. No PII, no API keys, no raw report exports — see the "Keep it
safe" section in `DEMO_SCRIPT.md`.

| # | Screen | Route | Shot | Notes |
|---|--------|-------|------|-------|
| 1 | Login | `/login` | Full sign-in form + dev role switcher | Do not show real credentials |
| 2 | Dashboard | `/` | Command Center hero + metric cards | Readiness %, open issues/tasks |
| 3 | Readiness Map | `/readiness-map` | Area/building readiness board | Highlight highest-risk buildings panel |
| 4a | Units — list | `/units` | Building cards grid | Verified inventory badge visible |
| 4b | Units — building | `/units/[buildingId]` | Readiness distribution + floor stack | First seeded building |
| 4c | Units — unit | `/units/[buildingId]/[unitId]` | Unit detail card | First unit in that building |
| 5a | New Inspection — form | `/inspections/new` | Location/Building/Unit selectors filled | |
| 5b | New Inspection — AI draft | `/inspections/new` | AI Draft labels + generated items | Must show "Human review required" + "Preview only until approved" |
| 5c | New Inspection — applied | `/inspections/new` | "Applied N AI-drafted item(s)" confirmation | |
| 6 | Inspection detail — AI suggestions | `/inspections/[inspectionId]` | Generated suggestion cards (duplicate or new) | Use a seeded completed inspection |
| 7 | Issues | `/issues` | Issues list with filters | |
| 8 | Tasks | `/tasks` | Tasks list with filters | |
| 9a | Supervisor AI Assistant — grounded answer | `/assistant` | Prompt + cited answer | Citation link to a unit/issue/task |
| 9b | Supervisor AI Assistant — refusal (optional) | `/assistant` | "No matching data — refused rather than guessing" | Shows the assistant won't hallucinate |
| 10 | Audit Log | `/administration/audit-log` | Entry table | Read-only, human + AI actor column |
| 11 | Pilot Guide | `/pilot` | Role walkthroughs + known limitations | Close on "Send feedback" link |

## Output locations (automated run)

`e2e/demo-video.spec.ts` writes to `test-results/demo-capture/` (already
git-ignored):

- `NN-<step-name>.png` — one screenshot per row above
- `video.webm` per test, under Playwright's own `test-results/<test>/`
  folder (video recording is turned on with `test.use()` inside
  `demo-video.spec.ts` only — the rest of the e2e suite is unaffected)

Nothing under `test-results/` is committed — treat captures as local
artifacts for editing into the final demo video.
