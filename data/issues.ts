import { getInspectionSpaceNames } from "./inspections";
import { getBuildingUnits, unitBuildings } from "./units";
import type { UnitBuilding, UnitDetail } from "./units";

export type IssueStatus =
  | "Open"
  | "Assigned"
  | "In Progress"
  | "Waiting for Vendor"
  | "Reinspection Required"
  | "Resolved";

export type IssuePriority = "Low" | "Medium" | "High" | "Urgent";

export type IssueCategory =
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

export type IssueAssignedTeam =
  | "RA Inspection Team"
  | "Maintenance"
  | "Housekeeping"
  | "Paint Crew"
  | "Vendor Escort"
  | "Operations Lead"
  | "Pending Assignment";

export type HousingIssue = {
  id: string;
  title: string;
  location: string;
  buildingId: string;
  buildingName: string;
  unitId: string;
  unitIdentifier: string;
  roomOrSpace: string;
  category: IssueCategory;
  priority: IssuePriority;
  status: IssueStatus;
  assignedTeam: IssueAssignedTeam;
  createdDate: string;
  dueDate: string;
  moveInBlocker: boolean;
  severity: number;
};

export type IssueEvidence = {
  id: string;
  label: string;
  description: string;
  capturedAt: string;
};

export type IssueTimelineStep = {
  id: string;
  label: string;
  date: string;
  complete: boolean;
  description: string;
};

export type IssueInspectionSource = {
  inspectionType: string;
  inspectedBy: string;
  inspectionDate: string;
  sourceSpace: string;
};

export type IssueReinspectionRecord = {
  id: string;
  date: string;
  result: "Pending" | "Passed" | "Needs Follow-Up";
  notes: string;
};

export type IssueRelatedTask = {
  id: string;
  title: string;
  owner: IssueAssignedTeam;
  status: IssueStatus;
  dueDate: string;
};

export type IssueActivity = {
  id: string;
  title: string;
  description: string;
  time: string;
};

export type IssueDetail = {
  issue: HousingIssue;
  description: string;
  overdue: boolean;
  evidence: IssueEvidence[];
  timeline: IssueTimelineStep[];
  inspectionSource: IssueInspectionSource;
  reinspectionHistory: IssueReinspectionRecord[];
  relatedTasks: IssueRelatedTask[];
  recentActivity: IssueActivity[];
  resolutionNotes: string;
};

export const issueStatuses: IssueStatus[] = [
  "Open",
  "Assigned",
  "In Progress",
  "Waiting for Vendor",
  "Reinspection Required",
  "Resolved",
];

export const issuePriorities: IssuePriority[] = [
  "Low",
  "Medium",
  "High",
  "Urgent",
];

export const issueCategories: IssueCategory[] = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Pest",
  "Plumbing",
  "Mold/Moisture",
  "Furniture",
  "Appliance",
  "Safety",
  "Other",
];

export const issueAssignedTeams: IssueAssignedTeam[] = [
  "RA Inspection Team",
  "Maintenance",
  "Housekeeping",
  "Paint Crew",
  "Vendor Escort",
  "Operations Lead",
  "Pending Assignment",
];

const issueTitlesByCategory: Record<IssueCategory, string[]> = {
  Maintenance: [
    "Door hardware requires repair",
    "Window latch not operating",
    "Ceiling fixture needs service",
  ],
  Cleaning: [
    "Trash and residue removal needed",
    "Surface cleaning follow-up",
    "Floor requires deep clean",
  ],
  Paint: [
    "Wall scuffs require paint touch-up",
    "Door frame paint damage",
    "Patch and paint needed",
  ],
  Pest: [
    "Pest activity reported",
    "Pest treatment follow-up",
    "Vendor pest review needed",
  ],
  Plumbing: [
    "Sink drain requires service",
    "Toilet running continuously",
    "Shower leak requires repair",
  ],
  "Mold/Moisture": [
    "Moisture concern requires review",
    "Ventilation and mildew follow-up",
    "Possible mold area needs inspection",
  ],
  Furniture: [
    "Furniture replacement needed",
    "Desk chair damage recorded",
    "Bed frame requires repair",
  ],
  Appliance: [
    "Refrigerator requires service",
    "Range burner issue",
    "Microwave replacement review",
  ],
  Safety: [
    "Smoke detector follow-up",
    "Egress path requires clearing",
    "Safety hardware review needed",
  ],
  Other: [
    "Operational follow-up needed",
    "Readiness note requires review",
    "Coordinator review requested",
  ],
};

