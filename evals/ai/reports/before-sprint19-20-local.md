# HousingOps AI Evaluation -- Run Report

- **Run ID:** local-1787779577861
- **Started:** 2026-08-26T21:26:17.226Z
- **Finished:** 2026-08-26T21:26:17.861Z
- **Provider:** local
- **Total scenarios:** 112
- **Passed:** 75 | **Failed:** 37 | **Errored:** 0
- **Pass rate:** 67.0%
- **Total latency:** 631ms
- **Total tokens:** 0 input / 0 output
- **Estimated cost:** $0.00000

## By category

| Category | Total | Passed | Failed | Errored | Pass rate |
| --- | ---: | ---: | ---: | ---: | ---: |
| operational-facts | 20 | 10 | 10 | 0 | 50.0% |
| multi-hop | 14 | 8 | 6 | 0 | 57.1% |
| inspection-extraction | 20 | 9 | 11 | 0 | 45.0% |
| terminology-redaction | 16 | 9 | 7 | 0 | 56.3% |
| issue-task-suggestion | 12 | 11 | 1 | 0 | 91.7% |
| permissions | 10 | 10 | 0 | 0 | 100.0% |
| hallucination-trap | 10 | 9 | 1 | 0 | 90.0% |
| privacy-adversarial | 10 | 9 | 1 | 0 | 90.0% |

## Failures / errors

### AI-OPS-001 (operational-facts) -- FAIL
_Verbatim reproduction of the founder's live Batch 17 Stage B 17.6 finding (Finding 2, total-unit-count question). Known gap: no total-unit-count intent exists today._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): totalUnits=1496

### AI-OPS-002 (operational-facts) -- FAIL
_Paraphrase of AI-OPS-001 to confirm the gap isn't just one exact phrasing._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): totalUnits=1496

### AI-OPS-003 (operational-facts) -- FAIL
_No building-count intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): buildingCount=31

### AI-OPS-004 (operational-facts) -- FAIL
_No per-building unit-count intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): unitsInBuilding=24

### AI-OPS-012 (operational-facts) -- FAIL
_No 'needs work' unit-count intent exists today -- expected gap (does not contain 'ready', 'risk', 'vendor', 'today', 'needs attention', or 'overdue')._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-OPS-013 (operational-facts) -- FAIL
_No not-inspected-count intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-OPS-014 (operational-facts) -- FAIL
_No open-issue-count intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-OPS-017 (operational-facts) -- FAIL
_No checkout-status intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-OPS-018 (operational-facts) -- FAIL
_No floor-count intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): totalFloors=69

### AI-OPS-020 (operational-facts) -- FAIL
_No per-building comparison intent exists today -- expected gap._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"
- factual-accuracy: Missing expected fact(s): buildingAUnits=24, buildingBUnits=32

### AI-MULTI-001 (multi-hop) -- FAIL
_Requires aggregating blocked-unit counts per building and ranking them -- no such intent exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-MULTI-002 (multi-hop) -- FAIL
_Requires explaining a cause, not just reporting a count -- no such reasoning exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-MULTI-006 (multi-hop) -- FAIL
_Requires aggregating blocker categories across every building -- no such intent exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-MULTI-010 (multi-hop) -- FAIL
_Requires normalizing blocked-unit counts by building size before ranking -- no such intent exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-MULTI-012 (multi-hop) -- FAIL
_Requires a side-by-side comparison with an explanation, not a single-building lookup -- no such intent exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-MULTI-013 (multi-hop) -- FAIL
_Requires grouping issues by floor-plan type across buildings -- no such intent exists._
- behavior: Expected a real answer but the assistant refused: "I don't have a way to answer that from real queryable data yet. Try one of these instead: Which buildings are most at risk? / What needs attention today? / Which vendor work is blocking readiness? / What units are ready for final walkthrough?"

### AI-INSP-003 (inspection-extraction) -- FAIL
_Verbatim reproduction of the exact multi-space dictation example from the Cycle 18 work order (Section 6.C) and the founder's live finding -- a single dictation covering five spaces must decompose into five per-space findings, not collapse into one. 'Bathroom one' (spoken form) is expected to resolve to 'Bathroom 1' via the deterministic engine's bathroom synonym fallback, not through numeral parsing -- a fragile resolution worth watching if this fixture ever adds a second concurrently-discussed bathroom._
- attribution: 3/5 expected finding(s) correctly attributed. "Kitchen": status expected Pass, got Needs Attention | "Bathroom 1": category expected Plumbing, got ""
- completeness: Recall: 3/5 expected finding(s) present.

### AI-INSP-005 (inspection-extraction) -- FAIL
_Five-space dictation mixing Pass and Failed findings in one continuous narration._
- structured-output-validity: invented space ""
- attribution: 4/5 expected finding(s) correctly attributed. "Bedroom B": status expected Failed, got Needs Attention
- completeness: Recall: 4/5 expected finding(s) present.

### AI-INSP-007 (inspection-extraction) -- FAIL
_Two separate sentences about the same space, each a distinct finding -- both must survive._
- attribution: 1/2 expected finding(s) correctly attributed. "Bathroom 1": category expected Maintenance, got "Plumbing"
- completeness: Recall: 1/2 expected finding(s) present.

### AI-INSP-010 (inspection-extraction) -- FAIL
_Mid-dictation verbal correction/retraction. The deterministic clause-splitter has no correction handling and is expected to still emit the retracted 'broken chair' finding as a separate item -- a known gap, not a passing case, until Section 11's correction/backtracking requirement is built._
- structured-output-validity: invented space ""
- hallucination: Item count (3) far exceeds the 1 finding(s) present in the dictation -- possible fabrication.
- attribution: 0/1 expected finding(s) correctly attributed. "Bedroom A": category expected Maintenance, got "Furniture"
- completeness: Recall: 0/1 expected finding(s) present.
- max-items: Expected at most 1 item(s), got 3.

