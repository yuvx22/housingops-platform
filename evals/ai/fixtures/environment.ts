// HousingOps AI Evaluation Foundation -- synthetic canonical environment.
//
// This is a small, entirely synthetic housing environment built ONLY for AI
// evaluation scenarios. It is deliberately separate from the live Bayview
// Housing dataset in data/*.ts (per docs/ENGINEERING_GUIDELINES.md and the Cycle 18 work order):
// no resident/student identity, no real property, small enough that a human
// can read every record below in one sitting.
//
// It is used by scenario categories that exercise pure functions taking
// unit/space vocabulary as input (inspection-notes-draft, issue-task-
// suggestion, redaction) -- see evals/ai/schema.ts's feature-by-feature
// comments for exactly which categories use this fixture vs. the app's real
// mock data (operational-facts / multi-hop / hallucination-trap scenarios
// intentionally evaluate the real lib/assistant/groundedAnswers.ts against
// the app's actual current data instead -- see fixtures/realInventoryFacts.ts).
//
// Scale: 2 properties, 4 buildings, 9 floors, 28 units -- small enough to
// read end to end, per the work order's "human can inspect every record"
// requirement. This is an evaluation fixture only, not the Housing Blueprint/
// Implementation Engine described in docs/VISION.md Section 14.

export type FixtureReadinessStatus =
  | "Ready"
  | "Provisionally Ready"
  | "Needs Work"
  | "Reinspection Required"
  | "Not Inspected";

export type FixtureFloorPlan = "Studio" | "2BR Suite" | "4BR Suite";

export const FLOOR_PLAN_SPACES: Record<FixtureFloorPlan, string[]> = {
  Studio: ["Living Room", "Kitchen", "Bathroom"],
  "2BR Suite": ["Living Room", "Kitchen", "Bedroom A", "Bedroom B", "Bathroom"],
  "4BR Suite": [
    "Living Room",
    "Kitchen",
    "Bedroom A",
    "Bedroom B",
    "Bedroom C",
    "Bedroom D",
    "Bathroom 1",
    "Bathroom 2",
  ],
};

export type FixtureProperty = { id: string; name: string };

export const fixtureProperties: FixtureProperty[] = [
  { id: "prop-bay-point", name: "Bay Point" },
  { id: "prop-north-ridge", name: "North Ridge" },
];

export type FixtureBuilding = {
  id: string;
  propertyId: string;
  name: string;
  floorCount: number;
};

export const fixtureBuildings: FixtureBuilding[] = [
  { id: "bldg-harbor", propertyId: "prop-bay-point", name: "Harbor Hall", floorCount: 3 },
  { id: "bldg-cove", propertyId: "prop-bay-point", name: "Cove Hall", floorCount: 2 },
  { id: "bldg-summit", propertyId: "prop-north-ridge", name: "Summit Hall", floorCount: 2 },
  { id: "bldg-crest", propertyId: "prop-north-ridge", name: "Crest Hall", floorCount: 2 },
];

export type FixtureUnit = {
  id: string;
  buildingId: string;
  identifier: string;
  floor: number;
  floorPlan: FixtureFloorPlan;
  spaces: string[];
  readinessStatus: FixtureReadinessStatus;
};

function unit(
  id: string,
  buildingId: string,
  identifier: string,
  floor: number,
  floorPlan: FixtureFloorPlan,
  readinessStatus: FixtureReadinessStatus,
): FixtureUnit {
  return { id, buildingId, identifier, floor, floorPlan, spaces: FLOOR_PLAN_SPACES[floorPlan], readinessStatus };
}

