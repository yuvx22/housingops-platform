import type { RoleKey } from "@/db/schema";

import type { KnowledgeDomain } from "./types";

// Domain-level access matrix for the knowledge layer. This is deliberately
// separate from (and stricter than, never looser than) lib/auth/permissions.ts's
// canAccessAdministration gate that currently fronts the whole Assistant --
// today, every caller of this layer already has canAccessAdministration
// (Supervisor/Admin), so no real request can ever hit a denied domain. This
// matrix exists so a FUTURE role-specific assistant (RA field assistant,
// Vendor Coordinator assistant -- docs/VISION.md Section 8) can safely reuse
// the exact same tools without re-deriving a permission model, and so this
// sprint can prove that reuse would be safe today, before it's ever built.
//
// "history" (audit-log-derived questions) mirrors the real Audit Log page's
// canAccessAdministration requirement exactly -- Supervisor/Admin only.
const DOMAIN_ACCESS: Record<KnowledgeDomain, readonly RoleKey[]> = {
  inventory: ["admin", "supervisor", "operations", "ra"],
  readiness: ["admin", "supervisor", "operations", "ra"],
  checkout: ["admin", "supervisor", "operations", "ra"],
  inspections: ["admin", "supervisor", "operations", "ra"],
  issues: ["admin", "supervisor", "operations", "ra", "vendor_coordinator"],
  tasks: ["admin", "supervisor", "operations", "ra", "vendor_coordinator"],
  vendors: ["admin", "supervisor", "operations", "ra", "vendor_coordinator"],
  history: ["admin", "supervisor"],
};

export function canAccessDomain(roleKey: RoleKey | undefined | null, domain: KnowledgeDomain): boolean {
  if (!roleKey) return false;
  return DOMAIN_ACCESS[domain].includes(roleKey);
}

export function canAccessAllDomains(roleKey: RoleKey | undefined | null, domains: KnowledgeDomain[]): boolean {
  return domains.every((domain) => canAccessDomain(roleKey, domain));
}
