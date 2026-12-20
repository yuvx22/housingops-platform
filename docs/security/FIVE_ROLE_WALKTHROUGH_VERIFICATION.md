# Five-Role Live Walkthrough — Batch 17 Stage B 17.6

**Date:** 2026-08-24
**Branch:** `docs/stage-b-five-role-walkthrough` (off `main` at `fde4996`, which includes the `loadAdminBuildingDetail` authorization fix from PR #14)
**Live target:** `https://housingops-app.onrender.com`

Covers Stage B item **17.6 (Five-Role Live Walkthrough)**: proving the deployed application enforces appropriate access for all five seeded production roles, and that PR #14's authorization fix behaves correctly live.

## Provenance

All results in this document are **founder verified** — every login, page visit, workflow attempt, and logout was performed directly by the founder in their own browser against the live production deployment, using credentials never shared with or known to the AI agent. Two follow-up technical clarifications (noted inline below) were **AI-agent verified** via read-only repository inspection, performed only to classify the founder's findings accurately — no code was changed to produce them.

## Expected authorization matrix (repository/CI verified, `lib/auth/permissions.ts`)

| Role | canAccessAdministration | canCreateOperationalRecords | canEditInventory |
| --- | --- | --- | --- |
| RA | false | true | false |
| Operations | false | true | false |
| Supervisor | true | true | false |
| Admin | true | true | true |
| Vendor Coordinator | false | false | false |

## Five-role result matrix (founder verified)

| Role | Login | Nav | Authorized pages | Unauthorized pages | Workflow | Logout / post-logout | Overall |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RA | Pass | Pass (static, expected) | Pass | Pass (Administration + Assistant both show restricted state) | Pass (created an operational record) | Pass | **PASS** |
| Operations | Pass | Pass | Pass | Pass | Pass | Pass | **PASS** — identical to RA, confirming the two roles currently share coarse permissions |
| Supervisor | Pass | Pass | Pass | N/A (Administration + Assistant are *authorized* for this role) | Pass | Pass | **PASS** — real Administration content shown; inventory editor correctly absent (Supervisor lacks `canEditInventory`); audit log accessible; real Assistant chat accessible |
| Vendor Coordinator | Pass | Pass | Pass (view-only) | Pass (Administration + Assistant restricted) | **Pass — correctly rejected** (attempted record creation was denied with a role-specific error, no record created) | Pass | **PASS** |
| Admin | Pass | Pass | Pass | N/A (full access) | Pass | Pass | **PASS** — inventory editor present and functional (building detail loads via the fixed `loadAdminBuildingDetail` action), audit log shows real entries, Assistant answers a supported question, operational record creation succeeds |

**All five roles: PASS on security/RBAC/basic-workflow grounds.** No authorization defect found live. This closes Stage B 17.6.

## Two product-quality findings (recorded separately from RBAC — neither blocks 17.6 closure)

These were both surfaced through genuine live use during the walkthrough, are unrelated to authorization/security, and are recorded here as Phase 2/3 roadmap input rather than Stage B defects. **Neither was fixed during this cycle**, per explicit scope.

### Finding 1 — AI Inspection Assistant / voice dictation quality (found during RA testing)

Founder-observed, live:
- Dictation/transcription was noticeably slow and weak at accurately capturing speech.
- A free-form dictation covering issues across multiple spaces was largely attributed to the Living Room instead of being decomposed into the correct spaces.
- Several issues from other rooms were effectively disregarded/misattributed during AI report generation.
- The preprocessing/redaction behavior appeared to replace ordinary housing terminology such as the word "unit" with a name-redaction placeholder or equivalent.

**Conclusion:** the current AI inspection assistant is not remotely at the founder's intended voice-first/"Jarvis" quality level and must not be represented as production-ready intelligence.

**AI-agent verified technical context** (read-only inspection, not a fix): the dictation feature (`components/inspections/AiNotesAssistant.tsx`) uses the browser's own built-in Web Speech API (`SpeechRecognition`/`webkitSpeechRecognition`), not a dedicated transcription pipeline — quality is inherently dependent on the browser/OS, not something HousingOps currently controls. Separately, the multi-space misattribution and "unit" redaction both match the known behavior of the local deterministic fallback engine (`lib/ai/localProvider.ts`, a keyword/clause-splitting heuristic, not an LLM) — specifically `redactLikelyNames` in `lib/ai/redact.ts`, whose small allow-list does not include "Unit". Which provider actually served the founder's test session (local fallback vs. the real Anthropic provider, which depends on whether `ANTHROPIC_API_KEY` is configured in Render's live environment) was not independently confirmed in this cycle.

**Roadmap disposition:** recorded as a future Voice Intelligence / "Jarvis" requirement — see `docs/VISION.md` Section 11 and master transfer document Section 46.5.

### Finding 2 — Operations Assistant grounding/knowledge-layer gap (found during Supervisor testing)

Founder-observed, live: the Supervisor AI Assistant answered some questions correctly but failed a basic operational question — the total number of HousingOps units.

**AI-agent verified technical context** (read-only inspection, not a fix): confirmed via `lib/assistant/exampleQuestions.ts` and `lib/assistant/groundedAnswers.ts` that the Assistant currently implements exactly four hard-coded intents (building risk, today's attention items, vendor-blocking work, walkthrough-ready units) with no general operational knowledge layer. A total-unit-count question was never in scope, so the observed refusal is expected current behavior, not a regression.

**Roadmap disposition:** recorded as a future canonical operational knowledge layer requirement — see `docs/VISION.md` (new Section 16) and master transfer document Section 46.4.

## Result

**Batch 17 Stage B 17.6 (Five-Role Live Walkthrough): COMPLETE.** All five seeded roles behave correctly against live production, including the `loadAdminBuildingDetail` authorization fix from PR #14. Two Phase 2/3 product-quality limitations were surfaced and recorded for future roadmap work; neither is a security defect and neither blocks Stage B closure.