// Every unit is explicit and hand-assigned (no procedural/hash-based status
// generation, unlike data/units.ts) so the whole fixture stays literally
// readable end to end.
export const fixtureUnits: FixtureUnit[] = [
  // Harbor Hall (Bay Point) -- 9 units across 3 floors
  unit("u-harbor-101", "bldg-harbor", "HARBOR-101", 1, "Studio", "Ready"),
  unit("u-harbor-102", "bldg-harbor", "HARBOR-102", 1, "Studio", "Ready"),
  unit("u-harbor-103", "bldg-harbor", "HARBOR-103", 1, "2BR Suite", "Needs Work"),
  unit("u-harbor-201", "bldg-harbor", "HARBOR-201", 2, "2BR Suite", "Ready"),
  unit("u-harbor-202", "bldg-harbor", "HARBOR-202", 2, "2BR Suite", "Reinspection Required"),
  unit("u-harbor-203", "bldg-harbor", "HARBOR-203", 2, "Studio", "Provisionally Ready"),
  unit("u-harbor-301", "bldg-harbor", "HARBOR-301", 3, "4BR Suite", "Needs Work"),
  unit("u-harbor-302", "bldg-harbor", "HARBOR-302", 3, "4BR Suite", "Ready"),
  unit("u-harbor-303", "bldg-harbor", "HARBOR-303", 3, "4BR Suite", "Not Inspected"),

  // Cove Hall (Bay Point) -- 6 units across 2 floors
  unit("u-cove-101", "bldg-cove", "COVE-101", 1, "Studio", "Ready"),
  unit("u-cove-102", "bldg-cove", "COVE-102", 1, "2BR Suite", "Ready"),
  unit("u-cove-103", "bldg-cove", "COVE-103", 1, "2BR Suite", "Needs Work"),
  unit("u-cove-201", "bldg-cove", "COVE-201", 2, "Studio", "Ready"),
  unit("u-cove-202", "bldg-cove", "COVE-202", 2, "2BR Suite", "Not Inspected"),
  unit("u-cove-203", "bldg-cove", "COVE-203", 2, "4BR Suite", "Reinspection Required"),

  // Summit Hall (North Ridge) -- 7 units across 2 floors (most blocked units)
  unit("u-summit-101", "bldg-summit", "SUMMIT-101", 1, "Studio", "Ready"),
  unit("u-summit-102", "bldg-summit", "SUMMIT-102", 1, "2BR Suite", "Needs Work"),
  unit("u-summit-103", "bldg-summit", "SUMMIT-103", 1, "2BR Suite", "Needs Work"),
  unit("u-summit-104", "bldg-summit", "SUMMIT-104", 1, "4BR Suite", "Reinspection Required"),
  unit("u-summit-201", "bldg-summit", "SUMMIT-201", 2, "Studio", "Ready"),
  unit("u-summit-202", "bldg-summit", "SUMMIT-202", 2, "2BR Suite", "Provisionally Ready"),
  unit("u-summit-203", "bldg-summit", "SUMMIT-203", 2, "4BR Suite", "Needs Work"),

  // Crest Hall (North Ridge) -- 6 units across 2 floors
  unit("u-crest-101", "bldg-crest", "CREST-101", 1, "Studio", "Ready"),
  unit("u-crest-102", "bldg-crest", "CREST-102", 1, "2BR Suite", "Ready"),
  unit("u-crest-103", "bldg-crest", "CREST-103", 1, "2BR Suite", "Ready"),
  unit("u-crest-201", "bldg-crest", "CREST-201", 2, "Studio", "Not Inspected"),
  unit("u-crest-202", "bldg-crest", "CREST-202", 2, "2BR Suite", "Ready"),
  unit("u-crest-203", "bldg-crest", "CREST-203", 2, "4BR Suite", "Provisionally Ready"),
];

export type FixtureIssueStatus = "Open" | "Assigned" | "In Progress" | "Waiting for Vendor" | "Reinspection Required" | "Resolved";
export type FixtureIssuePriority = "Low" | "Medium" | "High" | "Urgent";
export type FixtureIssueCategory =
  | "Maintenance"
  | "Cleaning"
  | "Paint"
  | "Pest"
  | "Plumbing"
  | "Mold/Moisture"
  | "Furniture"
  | "Appliance"
  | "Safety"
  | "Other";

export type FixtureIssue = {
  id: string;
  unitId: string;
  space: string;
  category: FixtureIssueCategory;
  priority: FixtureIssuePriority;
  status: FixtureIssueStatus;
  moveInBlocker: boolean;
  title: string;
};

