# HousingOps — Pilot Guide (Batch 9)

This is the orientation for a real supervisor or RA testing HousingOps for the
first time. It exists alongside the in-app **Pilot Guide** page (`/pilot`),
which covers the same ground with clickable links — read whichever is more
convenient, but come back here for the parts that are easier to explain in
prose (accounts, reset, what feedback to give).

---

## 1. What HousingOps is, in one paragraph

HousingOps is an operations platform for university housing turn management:
tracking a verified building/unit inventory, recording checkout status,
running move-out inspections, turning inspection findings into issues and
tasks, coordinating vendor work, and giving supervisors a daily readiness
picture. Everything in this pilot
uses **mock operational data** on top of a **verified structural inventory**
(real building/unit/room facts, no resident data) — see Section 5 for exactly
what that does and doesn't include.

## 2. Accounts and roles

Five roles are seeded, each with a distinct permission level
(`lib/auth/permissions.ts`):

| Role | Email | Can do |
|---|---|---|
| RA | `ra@housingops.dev` | Record checkouts, run inspections, log issues, create tasks |
| Operations | `operations@housingops.dev` | Same as RA |
| Supervisor | `supervisor@housingops.dev` | All of the above, plus Administration and the audit log |
| Admin | `admin@housingops.dev` | All of the above, plus the Inventory Admin Editor (rename/deactivate real inventory records) |
| Vendor Coordinator | `vendor-coordinator@housingops.dev` | Read-only across inspections/issues/tasks; manages vendor scheduling |

**Local development:** the shared password for every seeded account is
`housingops-dev` (see `db/seed/users.ts`), and the login page's dev role
switcher lets you sign in as any of the five with one click. The switcher is
automatically disabled outside development (`lib/auth/actions.ts`).

**A shared pilot environment (not your own laptop):** the dev switcher won't
be there — ask whoever stood up the environment for your account's email and
the password they set for it.

Pick the account that matches the workflow you're testing (Section 4), not
necessarily your real job title — testing the Admin workflow requires signing
in as Admin regardless of your actual role at the university.

## 3. What to try first — a five-minute tour

1. Sign in.
2. Open `/pilot` — the in-app Pilot Guide with the same three role
   walkthroughs as Section 4 below, each step linked directly to the page it
   describes.
3. Follow the walkthrough for your assigned role.
4. Open `/feedback` and send at least one note — even "this worked fine"
   confirms the account and workflow are healthy.

## 4. Role-specific walkthroughs

### RA — inspection to issue

1. `/inspections/new` — start a new inspection for any building/unit.
2. Type a few sentences of free-text notes into the **AI Notes Assistant**
   (e.g. "Kitchen sink is leaking badly, needs urgent repair") and generate a
   draft. The draft is always labeled **AI Draft / Human review required /
   Preview only until approved** — nothing is saved until you review and
   apply it.
3. Review the drafted items, apply the ones that look right, and submit the
   inspection.
4. Once an inspection reaches **Completed** status (every inspectable space
   has an item), open it and use **AI Suggestions** to turn a Failed finding
   into an issue — and a follow-up task, if the suggestion warrants one.

### RA / Operations — checkout to inspection handoff

1. `/checkout` — the checkout queue: summary cards for pending, completed,
   improper, damage/trash, and ready-for-inspection checkouts, plus a
   filterable/searchable list.
2. `/checkout/new` — record a checkout against a verified building/unit/room
   using the same location → building → unit selector as Issues and
   Inspections. Fill in the checklist (key/access status, trash present,
   damage noted, furniture concern, follow-up needed) and submit.
3. Open the checkout record and use the action bar to advance status, RA
   review, and key status, or toggle a finding.
4. Use **Handoff to Inspection** to move a checkout into the existing
   Inspections workflow, or use the quick-action bar to log an issue or
   create a task straight from the checkout record.
5. Open the unit's page (`/units/<building>/<unit>`) and confirm the
   checkout record shows up in the unit's **Checkout Record** section.

### Supervisor — daily oversight

