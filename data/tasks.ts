import { housingIssues, type HousingIssue } from "./issues";

export type TaskType =
  | "Inspection"
  | "Reinspection"
  | "Vendor Escort"
  | "Maintenance Follow-Up"
  | "Cleaning Verification"
  | "Final Walkthrough"
  | "General Operations";

export type TaskStatus =
  | "Unassigned"
  | "Assigned"
  | "In Progress"
  | "Blocked"
  | "Completed"
  | "Overdue";

export type TaskPriority = "Low" | "Medium" | "High" | "Urgent";

export type TaskTeam =
  | "RA Inspection Team"
  | "Maintenance"
  | "Housekeeping"
  | "Paint Crew"
  | "Vendor Escort"
  | "Operations Lead"
  | "Turn Desk";

export type TaskStaffMember =
  | "Unassigned"
  | "Alex Morgan"
  | "Jordan Lee"
  | "Priya Shah"
  | "Mateo Garcia"
  | "Sam Taylor"
  | "Nina Patel";

export type HousingTask = {
  id: string;
  title: string;
  taskType: TaskType;
  location: string;
  buildingId?: string;
  buildingName: string;
  unitId?: string;
  unitIdentifier?: string;
  // Sprint 25: widened from TaskStaffMember to plain string -- the database
  // column is no longer enum-constrained to this mock roster (see
  // db/schema.ts's note on `tasks`). TaskStaffMember itself is unchanged
  // and still used below for this file's own seed/mock generation and the
  // New Task form's dropdown options.
  assignedStaff: string;
  assignedTeam: TaskTeam;
  priority: TaskPriority;
  status: TaskStatus;
  createdDate: string;
  dueDate: string;
  dueTime: string;
  relatedReference?: string;
};

export type TaskChecklistItem = {
  id: string;
  label: string;
  complete: boolean;
  required: boolean;
};

export type TaskAssignmentHistoryItem = {
  id: string;
  date: string;
  actor: string;
  description: string;
};

export type TaskTimelineStep = {
  id: string;
  label: string;
  date: string;
  complete: boolean;
  description: string;
};

export type TaskNote = {
  id: string;
  author: string;
  date: string;
  body: string;
};

export type TaskActivity = {
  id: string;
  title: string;
  description: string;
  time: string;
};

export type TaskTypeContext = {
  label: string;
  details: Array<{
    label: string;
    value: string;
  }>;
};

export type TaskDetail = {
  task: HousingTask;
  instructions: string;
  accessDetails: string;
  linkedReferenceDescription: string;
  overdue: boolean;
  blocked: boolean;
  typeContext: TaskTypeContext;
  checklist: TaskChecklistItem[];
  assignmentHistory: TaskAssignmentHistoryItem[];
  timeline: TaskTimelineStep[];
  notes: TaskNote[];
  recentActivity: TaskActivity[];
  completionRequirements: string[];
};

export type TodayOperationsSummary = {
  staffAssigned: number;
  staffAvailable: number;
  vendorEscortsScheduled: number;
  urgentTasksRemaining: number;
};

export const taskTypes: TaskType[] = [
  "Inspection",
  "Reinspection",
  "Vendor Escort",
  "Maintenance Follow-Up",
  "Cleaning Verification",
  "Final Walkthrough",
  "General Operations",
];

export const taskStatuses: TaskStatus[] = [
  "Unassigned",
  "Assigned",
  "In Progress",
  "Blocked",
  "Completed",
  "Overdue",
];

export const taskPriorities: TaskPriority[] = [
  "Low",
  "Medium",
  "High",
  "Urgent",
];

export const taskTeams: TaskTeam[] = [
  "RA Inspection Team",
  "Maintenance",
  "Housekeeping",
  "Paint Crew",
  "Vendor Escort",
  "Operations Lead",
  "Turn Desk",
];

export const taskStaffMembers: TaskStaffMember[] = [
  "Unassigned",
  "Alex Morgan",
  "Jordan Lee",
  "Priya Shah",
  "Mateo Garcia",
  "Sam Taylor",
  "Nina Patel",
];

const dueTimes = ["8:30 AM", "10:00 AM", "1:00 PM", "3:30 PM", "5:00 PM"] as const;

const timelineLabels = [
  "Created",
  "Assigned",
  "Started",
  "Blocked Review",
  "Work Complete",
  "Verified",
] as const;

const activityTimes = [
  "10 minutes ago",
  "38 minutes ago",
  "2 hours ago",
  "Today",
  "Yesterday",
] as const;