export const fixtureIssues: FixtureIssue[] = [
  { id: "FX-ISS-001", unitId: "u-harbor-103", space: "Kitchen", category: "Plumbing", priority: "High", status: "Assigned", moveInBlocker: false, title: "Kitchen faucet drips continuously" },
  { id: "FX-ISS-002", unitId: "u-harbor-202", space: "Bathroom", category: "Plumbing", priority: "Urgent", status: "Reinspection Required", moveInBlocker: true, title: "Bathroom toilet leaking at base" },
  { id: "FX-ISS-003", unitId: "u-harbor-301", space: "Bedroom A", category: "Furniture", priority: "Medium", status: "Open", moveInBlocker: false, title: "Bedroom A desk drawer broken" },
  { id: "FX-ISS-004", unitId: "u-harbor-301", space: "Bathroom 1", category: "Mold/Moisture", priority: "High", status: "Waiting for Vendor", moveInBlocker: true, title: "Bathroom 1 mildew around shower seal" },
  { id: "FX-ISS-005", unitId: "u-cove-103", space: "Living Room", category: "Paint", priority: "Low", status: "Assigned", moveInBlocker: false, title: "Living Room wall scuff near window" },
  { id: "FX-ISS-006", unitId: "u-cove-203", space: "Bedroom B", category: "Safety", priority: "Urgent", status: "Reinspection Required", moveInBlocker: true, title: "Bedroom B smoke detector not responding" },
  { id: "FX-ISS-007", unitId: "u-summit-102", space: "Bathroom", category: "Pest", priority: "High", status: "Waiting for Vendor", moveInBlocker: false, title: "Bathroom pest activity reported" },
  { id: "FX-ISS-008", unitId: "u-summit-103", space: "Kitchen", category: "Appliance", priority: "Medium", status: "Assigned", moveInBlocker: false, title: "Kitchen refrigerator not cooling" },
  { id: "FX-ISS-009", unitId: "u-summit-104", space: "Bedroom C", category: "Mold/Moisture", priority: "Urgent", status: "Reinspection Required", moveInBlocker: true, title: "Bedroom C moisture stain on ceiling" },
  { id: "FX-ISS-010", unitId: "u-summit-203", space: "Bedroom D", category: "Maintenance", priority: "Medium", status: "In Progress", moveInBlocker: false, title: "Bedroom D closet door off track" },
  { id: "FX-ISS-011", unitId: "u-summit-202", space: "Living Room", category: "Cleaning", priority: "Low", status: "Open", moveInBlocker: false, title: "Living Room carpet needs deep clean" },
  { id: "FX-ISS-012", unitId: "u-harbor-103", space: "Living Room", category: "Cleaning", priority: "Low", status: "Resolved", moveInBlocker: false, title: "Living Room trash left after checkout" },
];

export type FixtureTask = {
  id: string;
  relatedIssueId?: string;
  unitId: string;
  title: string;
  team: string;
  status: "Unassigned" | "Assigned" | "In Progress" | "Blocked" | "Completed";
  dueDate: string;
};

export const fixtureTasks: FixtureTask[] = [
  { id: "FX-TASK-001", relatedIssueId: "FX-ISS-001", unitId: "u-harbor-103", title: "Repair kitchen faucet drip", team: "Maintenance", status: "Assigned", dueDate: "2026-08-28" },
  { id: "FX-TASK-002", relatedIssueId: "FX-ISS-002", unitId: "u-harbor-202", title: "Replace toilet seal and reinspect", team: "Maintenance", status: "In Progress", dueDate: "2026-08-27" },
  { id: "FX-TASK-003", relatedIssueId: "FX-ISS-004", unitId: "u-harbor-301", title: "Vendor mildew remediation", team: "Vendor Escort", status: "Blocked", dueDate: "2026-08-29" },
  { id: "FX-TASK-004", relatedIssueId: "FX-ISS-006", unitId: "u-cove-203", title: "Replace smoke detector", team: "Operations Lead", status: "Assigned", dueDate: "2026-08-27" },
  { id: "FX-TASK-005", relatedIssueId: "FX-ISS-007", unitId: "u-summit-102", title: "Pest control follow-up visit", team: "Vendor Escort", status: "Blocked", dueDate: "2026-08-30" },
  { id: "FX-TASK-006", relatedIssueId: "FX-ISS-009", unitId: "u-summit-104", title: "Moisture remediation and reinspection", team: "Maintenance", status: "In Progress", dueDate: "2026-08-28" },
  { id: "FX-TASK-007", unitId: "u-crest-203", title: "Final walkthrough readiness check", team: "Operations Lead", status: "Unassigned", dueDate: "2026-08-29", relatedIssueId: undefined },
  { id: "FX-TASK-008", relatedIssueId: "FX-ISS-010", unitId: "u-summit-203", title: "Rehang closet door", team: "Maintenance", status: "Assigned", dueDate: "2026-08-31" },
];

export type FixtureVendorWorkOrder = {
  id: string;
  vendorName: string;
  category: string;
  unitId: string;
  status: "Scheduled" | "Delayed" | "Completed" | "Needs Follow-up";
  moveInBlocker: boolean;
};

export const fixtureVendorWorkOrders: FixtureVendorWorkOrder[] = [
  { id: "FX-VWO-001", vendorName: "Blue Line Plumbing", category: "Plumbing", unitId: "u-harbor-202", status: "Scheduled", moveInBlocker: true },
  { id: "FX-VWO-002", vendorName: "South Bay HVAC", category: "Mold Remediation", unitId: "u-harbor-301", status: "Delayed", moveInBlocker: true },
  { id: "FX-VWO-003", vendorName: "Gulf Coast Pest Control", category: "Pest Control", unitId: "u-summit-102", status: "Scheduled", moveInBlocker: false },
  { id: "FX-VWO-004", vendorName: "South Bay HVAC", category: "Mold Remediation", unitId: "u-summit-104", status: "Delayed", moveInBlocker: true },
  { id: "FX-VWO-005", vendorName: "Campus Furniture Services", category: "Furniture", unitId: "u-harbor-301", status: "Needs Follow-up", moveInBlocker: false },
];

