# HousingOps — Pilot Test Checklist (Batch 9)

A step-by-step checklist for a supervisor/RA pilot session. Pairs with
`docs/PILOT_GUIDE.md` (the narrative version) and the in-app `/pilot` page
(the same walkthroughs with clickable links). Check items off as you go;
anything that doesn't behave as described is worth a feedback entry
(last section).

## Before you start

- [ ] You have a login (email + password) for at least one seeded role.
- [ ] You've skimmed "Known limitations" in `docs/PILOT_GUIDE.md` Section 5 or
      `/pilot`, so you know what's intentionally out of scope.

## RA walkthrough

- [ ] Signed in as RA (or the role you were given).
- [ ] Started a new inspection at `/inspections/new`.
- [ ] Typed free-text notes into the AI Notes Assistant and generated a draft.
- [ ] Saw the **AI Draft / Human review required / Preview only until
      approved** labels before applying anything.
- [ ] Reviewed and applied at least one drafted item.
- [ ] Submitted the inspection.
- [ ] Found a **Completed** inspection with a Failed finding and opened it.
- [ ] Used AI Suggestions to create an issue (and task, if suggested) from
      that finding.

## Supervisor walkthrough

- [ ] Signed in as Supervisor.
- [ ] Reviewed `/daily-summary`.
- [ ] Asked the AI Assistant (`/assistant`) at least one question.
- [ ] Opened `/administration/audit-log` and found a recent entry.
- [ ] Confirmed the entry's actor and human/AI origin looked correct.
- [ ] Resolved an open issue at `/issues`.
- [ ] Completed an active task at `/tasks`.

## Admin walkthrough

- [ ] Signed in as Admin.
- [ ] Reviewed the inventory verification reports on `/administration`.
- [ ] Made one deliberate change in the Inventory Admin Editor (rename or
      deactivate), understanding this touches real structural data, not mock
      data.
- [ ] Confirmed the change appeared in the audit log.
- [ ] Confirmed the change propagated to at least one other page (dashboard,
      units list, or a new-record form's building dropdown).
- [ ] Exported a report (PDF or CSV) from `/administration`.

## Mobile pass (optional but encouraged)

- [ ] Opened `/pilot` and `/feedback` on a phone or a narrow browser window —
      no cut-off buttons, no horizontal scrolling.
- [ ] Opened `/inspections/new` (AI Notes Assistant) at the same width.
- [ ] Opened `/assistant` (Supervisor Chat) at the same width.

## Feedback

- [ ] Sent at least one feedback entry at `/feedback`, in whichever category
      fits (Bug / Confusing / Suggestion / Praise / Other).
- [ ] If Supervisor or Admin: confirmed you can see "All pilot feedback" —
      every tester's entries, not just your own.
- [ ] If RA, Operations, or Vendor Coordinator: confirmed you only see your
      own submitted feedback, not everyone else's.

## Wrap-up

- [ ] Reported anything that broke, confused you, or worked especially well —
      as feedback in-app, not just verbally, so it's captured for the team
      reviewing pilot results.