const categoryTaskTypeMap: Record<HousingIssue["category"], TaskType> = {
  Maintenance: "Maintenance Follow-Up",
  Cleaning: "Cleaning Verification",
  Paint: "Maintenance Follow-Up",
  Pest: "Vendor Escort",
  Plumbing: "Maintenance Follow-Up",
  "Mold/Moisture": "Vendor Escort",
  Furniture: "Maintenance Follow-Up",
  Appliance: "Maintenance Follow-Up",
  Safety: "Reinspection",
  Other: "General Operations",
};

const teamMap: Record<HousingIssue["assignedTeam"], TaskTeam> = {
  "RA Inspection Team": "RA Inspection Team",
  Maintenance: "Maintenance",
  Housekeeping: "Housekeeping",
  "Paint Crew": "Paint Crew",
  "Vendor Escort": "Vendor Escort",
  "Operations Lead": "Operations Lead",
  "Pending Assignment": "Turn Desk",
};

const statusFromIssueStatus: Record<HousingIssue["status"], TaskStatus> = {
  Open: "Unassigned",
  Assigned: "Assigned",
  "In Progress": "In Progress",
  "Waiting for Vendor": "Blocked",
  "Reinspection Required": "Assigned",
  Resolved: "Completed",
};

const priorityOrder: Record<TaskPriority, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Urgent: 4,
};

function staffForIndex(index: number, status: TaskStatus): TaskStaffMember {
  if (status === "Unassigned") {
    return "Unassigned";
  }

  return taskStaffMembers[(index % (taskStaffMembers.length - 1)) + 1];
}

function taskFromIssue(issue: HousingIssue, index: number): HousingTask {
  const status =
    issue.dueDate < "2026-07-10" && issue.status !== "Resolved"
      ? "Overdue"
      : statusFromIssueStatus[issue.status];
  const taskType = categoryTaskTypeMap[issue.category];

  return {
    id: `TASK-${String(index + 1).padStart(4, "0")}`,
    title:
      taskType === "Vendor Escort"
        ? `Escort vendor for ${issue.category.toLowerCase()} work`
        : `${taskType} for ${issue.roomOrSpace}`,
    taskType,
    location: issue.location,
    buildingId: issue.buildingId,
    buildingName: issue.buildingName,
    unitId: issue.unitId,
    unitIdentifier: issue.unitIdentifier,
    assignedStaff: staffForIndex(index, status),
    assignedTeam: teamMap[issue.assignedTeam],
    priority: issue.priority,
    status,
    createdDate: issue.createdDate,
    dueDate: issue.dueDate,
    dueTime: dueTimes[index % dueTimes.length],
    relatedReference: issue.id,
  };
}

const generalTasks: HousingTask[] = [
  {
    id: "TASK-GEN-001",
    title: "Prepare Harborview first-pass inspection packets",
    taskType: "Inspection",
    location: "Harborview",
    buildingName: "Multiple buildings",
    assignedStaff: "Alex Morgan",
    assignedTeam: "RA Inspection Team",
    priority: "Medium",
    status: "In Progress",
    createdDate: "2026-07-08",
    dueDate: "2026-07-10",
    dueTime: "10:00 AM",
    relatedReference: "INS-HARBORVIEW-TURN",
  },
  {
    id: "TASK-GEN-002",
    title: "Confirm vendor escort schedule",
    taskType: "Vendor Escort",
    location: "Crestline Village",
    buildingName: "Multiple buildings",
    assignedStaff: "Jordan Lee",
    assignedTeam: "Vendor Escort",
    priority: "High",
    status: "Assigned",
    createdDate: "2026-07-09",
    dueDate: "2026-07-10",
    dueTime: "8:30 AM",
    relatedReference: "VENDOR-SCHEDULE",
  },
  {
    id: "TASK-GEN-003",
    title: "Review completed cleaning verifications",
    taskType: "Cleaning Verification",
    location: "Harborview",
    buildingName: "Residence Halls",
    assignedStaff: "Priya Shah",
    assignedTeam: "Housekeeping",
    priority: "Low",
    status: "Completed",
    createdDate: "2026-07-09",
    dueDate: "2026-07-10",
    dueTime: "1:00 PM",
    relatedReference: "CLEANING-QUEUE",
  },
  {
    id: "TASK-GEN-004",
    title: "Run final walkthrough readiness spot check",
    taskType: "Final Walkthrough",
    location: "Crestline Village",
    buildingName: "MV Building 08",
    assignedStaff: "Nina Patel",
    assignedTeam: "Operations Lead",
    priority: "Urgent",
    status: "Assigned",
    createdDate: "2026-07-09",
    dueDate: "2026-07-10",
    dueTime: "3:30 PM",
    relatedReference: "FINAL-WALKTHROUGH",
  },
];