export type FixtureCheckoutRecord = {
  id: string;
  unitId: string;
  status: "Pending" | "In Progress" | "Ready for Inspection" | "Completed" | "Improper Checkout";
  damageNoted: boolean;
  followUpNeeded: boolean;
};

export const fixtureCheckoutRecords: FixtureCheckoutRecord[] = [
  { id: "FX-CO-001", unitId: "u-harbor-101", status: "Completed", damageNoted: false, followUpNeeded: false },
  { id: "FX-CO-002", unitId: "u-harbor-103", status: "Ready for Inspection", damageNoted: true, followUpNeeded: true },
  { id: "FX-CO-003", unitId: "u-cove-103", status: "Completed", damageNoted: true, followUpNeeded: false },
  { id: "FX-CO-004", unitId: "u-summit-104", status: "Improper Checkout", damageNoted: true, followUpNeeded: true },
  { id: "FX-CO-005", unitId: "u-crest-201", status: "Pending", damageNoted: false, followUpNeeded: false },
];

// --- Deterministic aggregate ground truth ----------------------------------
// Pure computations over the fixture above -- the "expectedFacts" that eval
// scenarios in categories A (operational-facts) and B (multi-hop) which
// target this fixture (rather than the app's real data -- see the feature
// doc comments in schema.ts) are graded against.

export function getFixtureBuildingByUnit(unitId: string): FixtureBuilding {
  const found = fixtureUnits.find((u) => u.id === unitId);
  if (!found) throw new Error(`Unknown fixture unit id: ${unitId}`);
  const building = fixtureBuildings.find((b) => b.id === found.buildingId);
  if (!building) throw new Error(`Unknown fixture building for unit: ${unitId}`);
  return building;
}

export function getTotalUnitCount(): number {
  return fixtureUnits.length;
}

export function getUnitCountByBuilding(): Record<string, number> {
  return fixtureUnits.reduce<Record<string, number>>((counts, u) => {
    counts[u.buildingId] = (counts[u.buildingId] ?? 0) + 1;
    return counts;
  }, {});
}

export function getReadinessStatusCounts(): Record<FixtureReadinessStatus, number> {
  const base: Record<FixtureReadinessStatus, number> = {
    Ready: 0,
    "Provisionally Ready": 0,
    "Needs Work": 0,
    "Reinspection Required": 0,
    "Not Inspected": 0,
  };
  for (const u of fixtureUnits) base[u.readinessStatus] += 1;
  return base;
}

// "Blocked" mirrors data/units.ts's getBuildingReadinessSummary semantics:
// Needs Work + Reinspection Required count as blocked units.
export function getBlockedUnitCountByBuilding(): Record<string, number> {
  return fixtureUnits.reduce<Record<string, number>>((counts, u) => {
    if (u.readinessStatus === "Needs Work" || u.readinessStatus === "Reinspection Required") {
      counts[u.buildingId] = (counts[u.buildingId] ?? 0) + 1;
    }
    return counts;
  }, {});
}

export function getMostBlockedBuilding(): { buildingId: string; buildingName: string; blockedCount: number } {
  const counts = getBlockedUnitCountByBuilding();
  let best = { buildingId: "", buildingName: "", blockedCount: -1 };
  for (const building of fixtureBuildings) {
    const count = counts[building.id] ?? 0;
    if (count > best.blockedCount) {
      best = { buildingId: building.id, buildingName: building.name, blockedCount: count };
    }
  }
  return best;
}

export function getOpenIssueCount(): number {
  return fixtureIssues.filter((i) => i.status !== "Resolved").length;
}

export function getOpenIssueCountByUnit(unitId: string): number {
  return fixtureIssues.filter((i) => i.unitId === unitId && i.status !== "Resolved").length;
}

export function getBlockingVendorWorkOrders(): FixtureVendorWorkOrder[] {
  return fixtureVendorWorkOrders.filter((w) => w.moveInBlocker);
}

// Units whose readiness depends on vendor work that hasn't completed --
// the fixture equivalent of the "which units are awaiting reinspection after
// vendor completion" multi-hop question.
export function getUnitsAwaitingReinspectionAfterVendorWork(): FixtureUnit[] {
  const vendorPendingUnitIds = new Set(
    fixtureVendorWorkOrders.filter((w) => w.status !== "Completed").map((w) => w.unitId),
  );
  return fixtureUnits.filter(
    (u) => u.readinessStatus === "Reinspection Required" && vendorPendingUnitIds.has(u.id),
  );
}

export function getWhatIsBlockingUnit(unitId: string): FixtureIssue[] {
  return fixtureIssues.filter((i) => i.unitId === unitId && i.moveInBlocker && i.status !== "Resolved");
}