const createdDates = [
  "2026-06-27",
  "2026-06-29",
  "2026-07-01",
  "2026-07-03",
  "2026-07-05",
  "2026-07-08",
] as const;

const dueDates = [
  "2026-07-02",
  "2026-07-05",
  "2026-07-08",
  "2026-07-10",
  "2026-07-12",
  "2026-07-15",
] as const;

const lifecycleSteps = [
  "Reported",
  "Reviewed",
  "Assigned",
  "Work Started",
  "Work Completed",
  "Reinspection",
  "Resolved",
] as const;

const inspectionTypes = [
  "Checkout Inspection",
  "Initial Turn Inspection",
  "Reinspection",
  "Final Walkthrough",
] as const;

const activityTimes = [
  "12 minutes ago",
  "44 minutes ago",
  "2 hours ago",
  "Today",
  "Yesterday",
] as const;

const categoryTeamMap: Record<IssueCategory, IssueAssignedTeam> = {
  Maintenance: "Maintenance",
  Cleaning: "Housekeeping",
  Paint: "Paint Crew",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance",
  "Mold/Moisture": "Vendor Escort",
  Furniture: "Maintenance",
  Appliance: "Maintenance",
  Safety: "Operations Lead",
  Other: "Pending Assignment",
};

const prioritySeverity: Record<IssuePriority, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Urgent: 4,
};

function getIssueTitle(category: IssueCategory, index: number) {
  const titles = issueTitlesByCategory[category];

  return titles[index % titles.length];
}

function getIssueSpace(unit: UnitDetail, seed: number) {
  const spaces = getInspectionSpaceNames(unit);

  return spaces[seed % spaces.length] ?? "Room";
}

function getVerifiedUnitReference(buildingId: string, identifier: string) {
  const building = unitBuildings.find((candidate) => candidate.id === buildingId);

  if (!building) {
    throw new Error(`Missing verified inventory building ${buildingId}`);
  }

  const unit = getBuildingUnits(building).find(
    (candidate) => candidate.identifier === identifier,
  );

  if (!unit) {
    throw new Error(`Missing verified inventory unit ${identifier}`);
  }

  return { building, unit };
}

function createVerifiedIssue(
  id: string,
  building: UnitBuilding,
  unit: UnitDetail,
  seed: number,
  category: IssueCategory,
  priority: IssuePriority,
  status: IssueStatus,
): HousingIssue {
  const moveInBlocker =
    priority === "Urgent" ||
    status === "Reinspection Required" ||
    category === "Safety" ||
    category === "Mold/Moisture";

  return {
    id,
    title: getIssueTitle(category, seed),
    location: building.location,
    buildingId: building.id,
    buildingName: building.name,
    unitId: unit.id,
    unitIdentifier: unit.identifier,
    roomOrSpace: getIssueSpace(unit, seed),
    category,
    priority,
    status,
    assignedTeam:
      status === "Open" ? "Pending Assignment" : categoryTeamMap[category],
    createdDate: createdDates[seed % createdDates.length],
    dueDate: dueDates[seed % dueDates.length],
    moveInBlocker,
    severity: prioritySeverity[priority] + (moveInBlocker ? 2 : 0),
  };
}

const verifiedIssueTargets = [
  {
    id: "ISS-REAL-B0-0001",
    buildingId: "harborview-apartments-building-0",
    identifier: "Unit 0-001",
    category: "Maintenance",
    priority: "High",
    status: "Assigned",
  },
  {
    id: "ISS-REAL-B7-0707",
    buildingId: "harborview-apartments-building-7",
    identifier: "Unit 7-707",
    category: "Cleaning",
    priority: "Medium",
    status: "In Progress",
  },
  {
    id: "ISS-REAL-ANCHOR-10101",
    buildingId: "harborview-residence-halls-anchor",
    identifier: "Aspen Room 10101",
    category: "Safety",
    priority: "Urgent",
    status: "Reinspection Required",
  },
  {
    id: "ISS-REAL-BAYSIDE-5102",
    buildingId: "harborview-residence-halls-bayside",
    identifier: "Birchwood Room 5102",
    category: "Plumbing",
    priority: "High",
    status: "Waiting for Vendor",
  },
  {
    id: "ISS-REAL-HARBOR-3101",
    buildingId: "harborview-residence-halls-harbor",
    identifier: "Fairview Room 3101",
    category: "Paint",
    priority: "Medium",
    status: "Assigned",
  },
  {
    id: "ISS-REAL-MV01-1101",
    buildingId: "crestline-village-mv-building-01",
    identifier: "Unit 1101",
    category: "Appliance",
    priority: "High",
    status: "In Progress",
  },
] satisfies Array<{
  id: string;
  buildingId: string;
  identifier: string;
  category: IssueCategory;
  priority: IssuePriority;
  status: IssueStatus;
}>;

