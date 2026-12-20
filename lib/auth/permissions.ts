import type { RoleKey } from "@/db/schema";

// Deliberately simple, per-role flags rather than granular per-action
// permissions — matches the work order's "don't over-engineer this" guidance.
// Real usage feedback should drive anything more granular later.
export type RolePermissions = {
  canAccessAdministration: boolean;
  canCreateOperationalRecords: boolean; // inspections, issues, tasks
  canEditInventory: boolean; // rename/deactivate/restore Building & UnitRoom records
};

export const rolePermissions: Record<RoleKey, RolePermissions> = {
  ra: { canAccessAdministration: false, canCreateOperationalRecords: true, canEditInventory: false },
  operations: { canAccessAdministration: false, canCreateOperationalRecords: true, canEditInventory: false },
  supervisor: { canAccessAdministration: true, canCreateOperationalRecords: true, canEditInventory: false },
  admin: { canAccessAdministration: true, canCreateOperationalRecords: true, canEditInventory: true },
  vendor_coordinator: { canAccessAdministration: false, canCreateOperationalRecords: false, canEditInventory: false },
};

export function getRolePermissions(roleKey: RoleKey | undefined | null) {
  if (!roleKey) return null;
  return rolePermissions[roleKey];
}
