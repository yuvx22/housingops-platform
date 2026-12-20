import { db } from "@/db";
import {
  inspectionItems,
  inspectionItemStatusValues,
  inspectionTypeValues,
  inspections,
  inspectionStatusValues,
  issueAssignedTeamValues,
  issues,
  ROOT_ORGANIZATION_ID,
  spaces,
  taskTeamValues,
  tasks,
  taskTypeValues,
  unitRooms,
  vendorCategoryValues,
  vendors,
  vendorStatusValues,
  workOrders,
  type IssueCategory,
  type Priority,
} from "@/db/schema";

// Deterministic (no randomness) — mirrors the index-cycling style already
// used by data/inspections.ts / data/issues.ts / data/tasks.ts, applied here
// against the real seeded buildings/unit_rooms/spaces instead of synthetic
// mock-data IDs.

const inspectionItemStatusCycle = [
  ...inspectionItemStatusValues,
] as const;

const priorityByStatus: Record<string, Priority> = {
  Failed: "Urgent",
  "Needs Attention": "High",
  Pass: "Medium",
  "Not Applicable": "Low",
};

const issueCategoryCycle: IssueCategory[] = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Plumbing",
  "Pest",
  "Mold/Moisture",
  "Furniture",
  "Appliance",
  "Safety",
  "Other",
];

const vendorCategoryByIssueCategory: Partial<
  Record<IssueCategory, (typeof vendorCategoryValues)[number]>
> = {
  Maintenance: "Maintenance",
  Cleaning: "Cleaning",
  Paint: "Paint",
  Plumbing: "Plumbing",
  Pest: "Pest Control",
  Furniture: "Furniture",
};

