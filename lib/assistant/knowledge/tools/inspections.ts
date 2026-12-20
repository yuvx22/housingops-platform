import { getInspectionRecords } from "@/lib/queries/inspections";

import type { KnowledgeAnswer } from "../types";

export function inspectionsRemainingCount(): KnowledgeAnswer {
  const all = getInspectionRecords();
  const remaining = all.filter((inspection) => inspection.status !== "Completed");

  return {
    intentLabel: "inspections.remaining_count",
    deterministicAnswer: `${remaining.length} inspection${remaining.length === 1 ? "" : "s"} remain${remaining.length === 1 ? "s" : ""} out of ${all.length} total.`,
    facts: { metric: "inspections_remaining", value: remaining.length, total: all.length, provenance: ["inspections"] },
    citations: [{ label: "Inspections workspace", href: "/inspections" }],
  };
}
