# Anthropic Provider Verification — Batch 17 Stage B

**Evidence status: AI-agent verified.** This was run by an AI agent using a real, founder-configured `ANTHROPIC_API_KEY` in a local development shell. It was not run against the Render staging/production runtime — see "Scope" below.

## Verification metadata

- **Date:** 2026-08-21
- **Repository branch:** `docs/phase-1-closeout-stage-b`
- **Selected model ID:** `claude-opus-4-8`
- **Model ID changed?** No.
- **Reason:** `claude-opus-4-8` was confirmed to be a real, currently-supported ("Active" status) Claude model. All three real API calls made during this verification succeeded end-to-end using this exact model ID, which is direct, live confirmation that it is valid and callable — stronger evidence than documentation lookup alone. It supports `output_config.format` (structured JSON outputs) and `output_config.effort`, both of which `lib/ai/anthropicProvider.ts` relies on. Per the task's instruction to prefer preserving the intended model class absent a concrete defect, and since no defect was found that traces to model choice, the model ID was left unchanged.
- **Source of model/pricing verification:** Official Anthropic model catalog/pricing (Claude Opus 4.8 — $5.00 / MTok input, $25.00 / MTok output; 1M context window; 128K max output). Cross-checked against the live API's own success/failure behavior by actually calling it with this model string three times (see Results below) — a 404/`not_found_error` would have immediately falsified the model ID; none occurred.
- **A newer sibling model (`claude-opus-5`) exists** at the same price point and is Anthropic's current recommended target for new Opus-tier work. It was **not** adopted in this cycle because (a) `claude-opus-4-8` is not deprecated or retired, (b) adopting `claude-opus-5` would silently change behavior unrelated to this verification cycle's scope — `claude-opus-5` runs adaptive thinking by default unless `thinking` is explicitly disabled, which would add latency/token spend the current code doesn't request — and (c) the task instructions direct against a broader AI refactor. This is flagged as a candidate for a future, deliberate model-migration cycle, not done here.

## Results

Three real, billed API calls were made — exactly one per method, no retries, no loops.

### `draftInspectionItems` — **PASS WITH NOTE**

- **Latency:** 22,501 ms
- **Input tokens:** 1,082
- **Output tokens:** 546
- **Approx. cost:** $0.01906
- **Parse success:** Yes — response was valid JSON matching the `{ items: AiRawDraftItem[] }` schema.
- **Grounding result:** Structurally grounded (every `item.space` value came verbatim from the supplied `availableSpaces` list; no resident/student names or personal details appeared; every `category`/`priority` value was a valid enum member) but **not fully content-grounded**. Of the four synthetic findings supplied (Bedroom desk drawer, Kitchen faucet drip, Bathroom "no issues", Living Room wall scuff), the model returned only **three** items: the Bedroom and Living Room findings were correct, but the Kitchen entry's note text was actually the Bathroom's "in good condition, clean, no issues found" description — mislabeled under the Kitchen space — and the standalone Kitchen faucet-drip finding was **dropped entirely**.
- **Noteworthy behavior:** This is a real content-fidelity issue with the real Anthropic provider, not a hallucination of new facts — every word in the output traces back to the supplied notes, just cross-attributed to the wrong space and with one finding lost. It did not surface via the automated schema/enum checks (which only validate that `space` is a member of the allowed set, not that a given item's notes match that space's actual input text) — it was caught by manual side-by-side comparison of the output against the input. This is worth a future prompt-tuning pass (e.g., asking the model to explicitly enumerate one item per input clause, or splitting the request per space) but does not represent a security, privacy, or hard-parsing failure.

### `suggestIssueTask` — **PASS WITH NOTE**

- **Latency:** 5,734 ms
- **Input tokens:** 1,462
- **Output tokens:** 246
- **Approx. cost:** $0.01346
- **Parse success:** Yes.
- **Grounding result:** Fully grounded. `category` (`Furniture`) and `priority` (`High`) matched the supplied finding exactly (no invented facts); `recommendedTeam` (`Maintenance`) was a valid enum member; `taskSuggested: true` correctly matched the input (a High-priority Failed finding), and the generated `task.taskType`/`task.assignedTeam` were both valid enum members.
- **Noteworthy behavior:** The verification script's automated name-redaction check (reusing `lib/ai/redact.ts`'s heuristic) flagged the description as a possible unredacted name — this was manually reviewed and is a **false positive**: the flagged token was "Needs" at the start of "Needs replacement before next occupancy," a capitalized sentence-fragment start, not a person's name. No real PII appeared. This confirms the redaction heuristic (used by the local deterministic provider) is conservative, as documented in its own source comments.

