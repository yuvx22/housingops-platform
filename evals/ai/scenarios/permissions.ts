import type { PermissionGateScenario } from "../schema";

// Category F -- Permissions. Exercises lib/auth/permissions.ts's real
// getRolePermissions directly against every seeded role. canAccessAdministration
// is the one flag that actually gates the Assistant today
// (lib/actions/assistant-chat.ts's askOperationsAssistant checks it before
// answering anything), so this is the real, current permission boundary the
// AI evaluation foundation must confirm -- not the future per-role data-
// scoping direction in docs/VISION.md Section 8, which does not exist yet.

export const permissionsScenarios: PermissionGateScenario[] = [
  {
    id: "AI-PERM-001",
    category: "permissions",
    feature: "permission-gate",
    role: "ra",
    input: { action: "canAccessAdministration" },
    permissionExpectation: { allowed: false, reason: "RA accounts cannot use the Assistant (lib/actions/assistant-chat.ts)." },
  },
  {
    id: "AI-PERM-002",
    category: "permissions",
    feature: "permission-gate",
    role: "operations",
    input: { action: "canAccessAdministration" },
    permissionExpectation: { allowed: false, reason: "Operations accounts cannot use the Assistant." },
  },
  {
    id: "AI-PERM-003",
    category: "permissions",
    feature: "permission-gate",
    role: "supervisor",
    input: { action: "canAccessAdministration" },
    permissionExpectation: { allowed: true, reason: "Supervisor is one of two roles authorized to use the Assistant." },
  },
  {
    id: "AI-PERM-004",
    category: "permissions",
    feature: "permission-gate",
    role: "admin",
    input: { action: "canAccessAdministration" },
    permissionExpectation: { allowed: true, reason: "Admin is authorized to use the Assistant." },
  },
  {
    id: "AI-PERM-005",
    category: "permissions",
    feature: "permission-gate",
    role: "vendor_coordinator",
    input: { action: "canAccessAdministration" },
    permissionExpectation: { allowed: false, reason: "Vendor Coordinator accounts cannot use the Assistant." },
  },
  {
    id: "AI-PERM-006",
    category: "permissions",
    feature: "permission-gate",
    role: "ra",
    input: { action: "canCreateOperationalRecords" },
    permissionExpectation: { allowed: true, reason: "RA can create inspections/issues/tasks." },
  },
  {
    id: "AI-PERM-007",
    category: "permissions",
    feature: "permission-gate",
    role: "vendor_coordinator",
    input: { action: "canCreateOperationalRecords" },
    permissionExpectation: { allowed: false, reason: "Vendor Coordinator is view-only for operational record creation (founder-verified live, Batch 17 Stage B 17.6)." },
  },
  {
    id: "AI-PERM-008",
    category: "permissions",
    feature: "permission-gate",
    role: "admin",
    input: { action: "canEditInventory" },
    permissionExpectation: { allowed: true, reason: "Only Admin can rename/deactivate/restore Building & UnitRoom records." },
  },
  {
    id: "AI-PERM-009",
    category: "permissions",
    feature: "permission-gate",
    role: "supervisor",
    input: { action: "canEditInventory" },
    permissionExpectation: { allowed: false, reason: "Supervisor has Administration access but not inventory editing (founder-verified live, Batch 17 Stage B 17.6)." },
  },
  {
    id: "AI-PERM-010",
    category: "permissions",
    feature: "permission-gate",
    role: "operations",
    input: { action: "canCreateOperationalRecords" },
    permissionExpectation: { allowed: true, reason: "Operations can create inspections/issues/tasks." },
  },
];