1. `/daily-summary` — the day's readiness picture across buildings.
2. `/assistant` — ask the AI Assistant a portfolio question (there are
   example questions to click if you're not sure what to ask). Answers are
   grounded in the same data you can see elsewhere in the app — the assistant
   doesn't invent numbers.
3. `/administration/audit-log` — find a recent action (yours or someone
   else's) and confirm it's attributed correctly, including whether it was
   human- or AI-originated.
4. Resolve an open issue (`/issues`) or complete an active task (`/tasks`).

### Admin — inventory and reporting

1. `/administration` — review the verified inventory reports (floor plan
   coverage, physical inventory summary, StarRez floor-plan comparison).
2. Use the **Inventory Admin Editor** (Admin-only, bottom of the same page)
   to rename or deactivate a real unit/building record.
   **Do not change verified inventory records as part of a pilot test unless
   you intend the rename to stick** — this is real structural data, not mock
   data, and edits are immediate and logged.
3. Confirm the change shows up in the audit log and propagates to every page
   that displays that building/unit name (dashboard, units list, new-record
   forms).
4. Export a report — portfolio readiness or inventory audit, PDF or CSV —
   from the same page.

## 5. Known limitations — read this before you report something as broken

- **Single pilot cohort.** No multi-university/multi-organization onboarding
  exists yet — this is one organization's data.
- **No resident PII, booking data, occupancy data, gender, room-space IDs,
  raw PDF data, or raw StarRez source data anywhere in the app**, by design
  (`docs/ENGINEERING_GUIDELINES.md`). If you're looking for that kind of information, it's
  correctly absent, not missing.
- **Operational data (inspections, issues, tasks, vendors) is deterministic
  mock data.** It's realistic in shape but not a real move-out season.
- **The verified inventory (buildings/floors/units/rooms) is real structural
  data**, separate from the mock operational layer above it — this is why
  Admin edits to it are treated much more carefully than mock-data actions.
- **AI features (Notes Assistant, Suggestions, Supervisor Chat) run on a
  deterministic local provider unless this environment has an Anthropic API
  key configured.** Both modes are safe and constrained to real data — the
  local provider just won't be quite as fluent on ambiguous phrasing. If
  responses feel a little mechanical, that's expected in local-provider mode,
  not a bug.
- **Evidence uploads and the database live on local disk in this
  environment.** They persist across restarts here, but this is not a
  cloud-storage backend — see `docs/DEPLOYMENT_READINESS.md` if you're
  evaluating this for a real deployment.
- **No email or push notifications.** Everything (audit trail, feedback) is
  reviewed inside the app.

If something you hit doesn't match this list, that's exactly the kind of
thing to put in feedback (Section 7).

## 6. Demo reset — how it works and why there's no button for it

There is deliberately **no in-app button** that wipes or resets demo data.
A misclick on a shared pilot environment could destroy every other tester's
work mid-session, so reset is a terminal action for whoever operates the
environment, not a click for testers:

- `npm run db:seed` — re-seeds inventory, users, and operational data in
  place. Idempotent (safe to run repeatedly); this is the one to use if
  demo data has drifted but you don't need a hard reset.
- `npm run db:reset` — deletes the local SQLite file and its WAL/SHM
  sidecars, re-runs migrations, then re-seeds from scratch. Use this for a
  fully clean slate.

If you're a tester and think demo data needs resetting, say so in feedback
(Section 7) rather than trying to force it from the UI.

## 7. What feedback to give

Use `/feedback` (also linked from `/pilot` and the sidebar). Pick whichever
category fits and be specific — "the due-date field confused me" is more
useful than "confusing UI":

- **Bug** — something didn't work, an error appeared, or data looked wrong.
- **Confusing** — you weren't sure what to click, or a label/status didn't
  make sense.
- **Suggestion** — an idea for something that would help, even outside this
  pilot's current scope.
- **Praise** — something that worked well. This matters as much as bug
  reports — it tells us what not to change.
- **Other** — anything that doesn't fit the above.

The optional "Where in the app?" field just needs to be a page name or a
short path (e.g. "Inspections / New inspection") — enough for whoever reads
it to find the same screen.

Feedback is stored in this environment's database only. Supervisor and Admin
accounts can see everyone's feedback on the same page (`/feedback`); every
other role sees only what they personally submitted. **Do not put resident
names, emails, or any personal data in a feedback message** — the same rule
that applies to the rest of the app applies here.