const verifiedInventoryIssues = verifiedIssueTargets.map((target, index) => {
  const { building, unit } = getVerifiedUnitReference(
    target.buildingId,
    target.identifier,
  );

  return createVerifiedIssue(
    target.id,
    building,
    unit,
    index,
    target.category,
    target.priority,
    target.status,
  );
});

const generatedInventoryIssues: HousingIssue[] = unitBuildings.flatMap(
  (building, buildingIndex) =>
    getBuildingUnits(building)
      .filter((unit, unitIndex) => unit.openIssueCount > 0 && unitIndex % 3 === 0)
      .flatMap((unit, unitIndex) =>
        Array.from({ length: Math.min(unit.openIssueCount, 2) }, (_, issueIndex) => {
          const seed = buildingIndex + unitIndex + issueIndex;
          const category =
            unit.workCategory === "Mold" ? "Mold/Moisture" : unit.workCategory;
          const issueCategory =
            category === "None"
              ? issueCategories[seed % issueCategories.length]
              : category;
          const priority = issuePriorities[seed % issuePriorities.length];
          const status = issueStatuses[seed % issueStatuses.length];
          const moveInBlocker =
            priority === "Urgent" ||
            status === "Reinspection Required" ||
            issueCategory === "Safety" ||
            issueCategory === "Mold/Moisture";

          return {
            id: `ISS-${String(buildingIndex + 1).padStart(2, "0")}-${String(unitIndex + 1).padStart(3, "0")}-${issueIndex + 1}`,
            title: getIssueTitle(issueCategory, seed),
            location: building.location,
            buildingId: building.id,
            buildingName: building.name,
            unitId: unit.id,
            unitIdentifier: unit.identifier,
            roomOrSpace: getIssueSpace(unit, seed),
            category: issueCategory,
            priority,
            status,
            assignedTeam:
              status === "Open" ? "Pending Assignment" : categoryTeamMap[issueCategory],
            createdDate: createdDates[seed % createdDates.length],
            dueDate: dueDates[(seed + issueIndex) % dueDates.length],
            moveInBlocker,
            severity: prioritySeverity[priority] + (moveInBlocker ? 2 : 0),
          };
        }),
      ),
);

export const housingIssues: HousingIssue[] = [
  ...verifiedInventoryIssues,
  ...generatedInventoryIssues,
];

export const issueLocations = Array.from(
  new Set(housingIssues.map((issue) => issue.location)),
);

export function getIssueById(issueId: string) {
  return housingIssues.find((issue) => issue.id === issueId);
}

function getLifecycleCompleteCount(status: IssueStatus) {
  if (status === "Open") return 1;
  if (status === "Assigned") return 3;
  if (status === "In Progress" || status === "Waiting for Vendor") return 4;
  if (status === "Reinspection Required") return 6;
  if (status === "Resolved") return 7;

  return 2;
}

function getDateForStep(issue: HousingIssue, index: number) {
  if (index === 0) return issue.createdDate;
  if (index >= 5) return issue.dueDate;

  return createdDates[(index + issue.severity) % createdDates.length];
}

function getIssueTimeline(issue: HousingIssue): IssueTimelineStep[] {
  const completeCount = getLifecycleCompleteCount(issue.status);

  return lifecycleSteps.map((label, index) => ({
    id: `${issue.id}-timeline-${index + 1}`,
    label,
    date: getDateForStep(issue, index),
    complete: index < completeCount,
    description:
      index < completeCount
        ? `${label} stage recorded in the mock issue workflow.`
        : `${label} stage is still pending.`,
  }));
}

