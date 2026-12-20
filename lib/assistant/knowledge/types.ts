import type { RoleKey } from "@/db/schema";

// Canonical Operational Knowledge Layer (Phase 2 Sprint 19/20).
//
// This layer replaces the four-hard-coded-intent ceiling described in
// docs/security/FIVE_ROLE_WALKTHROUGH_VERIFICATION.md Finding 2 with a
// reusable, extensible set of deterministic "knowledge tools" -- one per
// operational domain -- plus a planner that routes a question to the right
// tool(s) based on structured signals, never on the model's own judgment.
//
// Core rule (unchanged from Cycle 18, now enforced structurally): every
// factual/numeric claim in an answer must originate from a tool's
// deterministic output. An AI provider may only rephrase what a tool
// already computed (see lib/ai/types.ts's ChatAnswerInput) -- it is never
// the source of a fact.

export type KnowledgeDomain =
  | "inventory"
  | "readiness"
  | "checkout"
  | "inspections"
  | "issues"
  | "tasks"
  | "vendors"
  | "history";

export type KnowledgeContext = {
  roleKey: RoleKey;
  // Sprint 23: which environment this question is being asked in. Absent
  // (or assistantFullDomain: true) means "behave exactly as before this
  // sprint" -- Bayview's callers never need to pass this. A Blueprint demo
  // environment only has real inventory data; every other domain must
  // refuse honestly rather than answer from Bayview's real, unscoped
  // tables (a hard data-isolation invariant -- see planner.ts).
  environment?: {
    displayName: string;
    assistantFullDomain: boolean;
    // Aggregate structural counts, resolved by the caller from the active
    // environment's repository before answerQuestion runs (this function
    // stays synchronous/pure) -- lets the small set of demo-answerable
    // inventory questions answer with truthful, environment-derived
    // numbers instead of Bayview's hardcoded data/units.ts totals.
    organizationSummary?: {
      buildingCount: number;
      floorCount: number;
      unitCount: number;
      floorPlanCount: number;
      spaceCount: number;
    };
  };
};

export type KnowledgeCitation = { label: string; href: string };
export type KnowledgeSuggestedAction = { label: string; href: string };

// The result shape every knowledge tool ultimately produces, and the exact
// shape lib/assistant/groundedAnswers.ts's answerFromRealData returns --
// unchanged from Cycle 18's ChatIntentResult so lib/actions/assistant-chat.ts
// (and the Cycle 18 eval harness) need no interface changes, only a new
// role-context argument.
export type KnowledgeAnswer = {
  intentLabel: string;
  deterministicAnswer: string;
  // Always includes a `provenance: KnowledgeDomain[]` field alongside
  // whatever domain-specific fields a tool returns, so a caller (or a
  // future UI) can render "Based on current HousingOps <domains> records"
  // without needing to parse the deterministic answer text itself.
  facts: unknown;
  citations: KnowledgeCitation[];
  suggestedActions?: KnowledgeSuggestedAction[];
};
