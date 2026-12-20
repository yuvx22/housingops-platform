import type { HousingIssue, IssueCategory } from "@/data/issues";
import type { HousingTask } from "@/data/tasks";
import type { MockVendor, VendorCategory, VendorWorkOrder } from "@/data/vendors";
import { db } from "@/db";
import { vendors as vendorsTable } from "@/db/schema";
import { getHousingIssues } from "@/lib/queries/issues";
import { getHousingTasks } from "@/lib/queries/tasks";

// Preserves the app's "derive, don't duplicate" vendor architecture: vendor
// work is computed live from real Issue/Task rows (same logic as
// data/vendors.ts), not read from a separate ledger. The real `vendors`
// table (Batch 2) is the vendor roster itself, which isn't derived data.

const issueVendorCategoryMap: Record<IssueCategory, VendorCategory | null> = {
  Maintenance: "Maintenance",
  Cleaning: "Cleaning",
  Paint: "Paint",
  Pest: "Pest Control",
  Plumbing: "Plumbing",
  "Mold/Moisture": "Maintenance",
  Furniture: "Furniture",
  Appliance: "Electrical",
  Safety: "Maintenance",
  Other: null,
};

function getVendorCategoryForTask(task: HousingTask): VendorCategory | null {
  if (task.taskType === "Vendor Escort") return "Pest Control";
  if (task.assignedTeam === "Maintenance") return "Maintenance";
  if (task.assignedTeam === "Housekeeping") return "Cleaning";
  if (task.assignedTeam === "Paint Crew") return "Paint";
  if (task.title.toLowerCase().includes("plumbing")) return "Plumbing";
  if (task.title.toLowerCase().includes("appliance")) return "Electrical";
  if (task.title.toLowerCase().includes("furniture")) return "Furniture";

  return null;
}

function workOrderFromIssue(
  issue: HousingIssue,
  vendorByCategory: Map<VendorCategory, { id: string; name: string }>,
): VendorWorkOrder | null {
  const category = issueVendorCategoryMap[issue.category];
  if (!category || issue.status === "Resolved") return null;

  const vendor = vendorByCategory.get(category);
  if (!vendor) return null;

  return {
    id: `VWO-${issue.id}`,
    sourceType: "Issue",
    sourceId: issue.id,
    sourceHref: `/issues/${issue.id}`,
    linkedIssueId: issue.id,
    title: issue.title,
    buildingId: issue.buildingId,
    buildingName: issue.buildingName,
    unitId: issue.unitId,
    unitIdentifier: issue.unitIdentifier,
    space: issue.roomOrSpace,
    category,
    priority: issue.priority,
    assignedVendor: vendor.name,
    status: issue.status,
    moveInBlocker: issue.moveInBlocker,
  };
}

function workOrderFromTask(
  task: HousingTask,
  vendorByCategory: Map<VendorCategory, { id: string; name: string }>,
): VendorWorkOrder | null {
  const category = getVendorCategoryForTask(task);
  if (!category || task.status === "Completed") return null;

  const vendor = vendorByCategory.get(category);
  if (!vendor) return null;

  return {
    id: `VWO-${task.id}`,
    sourceType: "Task",
    sourceId: task.id,
    sourceHref: `/tasks/${task.id}`,
    linkedTaskId: task.id,
    linkedIssueId: task.relatedReference?.startsWith("issue-") ? task.relatedReference : undefined,
    title: task.title,
    buildingId: task.buildingId,
    buildingName: task.buildingName,
    unitId: task.unitId,
    unitIdentifier: task.unitIdentifier,
    space: task.unitIdentifier ?? "Building-level work",
    category,
    priority: task.priority,
    assignedVendor: vendor.name,
    status: task.status,
    moveInBlocker: task.priority === "Urgent" || task.status === "Blocked",
  };
}

export function getVendorWorkOrders(): VendorWorkOrder[] {
  const vendorRows = db.select().from(vendorsTable).all();
  const vendorByCategory = new Map(vendorRows.map((vendor) => [vendor.category, vendor]));

  const issues = getHousingIssues();
  const tasksList = getHousingTasks();

  return [
    ...issues.map((issue) => workOrderFromIssue(issue, vendorByCategory)),
    ...tasksList.map((task) => workOrderFromTask(task, vendorByCategory)),
  ].filter((workOrder): workOrder is VendorWorkOrder => workOrder !== null);
}

export function getVendors(): MockVendor[] {
  const vendorRows = db.select().from(vendorsTable).all();
  const workOrders = getVendorWorkOrders();

  return vendorRows.map((vendor) => {
    const matchingWorkOrders = workOrders.filter((workOrder) => workOrder.category === vendor.category);

    return {
      id: vendor.id,
      name: vendor.name,
      category: vendor.category,
      status: vendor.status,
      nextWindow: vendor.nextWindow ?? "Unscheduled",
      activeTaskCount: matchingWorkOrders.length,
      urgentTaskCount: matchingWorkOrders.filter((workOrder) => workOrder.priority === "Urgent").length,
      buildingsAssigned: Array.from(new Set(matchingWorkOrders.map((workOrder) => workOrder.buildingName))),
    };
  });
}

export function getVendorCategories(): VendorCategory[] {
  return db.select().from(vendorsTable).all().map((vendor) => vendor.category);
}

export function getVendorBuildingImpact() {
  const workOrders = getVendorWorkOrders();

  return Array.from(
    workOrders.reduce(
      (buildingMap, workOrder) => {
        const current = buildingMap.get(workOrder.buildingName) ?? {
          buildingId: workOrder.buildingId,
          buildingName: workOrder.buildingName,
          workOrderCount: 0,
          blockerCount: 0,
          urgentCount: 0,
          categories: new Set<VendorCategory>(),
        };

        current.workOrderCount += 1;
        current.blockerCount += workOrder.moveInBlocker ? 1 : 0;
        current.urgentCount += workOrder.priority === "Urgent" ? 1 : 0;
        current.categories.add(workOrder.category);
        buildingMap.set(workOrder.buildingName, current);

        return buildingMap;
      },
      new Map<
        string,
        {
          buildingId?: string;
          buildingName: string;
          workOrderCount: number;
          blockerCount: number;
          urgentCount: number;
          categories: Set<VendorCategory>;
        }
      >(),
    ).values(),
  )
    .map((impact) => ({
      ...impact,
      categories: Array.from(impact.categories),
    }))
    .sort((firstImpact, secondImpact) => {
      if (secondImpact.blockerCount !== firstImpact.blockerCount) {
        return secondImpact.blockerCount - firstImpact.blockerCount;
      }

      return secondImpact.workOrderCount - firstImpact.workOrderCount;
    });
}
