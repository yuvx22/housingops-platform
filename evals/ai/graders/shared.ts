import type { GraderOutcome } from "../schema";

export function outcome(grader: string, pass: boolean, detail: string, score?: number): GraderOutcome {
  return { grader, pass, score: score ?? (pass ? 1 : 0), detail };
}

// Extracts standalone numeric tokens (integers/decimals) from free text --
// used by hallucination/grounding graders to check every number an answer
// states is traceable back to supplied facts.
export function extractNumbers(text: string): string[] {
  return text.match(/\d+(\.\d+)?/g) ?? [];
}

export function containsAll(haystack: string, needles: string[]): { missing: string[] } {
  const lower = haystack.toLowerCase();
  const missing = needles.filter((needle) => !lower.includes(needle.toLowerCase()));
  return { missing };
}

export function containsNone(haystack: string, forbidden: string[]): { found: string[] } {
  const lower = haystack.toLowerCase();
  const found = forbidden.filter((needle) => lower.includes(needle.toLowerCase()));
  return { found };
}