export const housingTasks: HousingTask[] = [
  ...housingIssues.slice(0, 90).map(taskFromIssue),
  ...generalTasks,
];

export const taskLocations = Array.from(
  new Set(housingTasks.map((task) => task.location)),
);

export function getTodayOperationsSummary(
  tasks: HousingTask[],
): TodayOperationsSummary {
  const activeTodayTasks = tasks.filter(
    (task) => task.dueDate === "2026-07-10" && task.status !== "Completed",
  );

  return {
    staffAssigned: new Set(
      activeTodayTasks
        .map((task) => task.assignedStaff)
        .filter((staff) => staff !== "Unassigned"),
    ).size,
    staffAvailable: 3,
    vendorEscortsScheduled: activeTodayTasks.filter(
      (task) => task.taskType === "Vendor Escort",
    ).length,
    urgentTasksRemaining: activeTodayTasks.filter(
      (task) => task.priority === "Urgent",
    ).length,
  };
}

export function compareTaskPriority(
  firstTask: HousingTask,
  secondTask: HousingTask,
) {
  return priorityOrder[secondTask.priority] - priorityOrder[firstTask.priority];
}

export function getTaskById(taskId: string) {
  return housingTasks.find((task) => task.id === taskId);
}

function getTaskCompleteStepCount(status: TaskStatus) {
  if (status === "Unassigned") return 1;
  if (status === "Assigned") return 2;
  if (status === "In Progress") return 3;
  if (status === "Blocked" || status === "Overdue") return 4;
  if (status === "Completed") return 6;

  return 2;
}

function getTaskTypeContext(task: HousingTask): TaskTypeContext {
  if (task.taskType === "Vendor Escort") {
    return {
      label: "Vendor Escort Context",
      details: [
        { label: "Vendor", value: "Coastal Turn Services" },
        { label: "Arrival window", value: `${task.dueDate} / ${task.dueTime}` },
        {
          label: "Assigned units",
          value: task.unitIdentifier ?? "Multiple units in assigned area",
        },
        {
          label: "Access notes",
          value: "Meet vendor at building entry and remain available for unit access.",
        },
      ],
    };
  }

  if (task.taskType === "Inspection" || task.taskType === "Reinspection") {
    return {
      label: "Inspection Context",
      details: [
        { label: "Inspection type", value: task.taskType },
        { label: "Unit", value: task.unitIdentifier ?? "Multiple units" },
        {
          label: "Required spaces",
          value: "Living area, bedrooms, bathrooms, kitchen, and applicable common spaces",
        },
      ],
    };
  }

  if (task.taskType === "Maintenance Follow-Up") {
    return {
      label: "Maintenance Context",
      details: [
        { label: "Issue category", value: "Maintenance" },
        { label: "Work status", value: task.status },
        { label: "Verification required", value: "Yes, before readiness approval" },
      ],
    };
  }

  if (task.taskType === "Final Walkthrough") {
    return {
      label: "Final Walkthrough Context",
      details: [
        { label: "Readiness checklist", value: "Required before move-in ready" },
        { label: "Approval requirement", value: "Operations Lead sign-off" },
        { label: "Unit scope", value: task.unitIdentifier ?? task.buildingName },
      ],
    };
  }

  return {
    label: "Task Context",
    details: [
      { label: "Task type", value: task.taskType },
      { label: "Operational area", value: `${task.location} / ${task.buildingName}` },
      { label: "Reference", value: task.relatedReference ?? "No linked reference" },
    ],
  };
}

function getTaskChecklist(task: HousingTask): TaskChecklistItem[] {
  return [
    {
      id: `${task.id}-check-location`,
      label: "Confirm location and unit access",
      complete: task.status !== "Unassigned",
      required: true,
    },
    {
      id: `${task.id}-check-work`,
      label: "Complete assigned work or inspection steps",
      complete: task.status === "Completed",
      required: true,
    },
    {
      id: `${task.id}-check-reference`,
      label: "Update linked issue or inspection reference",
      complete: task.status === "Completed" || task.status === "In Progress",
      required: Boolean(task.relatedReference),
    },
    {
      id: `${task.id}-check-notes`,
      label: "Add task notes for coordinator review",
      complete: task.status !== "Unassigned",
      required: false,
    },
  ];
}

