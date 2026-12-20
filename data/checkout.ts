export type CheckoutStatus =
  | "Pending"
  | "In Progress"
  | "Ready for Inspection"
  | "Completed"
  | "Improper Checkout";

export type CheckoutReviewStatus =
  | "Not Started"
  | "In Review"
  | "Approved"
  | "Flagged";

export type CheckoutKeyStatus = "Not Returned" | "Returned" | "Lost / Reported";

export type CheckoutHandoffStatus =
  | "Not Started"
  | "Scheduled"
  | "In Progress"
  | "Complete";

// Operational checkout record only — location, unit, and turn-condition
// fields. No resident identity, booking, or occupancy data (see docs/ENGINEERING_GUIDELINES.md).
export type HousingCheckout = {
  id: string;
  buildingId: string;
  buildingName: string;
  location: string;
  unitId: string;
  unitIdentifier: string;
  roomOrSpace: string;
  status: CheckoutStatus;
  raReviewStatus: CheckoutReviewStatus;
  keyStatus: CheckoutKeyStatus;
  trashPresent: boolean;
  damageNoted: boolean;
  furnitureConcern: boolean;
  followUpNeeded: boolean;
  inspectionHandoffStatus: CheckoutHandoffStatus;
  checkoutDate: string;
};

export type CheckoutTimelineStep = {
  id: string;
  label: string;
  date: string;
  complete: boolean;
  description: string;
};

export type CheckoutLinkedInspection = {
  id: string;
  inspectionType: string;
  status: string;
  scheduledDate: string;
};

export type CheckoutRelatedIssue = {
  id: string;
  title: string;
  status: string;
  priority: string;
};

export type CheckoutRelatedTask = {
  id: string;
  title: string;
  status: string;
  dueDate: string;
};

export type CheckoutActivity = {
  id: string;
  title: string;
  description: string;
  time: string;
};

export type CheckoutDetail = {
  checkout: HousingCheckout;
  notes: string;
  timeline: CheckoutTimelineStep[];
  linkedInspection: CheckoutLinkedInspection | null;
  relatedIssues: CheckoutRelatedIssue[];
  relatedTasks: CheckoutRelatedTask[];
  recentActivity: CheckoutActivity[];
};

export const checkoutStatuses: CheckoutStatus[] = [
  "Pending",
  "In Progress",
  "Ready for Inspection",
  "Completed",
  "Improper Checkout",
];

export const checkoutReviewStatuses: CheckoutReviewStatus[] = [
  "Not Started",
  "In Review",
  "Approved",
  "Flagged",
];

export const checkoutKeyStatuses: CheckoutKeyStatus[] = [
  "Not Returned",
  "Returned",
  "Lost / Reported",
];

export const checkoutHandoffStatuses: CheckoutHandoffStatus[] = [
  "Not Started",
  "Scheduled",
  "In Progress",
  "Complete",
];
