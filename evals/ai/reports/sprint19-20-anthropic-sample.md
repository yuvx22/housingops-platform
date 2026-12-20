# Sprint 19/20 — Operational Intelligence Anthropic Sample

Founder-approved, tightly bounded real-Anthropic-provider verification of the
new Canonical Operational Knowledge Layer, run as 6 separate
`--provider anthropic --scenario <id> --limit 1` invocations (never the full
suite) after the local-deterministic architecture was fully validated. This
is a smoke sample proving the real-provider path works end to end for the
new capabilities -- not a statistically meaningful per-category Anthropic
accuracy measurement.

Preferred maximum spend for this sprint: $0.25. Hard stop: $1.00.

| Scenario | Theme | Status | Latency | Tokens (in/out) | Cost |
| --- | --- | --- | ---: | ---: | ---: |
| AI-OPS-001 | Total unit count | PASS | 1,611ms | 229 / 25 | $0.00177 |
| AI-OPS-005 | Readiness status (ready count) | PASS | 1,379ms | 239 / 33 | $0.00202 |
| AI-MULTI-001 | Largest blocker (most blocked building) | PASS | 1,221ms | 268 / 30 | $0.00209 |
| AI-MULTI-002 | Multi-hop building risk explanation | PASS | 1,658ms | 404 / 65 | $0.00364 |
| AI-HALLU-002 | Unavailable-information refusal (no rent data) | PASS | 1ms | 0 / 0 | $0.00000 |
| AI-PERM-005 | Permission-boundary (Vendor Coordinator denied) | PASS | 0ms | 0 / 0 | $0.00000 |

**Totals: 6/6 passed, 1,140 input tokens, 153 output tokens, 5,870ms total latency, $0.00952 actual cost.**

## Notes

- AI-HALLU-002 and AI-PERM-005 cost $0 even under `--provider anthropic`: a
  refused/unavailable-information question never reaches the AI phrasing
  layer at all (the planner returns `null` before any provider is called),
  and `permission-gate` scenarios never touch an AI provider regardless of
  the `--provider` flag -- both by construction, not by luck.
- AI-MULTI-002 ("Why is {building} behind schedule?") is the most
  interesting result: the deterministic `explainBuildingBlockers` tool
  combines readiness + issues + vendor data into one structured fact set,
  and the real Anthropic provider correctly rephrased it into a fluent
  explanation without adding any fact not present in the supplied JSON
  (verified by the same grounding/hallucination grader used throughout this
  evaluation suite).
- Total actual cost ($0.00952) is well under both the sprint's preferred
  $0.25 ceiling and the $1.00 hard stop -- no further Anthropic sampling was
  necessary to validate the architecture.
