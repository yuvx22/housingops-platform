import { housingIssues, type HousingIssue, type IssueCategory, type IssuePriority } from "./issues";
import { housingTasks, type HousingTask, type TaskPriority } from "./tasks";

export type VendorCategory =
  | "Maintenance"
  | "Paint"
  | "Pest Control"
  | "Cleaning"
  | "Plumbing"
  | "Furniture"
  | "HVAC"
  | "Electrical";

export type VendorStatus =
  | "Available"
  | "Scheduled"
  | "Delayed"
  | "Needs Follow-up";

export type MockVendor = {
  id: string;
  name: string;
  category: VendorCategory;
  status: VendorStatus;
  activeTaskCount: number;
  urgentTaskCount: number;
  buildingsAssigned: string[];
  nextWindow: string;
};

export type VendorWorkOrder = {
  id: string;
  sourceType: "Issue" | "Task";
  sourceId: string;
  sourceHref: string;
  linkedIssueId?: string;
  linkedTaskId?: string;
  title: string;
  buildingId?: string;
  buildingName: string;
  unitId?: string;
  unitIdentifier?: string;
  space: string;
  category: VendorCategory;
  priority: IssuePriority | TaskPriority;
  assignedVendor: string;
  status: string;
  moveInBlocker: boolean;
};

const vendorDefinitions = [
  {
    id: "vendor-maintenance",
    name: "Coastal Turn Maintenance",
    category: "Maintenance",
    status: "Scheduled",
    nextWindow: "Today / 10:00 AM - 1:00 PM",
  },
  {
    id: "vendor-paint",
    name: "Island Paint Crew",
    category: "Paint",
    status: "Available",
    nextWindow: "Today / 1:00 PM - 4:00 PM",
  },
  {
    id: "vendor-pest",
    name: "Gulf Coast Pest Control",
    category: "Pest Control",
    status: "Scheduled",
    nextWindow: "Tomorrow / 8:00 AM - 11:00 AM",
  },
  {
    id: "vendor-cleaning",
    name: "Spark Turn Cleaning",
    category: "Cleaning",
    status: "Needs Follow-up",
    nextWindow: "Today / 3:00 PM - 6:00 PM",
  },
  {
    id: "vendor-plumbing",
    name: "Blue Line Plumbing",
    category: "Plumbing",
    status: "Delayed",
    nextWindow: "Tomorrow / 9:00 AM - 12:00 PM",
  },
  {
    id: "vendor-furniture",
    name: "Campus Furniture Services",
    category: "Furniture",
    status: "Available",
    nextWindow: "This week / On call",
  },
  {
    id: "vendor-hvac",
    name: "South Bay HVAC",
    category: "HVAC",
    status: "Scheduled",
    nextWindow: "Tomorrow / 1:00 PM - 3:00 PM",
  },
  {
    id: "vendor-electrical",
    name: "Corpus Electrical",
    category: "Electrical",
    status: "Available",
    nextWindow: "This week / On call",
  },
] satisfies MockVendorSeed[];

type MockVendorSeed = Pick<
  MockVendor,
  "id" | "name" | "category" | "status" | "nextWindow"
>;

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

function getVendorForCategory(category: VendorCategory) {
  return vendorDefinitions.find((vendor) => vendor.category === category);
}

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

function workOrderFromIssue(issue: HousingIssue): VendorWorkOrder | null {
  const category = issueVendorCategoryMap[issue.category];
  if (!category || issue.status === "Resolved") return null;

  const vendor = getVendorForCategory(category);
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

function workOrderFromTask(task: HousingTask): VendorWorkOrder | null {
  const category = getVendorCategoryForTask(task);
  if (!category || task.status === "Completed") return null;

  const vendor = getVendorForCategory(category);
  if (!vendor) return null;

  return {
    id: `VWO-${task.id}`,
    sourceType: "Task",
    sourceId: task.id,
    sourceHref: `/tasks/${task.id}`,
    linkedTaskId: task.id,
    linkedIssueId: task.relatedReference?.startsWith("ISS-")
      ? task.relatedReference
      : undefined,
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

export const vendorWorkOrders: VendorWorkOrder[] = [
  ...housingIssues.map(workOrderFromIssue),
  ...housingTasks.map(workOrderFromTask),
].filter((workOrder): workOrder is VendorWorkOrder => workOrder !== null);

export const mockVendors: MockVendor[] = vendorDefinitions.map((vendor) => {
  const workOrders = vendorWorkOrders.filter(
    (workOrder) => workOrder.category === vendor.category,
  );

  return {
    ...vendor,
    activeTaskCount: workOrders.length,
    urgentTaskCount: workOrders.filter(
      (workOrder) => workOrder.priority === "Urgent",
    ).length,
    buildingsAssigned: Array.from(
      new Set(workOrders.map((workOrder) => workOrder.buildingName)),
    ),
  };
});

export const vendorCategories: VendorCategory[] = vendorDefinitions.map(
  (vendor) => vendor.category,
);

export const vendorStatuses: VendorStatus[] = [
  "Available",
  "Scheduled",
  "Delayed",
  "Needs Follow-up",
];

export function getVendorBuildingImpact() {
  return Array.from(
    vendorWorkOrders.reduce(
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