export function seedOperations() {
  const allUnitRooms = db.select().from(unitRooms).all();
  const allSpaces = db.select().from(spaces).all();
  const spacesByUnitRoomId = new Map<string, typeof allSpaces>();
  for (const space of allSpaces) {
    if (!space.unitRoomId) continue;
    const list = spacesByUnitRoomId.get(space.unitRoomId) ?? [];
    list.push(space);
    spacesByUnitRoomId.set(space.unitRoomId, list);
  }

  const raUserId = "user-ra";
  const operationsUserId = "user-operations";
  const staffCycle = ["Alex Morgan", "Jordan Lee", "Priya Shah", "Unassigned"] as const;

  const inspectionRows: (typeof inspections.$inferInsert)[] = [];
  const inspectionItemRows: (typeof inspectionItems.$inferInsert)[] = [];
  const issueRows: (typeof issues.$inferInsert)[] = [];
  const taskRows: (typeof tasks.$inferInsert)[] = [];

  let issueSequence = 0;
  let taskSequence = 0;

  allUnitRooms.forEach((unit, unitIndex) => {
    // ~1 in 20 units gets an inspection this pass, rotated by building so
    // coverage spreads across every building rather than clustering in one.
    if (unitIndex % 20 !== 0) return;

    const inspectionIndex = inspectionRows.length;
    const inspectionId = `inspection-${unit.id}`;
    const status = inspectionStatusValues[inspectionIndex % inspectionStatusValues.length];
    const inspectionType =
      inspectionTypeValues[inspectionIndex % inspectionTypeValues.length];

    inspectionRows.push({
      id: inspectionId,
      organizationId: ROOT_ORGANIZATION_ID,
      buildingId: unit.buildingId,
      unitRoomId: unit.id,
      inspectionType,
      status,
      inspectorUserId: raUserId,
      scheduledDate: "2026-07-10",
    });

    const unitSpaces = (spacesByUnitRoomId.get(unit.id) ?? []).filter(
      (space) => space.inspectable,
    );

    unitSpaces.forEach((space, spaceIndex) => {
      const itemStatus =
        inspectionItemStatusCycle[
          (inspectionIndex + spaceIndex) % inspectionItemStatusCycle.length
        ];
      const hasIssue = itemStatus === "Failed" || itemStatus === "Needs Attention";
      const issueCategory = hasIssue
        ? issueCategoryCycle[(inspectionIndex + spaceIndex) % issueCategoryCycle.length]
        : null;
      const moveInBlocker = itemStatus === "Failed" && spaceIndex % 2 === 0;

      inspectionItemRows.push({
        id: `${inspectionId}-item-${spaceIndex}`,
        inspectionId,
        spaceId: space.id,
        spaceName: space.label,
        label: `${space.label} condition check`,
        status: itemStatus,
        issueCategory,
        priority: priorityByStatus[itemStatus],
        moveInBlocker,
        notes: hasIssue
          ? `${space.label} needs supervisor follow-up.`
          : `${space.label} checked in mock workflow.`,
      });

      if (itemStatus === "Failed" && issueCategory) {
        issueSequence += 1;
        const issueId = `issue-${unit.id}-${spaceIndex}`;
        const assignedTeam =
          issueAssignedTeamValues[issueSequence % issueAssignedTeamValues.length];

        issueRows.push({
          id: issueId,
          organizationId: ROOT_ORGANIZATION_ID,
          title: `${issueCategory} issue in ${space.label}`,
          buildingId: unit.buildingId,
          unitRoomId: unit.id,
          spaceId: space.id,
          spaceName: space.label,
          sourceInspectionId: inspectionId,
          sourceInspectionItemId: `${inspectionId}-item-${spaceIndex}`,
          category: issueCategory,
          priority: moveInBlocker ? "Urgent" : "High",
          status: issueSequence % 3 === 0 ? "Resolved" : "Open",
          assignedTeam,
          description: `${issueCategory} issue found in ${space.label} during inspection; flagged for ${assignedTeam} follow-up.`,
          moveInBlocker,
          dueDate: "2026-07-17",
        });

        if (issueSequence % 2 === 0) {
          taskSequence += 1;
          taskRows.push({
            id: `task-${issueId}`,
            organizationId: ROOT_ORGANIZATION_ID,
            title: `Follow up: ${issueCategory} in ${space.label}`,
            taskType: taskTypeValues[taskSequence % taskTypeValues.length],
            buildingId: unit.buildingId,
            unitRoomId: unit.id,
            spaceName: space.label,
            assignedStaffName: staffCycle[taskSequence % staffCycle.length],
            assignedTeam: taskTeamValues[taskSequence % taskTeamValues.length],
            priority: moveInBlocker ? "Urgent" : "High",
            status: taskSequence % 4 === 0 ? "Completed" : "Assigned",
            instructions: `Follow up on ${issueId}: ${issueCategory} issue in ${space.label}. Verify the condition and update the operations queue.`,
            dueDate: "2026-07-18",
            dueTime: "17:00",
            relatedIssueId: issueId,
            createdByUserId: operationsUserId,
          });
        }
      }
    });
  });

  const vendorRows = vendorCategoryValues.map((category, index) => ({
    id: `vendor-${index + 1}`,
    organizationId: ROOT_ORGANIZATION_ID,
    name: `${category} Partners ${index + 1}`,
    category,
    status: vendorStatusValues[index % vendorStatusValues.length],
    contactName: `${category} Coordinator`,
    contactPhone: `555-01${String(index).padStart(2, "0")}`,
    nextWindow: "2026-07-19 09:00",
  }));

  const workOrderRows: (typeof workOrders.$inferInsert)[] = [];
  issueRows.forEach((issue, index) => {
    const vendorCategory = vendorCategoryByIssueCategory[issue.category as IssueCategory];
    if (!vendorCategory || index % 3 !== 0) return;

    const vendor = vendorRows.find((candidate) => candidate.category === vendorCategory);
    if (!vendor) return;

    workOrderRows.push({
      id: `work-order-${issue.id}`,
      organizationId: ROOT_ORGANIZATION_ID,
      vendorId: vendor.id,
      issueId: issue.id,
      buildingId: issue.buildingId,
      status: issue.status === "Resolved" ? "Completed" : "Scheduled",
      priority: issue.priority as Priority,
      dueDate: issue.dueDate as string,
    });
  });

  db.transaction((tx) => {
    tx.delete(workOrders).run();
    tx.delete(tasks).run();
    tx.delete(issues).run();
    tx.delete(inspectionItems).run();
    tx.delete(inspections).run();
    tx.delete(vendors).run();

    tx.insert(inspections).values(inspectionRows).run();
    tx.insert(inspectionItems).values(inspectionItemRows).run();
    tx.insert(issues).values(issueRows).run();
    tx.insert(tasks).values(taskRows).run();
    tx.insert(vendors).values(vendorRows).run();
    tx.insert(workOrders).values(workOrderRows).run();
  });

  return {
    inspectionCount: inspectionRows.length,
    inspectionItemCount: inspectionItemRows.length,
    issueCount: issueRows.length,
    taskCount: taskRows.length,
    vendorCount: vendorRows.length,
    workOrderCount: workOrderRows.length,
  };
}
