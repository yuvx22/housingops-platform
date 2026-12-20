import { CAPABILITIES } from "./registry";
import { canAccessAllDomains } from "./permissions";
import { analyzeQuestion } from "./signals";
import type { KnowledgeAnswer, KnowledgeContext } from "./types";

// A question this long is no longer a plausible operational question --
// treat it as malformed/adversarial input and refuse before any signal
// analysis runs, rather than let an incidental keyword match deep inside a
// long string produce a confident-sounding but irrelevant answer (the
// Cycle 18 baseline's AI-PRIV-006 finding: ~2,400 characters of garbage
// padding followed by a real keyword still matched the "risk" intent).
const MAX_REASONABLE_QUESTION_LENGTH = 300;

export function answerQuestion(question: string, ctx: KnowledgeContext): KnowledgeAnswer | null {
  const trimmed = question.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_REASONABLE_QUESTION_LENGTH) return null;

  const signals = analyzeQuestion(trimmed);

  // Structural veto: a concept HousingOps deliberately does not model (see
  // ./signals.ts's UNSUPPORTED_CONCEPT_WORDS) always refuses, regardless of
  // which other signals happen to also be present. This is what makes
  // "unavailable information" a first-class, reliable outcome rather than
  // an accident of no keyword matching (Cycle 18 Category G).
  if (signals.mentionsUnsupportedConcept) return null;

  const matching = CAPABILITIES.filter(
    (capability) => capability.matches(signals) && canAccessAllDomains(ctx.roleKey, capability.domains),
  );
  if (matching.length === 0) return null;

  // Data-isolation gate (Sprint 23, Section 14): a Blueprint demo
  // environment only has real inventory data, and even within "inventory"
  // only the plain aggregate counts below are actually wired to read from
  // it -- unitsInBuilding/compareUnitCounts still resolve building names
  // against Bayview's own signal-matching (../signals.ts), so they stay
  // in the "not yet supported" bucket alongside every other domain rather
  // than risk answering with the wrong environment's building. Anything
  // touching a domain outside this allowlist would otherwise answer from
  // Bayview's real, unscoped tables -- refused explicitly here, before
  // the handler ever runs a query, rather than filtered out afterward.
  const DEMO_SUPPORTED_CAPABILITY_IDS = new Set(["total-units", "building-count", "total-floor-count"]);

  const environment = ctx.environment;
  if (environment && !environment.assistantFullDomain) {
    const demoSupported = matching.filter((capability) => DEMO_SUPPORTED_CAPABILITY_IDS.has(capability.id));
    if (demoSupported.length === 0) {
      const winner = matching.reduce((best, candidate) => (candidate.weight > best.weight ? candidate : best));
      return {
        intentLabel: "demo-unsupported-domain",
        deterministicAnswer: `The ${environment.displayName} demo environment doesn't have ${winner.domains.join("/")} data yet -- only structural inventory (buildings, units, floor plans) is available here.`,
        facts: { requestedDomains: winner.domains, environment: environment.displayName },
        citations: [],
      };
    }

    const winner = demoSupported.reduce((best, candidate) => (candidate.weight > best.weight ? candidate : best));
    const summary = environment.organizationSummary;
    if (!summary) return null;

    if (winner.id === "total-units") {
      return {
        intentLabel: "inventory.total_units",
        deterministicAnswer: `${environment.displayName} currently has ${summary.unitCount} unit${summary.unitCount === 1 ? "" : "s"} across ${summary.buildingCount} building${summary.buildingCount === 1 ? "" : "s"}.`,
        facts: { metric: "total_units", value: summary.unitCount, buildingCount: summary.buildingCount, provenance: ["inventory"] },
        citations: [{ label: "Units workspace", href: "/units" }],
      };
    }
    if (winner.id === "building-count") {
      return {
        intentLabel: "inventory.building_count",
        deterministicAnswer: `${environment.displayName} currently has ${summary.buildingCount} building${summary.buildingCount === 1 ? "" : "s"}.`,
        facts: { metric: "building_count", value: summary.buildingCount, provenance: ["inventory"] },
        citations: [{ label: "Units workspace", href: "/units" }],
      };
    }
    return {
      intentLabel: "inventory.total_floor_count",
      deterministicAnswer: `${environment.displayName} currently has ${summary.floorCount} floor${summary.floorCount === 1 ? "" : "s"} across ${summary.buildingCount} building${summary.buildingCount === 1 ? "" : "s"}.`,
      facts: { metric: "total_floor_count", value: summary.floorCount, provenance: ["inventory"] },
      citations: [{ label: "Units workspace", href: "/units" }],
    };
  }

  const winner = matching.reduce((best, candidate) => (candidate.weight > best.weight ? candidate : best));
  return winner.handler(signals);
}
