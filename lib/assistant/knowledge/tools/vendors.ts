import { getVendorBuildingImpact, getVendors, getVendorWorkOrders } from "@/lib/queries/vendors";

import type { KnowledgeAnswer } from "../types";

// Preserves the exact deterministic answer text/logic of the pre-Sprint
// 19/20 "vendor-blocking" intent byte-for-byte.
export function vendorBlockingSummary(): KnowledgeAnswer {
  const blockingBuildings = getVendorBuildingImpact()
    .filter((building) => building.blockerCount > 0)
    .slice(0, 5);

  const deterministicAnswer =
    blockingBuildings.length === 0
      ? "No vendor-linked work is currently flagged as a move-in blocker."
      : `Vendor work tied to a move-in blocker is concentrated in ${blockingBuildings
          .map((building) => `${building.buildingName} (${building.blockerCount} blocker${building.blockerCount === 1 ? "" : "s"} across ${building.workOrderCount} work order${building.workOrderCount === 1 ? "" : "s"})`)
          .join("; ")}.`;

  return {
    intentLabel: "vendors.blocking",
    deterministicAnswer,
    facts: { blockingBuildings, provenance: ["vendors", "readiness"] },
    citations: [
      { label: "Vendors workspace", href: "/vendors" },
      ...blockingBuildings.filter((building) => building.buildingId).map((building) => ({ label: building.buildingName, href: `/units/${building.buildingId}` })),
    ],
  };
}

// New: distinct from vendor-blocking above -- a plain roster question
// ("how many vendors are active") should be answered from the real vendor
// roster, not the move-in-blocker view. Fixes the Cycle 18 baseline finding
// where "how many vendors are currently active?" over-matched into the
// blocking intent and answered a different question than the one asked.
export function vendorRosterSummary(): KnowledgeAnswer {
  const vendors = getVendors();
  const byStatus = vendors.reduce<Record<string, number>>((counts, vendor) => {
    counts[vendor.status] = (counts[vendor.status] ?? 0) + 1;
    return counts;
  }, {});

  return {
    intentLabel: "vendors.roster_summary",
    deterministicAnswer: `HousingOps tracks ${vendors.length} vendor${vendors.length === 1 ? "" : "s"}: ${Object.entries(byStatus)
      .map(([status, count]) => `${count} ${status}`)
      .join(", ")}.`,
    facts: { metric: "vendor_roster", total: vendors.length, byStatus, provenance: ["vendors"] },
    citations: [{ label: "Vendors workspace", href: "/vendors" }],
  };
}

// Which vendor's delays are causing the most reinspection backlog -- joins
// vendor work orders to the units currently awaiting reinspection.
export function vendorReinspectionBacklog(reinspectionUnitIds: Set<string>): KnowledgeAnswer {
  const workOrders = getVendorWorkOrders();
  const byVendor = new Map<string, number>();

  for (const workOrder of workOrders) {
    if (!workOrder.unitId || !reinspectionUnitIds.has(workOrder.unitId)) continue;
    byVendor.set(workOrder.assignedVendor, (byVendor.get(workOrder.assignedVendor) ?? 0) + 1);
  }

  const ranked = Array.from(byVendor.entries()).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];

  return {
    intentLabel: "vendors.reinspection_backlog",
    deterministicAnswer:
      ranked.length === 0
        ? "No vendor is currently linked to a unit awaiting reinspection."
        : `${top[0]} has the most units awaiting reinspection tied to its work (${top[1]} unit${top[1] === 1 ? "" : "s"}).`,
    facts: { metric: "vendor_reinspection_backlog", ranked: ranked.map(([vendor, count]) => ({ vendor, count })), provenance: ["vendors", "readiness"] },
    citations: [{ label: "Vendors workspace", href: "/vendors" }],
  };
}

// How many units are blocked specifically because of vendor-linked delays --
// distinct units among vendor work orders flagged as a move-in blocker.
export function vendorCausedBlockedUnits(): KnowledgeAnswer {
  const workOrders = getVendorWorkOrders();
  const blockedUnitIds = new Set(workOrders.filter((workOrder) => workOrder.moveInBlocker && workOrder.unitId).map((workOrder) => workOrder.unitId as string));

  return {
    intentLabel: "vendors.caused_blocked_units",
    deterministicAnswer: `${blockedUnitIds.size} unit${blockedUnitIds.size === 1 ? " is" : "s are"} currently blocked by vendor-linked delays.`,
    facts: { metric: "vendor_caused_blocked_units", value: blockedUnitIds.size, provenance: ["vendors", "readiness"] },
    citations: [{ label: "Vendors workspace", href: "/vendors" }],
  };
}