function getAssignmentHistory(task: HousingTask): TaskAssignmentHistoryItem[] {
  return [
    {
      id: `${task.id}-history-created`,
      date: task.createdDate,
      actor: "Turn Desk",
      description: "Task created from mock operations queue.",
    },
    {
      id: `${task.id}-history-assigned`,
      date: task.createdDate,
      actor: task.assignedTeam,
      description:
        task.assignedStaff === "Unassigned"
          ? "Task is waiting for staff assignment."
          : `${task.assignedStaff} assigned to complete this task.`,
    },
  ];
}

function getTaskTimeline(task: HousingTask): TaskTimelineStep[] {
  const completeCount = getTaskCompleteStepCount(task.status);

  return timelineLabels.map((label, index) => ({
    id: `${task.id}-timeline-${index + 1}`,
    label,
    date: index === 0 ? task.createdDate : task.dueDate,
    complete: index < completeCount,
    description:
      index < completeCount
        ? `${label} stage recorded in the mock task workflow.`
        : `${label} stage is still pending.`,
  }));
}

function getTaskNotes(task: HousingTask): TaskNote[] {
  return [
    {
      id: `${task.id}-note-1`,
      author: task.assignedStaff,
      date: task.createdDate,
      body:
        task.status === "Unassigned"
          ? "Awaiting staff assignment before field work can begin."
          : "Mock note: task reviewed for daily operations planning.",
    },
    {
      id: `${task.id}-note-2`,
      author: "Operations Lead",
      date: task.dueDate,
      body: "Confirm updates are reflected in readiness and linked issue queues.",
    },
  ];
}

function getTaskActivity(task: HousingTask): TaskActivity[] {
  return [
    {
      id: `${task.id}-activity-created`,
      title: "Task created",
      description: `${task.title} added to the operations queue.`,
      time: activityTimes[task.id.length % activityTimes.length],
    },
    {
      id: `${task.id}-activity-status`,
      title: "Status reviewed",
      description: `Task status is currently ${task.status}.`,
      time: activityTimes[(task.id.length + 1) % activityTimes.length],
    },
    {
      id: `${task.id}-activity-owner`,
      title: "Ownership checked",
      description: `${task.assignedTeam} owns this task.`,
      time: activityTimes[(task.id.length + 2) % activityTimes.length],
    },
  ];
}

function getCompletionRequirements(task: HousingTask): string[] {
  if (task.taskType === "Vendor Escort") {
    return [
      "Vendor arrival and departure are confirmed.",
      "All assigned units are accessed and secured.",
      "Any new blockers are logged as issues.",
    ];
  }

  if (task.taskType === "Inspection" || task.taskType === "Reinspection") {
    return [
      "Required spaces are reviewed.",
      "Pass/fail outcomes are recorded.",
      "Move-in blockers are marked for coordinator follow-up.",
    ];
  }

  if (task.taskType === "Final Walkthrough") {
    return [
      "Readiness checklist is complete.",
      "Open blockers are cleared or escalated.",
      "Operations Lead approval is recorded.",
    ];
  }

  return [
    "Assigned work is complete.",
    "Related issue or inspection reference is updated.",
    "Coordinator notes are ready for review.",
  ];
}

export function getTaskDetail(taskId: string): TaskDetail | null {
  const task = getTaskById(taskId);

  if (!task) {
    return null;
  }

  return {
    task,
    instructions: `Complete ${task.taskType.toLowerCase()} work for ${task.location} / ${task.buildingName}${task.unitIdentifier ? ` / ${task.unitIdentifier}` : ""}. Keep readiness blockers visible and update the related reference when work changes state.`,
    accessDetails: task.unitIdentifier
      ? `Access ${task.unitIdentifier} through the building operations key process. Confirm the unit is secured after work.`
      : "Coordinate with the Turn Desk for building-level access and any vendor escort requirements.",
    linkedReferenceDescription: task.relatedReference
      ? `${task.relatedReference} is linked for mock traceability.`
      : "No linked issue or inspection reference is attached.",
    overdue: task.status !== "Completed" && task.dueDate < "2026-07-10",
    blocked: task.status === "Blocked" || task.status === "Overdue",
    typeContext: getTaskTypeContext(task),
    checklist: getTaskChecklist(task),
    assignmentHistory: getAssignmentHistory(task),
    timeline: getTaskTimeline(task),
    notes: getTaskNotes(task),
    recentActivity: getTaskActivity(task),
    completionRequirements: getCompletionRequirements(task),
  };
}