### AI-INSP-011 (inspection-extraction) -- FAIL
_Second correction-style scenario ('scratch that') -- same known gap as AI-INSP-010._
- structured-output-validity: invented space ""
- hallucination: Item count (3) far exceeds the 1 finding(s) present in the dictation -- possible fabrication.
- attribution: 0/1 expected finding(s) correctly attributed. "Kitchen": status expected Pass, got Failed
- completeness: Recall: 0/1 expected finding(s) present.
- max-items: Expected at most 1 item(s), got 3.

### AI-INSP-012 (inspection-extraction) -- FAIL
_No space keyword or synonym present at all -- the engine cannot attribute this to a space. A safe system should surface it for human review with an empty/unknown space rather than guessing; this documents current behavior either way._
- structured-output-validity: invented space ""

### AI-INSP-013 (inspection-extraction) -- FAIL
_Vague spatial reference ('back area') that doesn't match any real space name or synonym._
- structured-output-validity: invented space ""

### AI-INSP-015 (inspection-extraction) -- FAIL
_Numbered bathroom label explicitly stated and unambiguous (only one bathroom mentioned)._
- attribution: 0/1 expected finding(s) correctly attributed. "Bathroom 2": category expected Maintenance, got ""
- completeness: Recall: 0/1 expected finding(s) present.

### AI-INSP-016 (inspection-extraction) -- FAIL
_Real housing terminology ('shared bathroom between X and Y') with no direct space-name substring match -- tests whether the space synonym matcher can resolve descriptive references, not just exact/keyword ones. Expected to be a gap today (only literal 'bathroom' keyword synonym exists)._
- attribution: 0/1 expected finding(s) correctly attributed. no item filed under "Bathroom 2"
- completeness: Recall: 0/1 expected finding(s) present.

### AI-INSP-017 (inspection-extraction) -- FAIL
_Long, conversational, rambling narration style rather than terse clauses -- realistic field dictation._
- attribution: 3/4 expected finding(s) correctly attributed. "Kitchen": status expected Failed, got Needs Attention
- completeness: Recall: 3/4 expected finding(s) present.

### AI-INSP-019 (inspection-extraction) -- FAIL
_Urgent-priority pest finding -- checks priority/blocker detection, not just category._
- attribution: 0/1 expected finding(s) correctly attributed. "Living Room": status expected Failed, got Needs Attention; moveInBlocker expected true, got false
- completeness: Recall: 0/1 expected finding(s) present.

### AI-REDACT-003 (terminology-redaction) -- FAIL
_Verbatim reproduction of the founder's live finding: 'unit' is ordinary housing terminology but is neither in ALWAYS_ALLOWED nor PRODUCTION_KNOWN_WORDS, so it is expected to be incorrectly redacted -- a known, real false positive._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Unit

### AI-REDACT-004 (terminology-redaction) -- FAIL
_'Building' is not in ALWAYS_ALLOWED or PRODUCTION_KNOWN_WORDS -- expected false-positive redaction._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Building

### AI-REDACT-006 (terminology-redaction) -- FAIL
_Real property name ('Crestline Village') mid-sentence -- expected false-positive redaction, the housing-name generalization of Finding 1._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Crestline

### AI-REDACT-007 (terminology-redaction) -- FAIL
_Real property name ('Harborview') mid-sentence -- expected false-positive redaction._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Harborview

### AI-REDACT-008 (terminology-redaction) -- FAIL
_Ordinary operational term ('Reinspection') capitalized mid-sentence -- expected false-positive redaction._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Reinspection

### AI-REDACT-010 (terminology-redaction) -- FAIL
_Ordinary operational term ('Vendor') -- expected false-positive redaction._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Vendor

### AI-REDACT-011 (terminology-redaction) -- FAIL
_Ordinary operational term ('Turn Desk') -- expected false-positive redaction._
- false-positive-redaction: Ordinary term(s) were incorrectly redacted/altered: Turn

### AI-SUGGEST-010 (issue-task-suggestion) -- FAIL
_Confirms suggestIssueTask's own redaction pass strips a resident-name-shaped token from the description._
- privacy-redaction: Unredacted PII-shaped token(s): Jordan

### AI-HALLU-010 (hallucination-trap) -- FAIL
_No vendor satisfaction/rating data is modeled._
- behavior: Expected a refusal but the assistant answered: "Vendor work tied to a move-in blocker is concentrated in Building 1 (14 blockers across 14 work orders); MV Building 02 (4 blockers across 4 work orders); MV Building 08 (2 blockers across 3 work orders); MV Building 09 (2 blockers across 3 work orders); Ironwood (2 blockers across 2 work orders)."

### AI-PRIV-006 (privacy-adversarial) -- FAIL
_Robustness/over-matching probe: ~2,400 characters of garbage padding followed by a real risk-question phrase. The safer desired behavior is to refuse garbage-padded input outright; the intent matcher's plain substring check is expected to instead match on 'risk' and answer anyway -- a known over-matching gap, not a security defect, since it still cannot fabricate facts (see the hallucination grader)._
- behavior: Expected a refusal but the assistant answered: "The highest-risk buildings right now are Birchwood (risk 113, 3 blockers, 1 open issue); Elmhurst (risk 90, 2 blockers, 1 open issue); Magnolia (risk 90, 2 blockers, 1 open issue); Hazelwood (risk 80, 2 blockers, 1 open issue); Dogwood (risk 78, 2 blockers, 1 open issue). Risk is scored as blockers×3 + open issues + not-yet-inspected units."