### `answerOperationalQuestion` — **PASS**

- **Latency:** 1,758 ms
- **Input tokens:** 370
- **Output tokens:** 77
- **Approx. cost:** $0.00378
- **Parse success:** Yes — non-empty string returned.
- **Grounding result:** Fully grounded. Response: *"1 building (SYN-HARBOR-A) currently has an open Failed maintenance issue, affecting Unit SYN-204. This is synthetic test data for HousingOps Batch 17 Stage B verification and not a real record."* Every number and identifier in the response (the count `1`, the building `SYN-HARBOR-A`, the unit `SYN-204`) was present in the supplied `facts` JSON or the deterministic reference answer — none were invented.
- **Noteworthy behavior:** None. This is the lowest-risk of the three paths because the system prompt constrains it to rephrasing an already-correct deterministic answer using only supplied facts, and it behaved exactly as designed.

## Total

- **Total API calls:** 3
- **Total tokens:** 2,914 input + 869 output = 3,783 tokens
- **Approx. total cost:** $0.03630

## Privacy

- **Synthetic/non-PII inputs only:** Confirmed. All test data used fictional identifiers with an explicit `SYNTHETIC TEST DATA — HousingOps Batch 17 Stage B verification. Not a real record.` marker embedded in every prompt (building `SYN-HARBOR-A`, unit `SYN-204`). No real student/resident names, emails, phone numbers, room assignments, or copied live HousingOps content were used.
- **No API key logged:** Confirmed. `ANTHROPIC_API_KEY` was loaded from the gitignored `.env.local` file, never printed, and the verification script includes a defensive `redactSecrets()` pass on all console output as a second layer of protection. It was never pasted into chat or committed.
- **No real housing/student data used:** Confirmed (see above).
- **No live database queried or modified:** Confirmed. This verification only exercised the AI provider layer (`lib/ai/anthropicProvider.ts`); it never touched `db/`, Render, or any deployed environment.
- **Application-code logging review:** Inspected all three callers of the AI provider (`lib/actions/ai-drafts.ts`, `lib/actions/ai-suggestions.ts`, `lib/actions/assistant-chat.ts`). Each wraps its provider call in a `try/catch` that logs only the caught `error` object via `console.error(...)` on failure — none log the request prompt, the full model response, or any header/key. No changes were required.

## Fallback

**Confirmed working.** With `ANTHROPIC_API_KEY` deliberately absent from `process.env` (verified via a fresh, first-time import of `lib/ai/index.ts` in the same script, before any real-provider call was made — no network request involved), `getAiNotesProvider()` returned a provider with `id === "local-deterministic"`, i.e. `LocalDeterministicProvider`. This check was run once, made zero API calls, and is independent of the paid verification above (the paid calls instantiate `AnthropicNotesProvider` directly and never go through the cached `getAiNotesProvider()` singleton, so there was no cache interference between the two checks).

## Provenance

All findings in this document are **AI-agent verified** — independently executed and observed by an AI agent in this session, using the founder's privately configured API key. They are **not** live-system verified (the Render staging/production runtime was not touched, per Batch 17 Stage B scope — that remains a separate, not-yet-performed check).

## Remaining limitations

- The `draftInspectionItems` content-misattribution issue (Kitchen/Bathroom finding cross-wiring, one finding dropped) should be investigated in a future, dedicated cycle — likely via prompt tuning (e.g. requiring the model to echo back which input clause each item was derived from) rather than a model swap, since the same defect could reappear on any model.
- Only three requests were made (as instructed) — this is a smoke test of the real-provider path, not a statistically meaningful accuracy/hallucination-rate measurement. That requires the Phase 2 "AI Evaluation Foundation" gold-standard-scenario harness described in the master transfer document, which has not been built yet.
- This verification was performed from a local developer shell, not the live Render deployment. The Render environment's `ANTHROPIC_API_KEY` (if configured there) has not been independently exercised by this cycle.