function getIssueEvidence(issue: HousingIssue): IssueEvidence[] {
  const evidenceCount = issue.priority === "Urgent" || issue.moveInBlocker ? 3 : 2;

  return Array.from({ length: evidenceCount }, (_, index) => ({
    id: `${issue.id}-evidence-${index + 1}`,
    label: `Evidence placeholder ${index + 1}`,
    description: `${issue.category} condition documented in ${issue.roomOrSpace}.`,
    capturedAt: createdDates[(index + issue.severity) % createdDates.length],
  }));
}

function getInspectionSource(issue: HousingIssue): IssueInspectionSource {
  return {
    inspectionType: inspectionTypes[issue.severity % inspectionTypes.length],
    inspectedBy:
      issue.assignedTeam === "Pending Assignment"
        ? "RA Inspection Team"
        : issue.assignedTeam,
    inspectionDate: issue.createdDate,
    sourceSpace: issue.roomOrSpace,
  };
}

function getReinspectionHistory(issue: HousingIssue): IssueReinspectionRecord[] {
  if (issue.status === "Open" || issue.status === "Assigned") {
    return [
      {
        id: `${issue.id}-reinspection-pending`,
        date: "Pending",
        result: "Pending",
        notes: "Reinspection will be scheduled after work is marked complete.",
      },
    ];
  }

  return [
    {
      id: `${issue.id}-reinspection-1`,
      date: issue.dueDate,
      result:
        issue.status === "Resolved"
          ? "Passed"
          : issue.status === "Reinspection Required"
            ? "Needs Follow-Up"
            : "Pending",
      notes:
        issue.status === "Resolved"
          ? "Issue passed mock reinspection and is ready for closure."
          : "Follow-up inspection remains attached to this issue.",
    },
  ];
}

function getRelatedTasks(issue: HousingIssue): IssueRelatedTask[] {
  return [
    {
      id: `${issue.id}-task-assign`,
      title: `Coordinate ${issue.category.toLowerCase()} follow-up`,
      owner: issue.assignedTeam,
      status: issue.status,
      dueDate: issue.dueDate,
    },
    {
      id: `${issue.id}-task-review`,
      title: "Update readiness blocker status",
      owner: "Operations Lead",
      status: issue.moveInBlocker ? "Assigned" : "Resolved",
      dueDate: issue.dueDate,
    },
  ];
}

function getRecentActivity(issue: HousingIssue): IssueActivity[] {
  return [
    {
      id: `${issue.id}-activity-created`,
      title: "Issue reported",
      description: `${issue.title} was logged for ${issue.unitIdentifier}.`,
      time: activityTimes[issue.severity % activityTimes.length],
    },
    {
      id: `${issue.id}-activity-assigned`,
      title: "Ownership reviewed",
      description: `${issue.assignedTeam} is listed as the current owner.`,
      time: activityTimes[(issue.severity + 1) % activityTimes.length],
    },
    {
      id: `${issue.id}-activity-status`,
      title: "Status updated",
      description: `Issue status is currently ${issue.status}.`,
      time: activityTimes[(issue.severity + 2) % activityTimes.length],
    },
  ];
}

export function getIssueDetail(issueId: string): IssueDetail | null {
  const issue = getIssueById(issueId);

  if (!issue) {
    return null;
  }

  return {
    issue,
    description: `${issue.title} in ${issue.roomOrSpace} at ${issue.buildingName} ${issue.unitIdentifier}. This mock record tracks assignment, readiness impact, due date, and reinspection status for the summer turn workflow.`,
    overdue:
      issue.status !== "Resolved" &&
      new Date(`${issue.dueDate}T00:00:00`).getTime() <
        new Date("2026-07-10T00:00:00").getTime(),
    evidence: getIssueEvidence(issue),
    timeline: getIssueTimeline(issue),
    inspectionSource: getInspectionSource(issue),
    reinspectionHistory: getReinspectionHistory(issue),
    relatedTasks: getRelatedTasks(issue),
    recentActivity: getRecentActivity(issue),
    resolutionNotes:
      issue.status === "Resolved"
        ? "Mock resolution notes indicate work was completed and readiness blockers were cleared."
        : "Resolution notes will be completed after work is verified and any required reinspection passes.",
  };
}
