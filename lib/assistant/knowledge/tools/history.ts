import { getAuditLogEntries } from "@/lib/queries/audit-log";

import type { KnowledgeAnswer } from "../types";

// The one domain the planner gates more strictly than the rest (see
// ../permissions.ts) -- mirrors the real Audit Log page's
// canAccessAdministration requirement. Never called for a role the
// permission matrix doesn't allow; the planner checks before this runs.
export function recentAuditActivity(limit = 5): KnowledgeAnswer {
  const entries = getAuditLogEntries().slice(0, limit);

  return {
    intentLabel: "history.recent_activity",
    deterministicAnswer:
      entries.length === 0
        ? "No recent operational activity has been recorded."
        : `Recent activity: ${entries.map((entry) => `${entry.action.replace(/_/g, " ")} (${entry.entityType}) by ${entry.actorName}`).join("; ")}.`,
    facts: { metric: "recent_audit_activity", entries: entries.map((entry) => ({ id: entry.id, action: entry.action, entityType: entry.entityType })), provenance: ["history"] },
    citations: entries.filter((entry) => entry.entityHref).map((entry) => ({ label: entry.summary, href: entry.entityHref as string })),
  };
}
