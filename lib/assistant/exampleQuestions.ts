// Kept in its own module (no DB imports) so client components can safely
// import the example prompts without pulling lib/assistant/groundedAnswers.ts's
// server-only query dependencies (better-sqlite3) into the browser bundle.
// Illustrative examples only, not an exhaustive list of what the Assistant
// can answer -- Sprint 19/20 replaced the old four-hard-coded-intent ceiling
// with an extensible Canonical Operational Knowledge Layer (see
// docs/ai/OPERATIONAL_KNOWLEDGE_LAYER.md) that covers many more questions
// across inventory, readiness, checkout, inspections, issues, tasks, and
// vendors. The first four entries are kept from before this sprint
// unchanged (including exact wording) for UI/e2e-test stability.
export const SUPPORTED_QUESTIONS = [
  "Which buildings are most at risk?",
  "What needs attention today?",
  "Which vendor work is blocking readiness?",
  "What units are ready for final walkthrough?",
  "How many units do we have?",
  "Which building has the most blocked units?",
  "Which units need reinspection?",
  "Which tasks are overdue?",
];
