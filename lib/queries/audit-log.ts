import { desc } from "drizzle-orm";

import { db } from "@/db";
import { auditLogs, users, type AuditableEntityType, type OriginType } from "@/db/schema";

export type AuditLogEntry = {
  id: string;
  entityType: AuditableEntityType;
  entityId: string;
  action: string;
  actorName: string;
  originType: OriginType;
  summary: string;
  diff: Record<string, { before: unknown; after: unknown }> | null;
  createdAt: string;
  entityHref: string | null;
};

// Only entity types with a real detail page get a link — building/unit_room
// audit entries are reviewed in place on /administration, not a dedicated
// detail route.
const entityHrefBuilders: Partial<Record<AuditableEntityType, (entityId: string) => string>> = {
  issue: (id) => `/issues/${id}`,
  task: (id) => `/tasks/${id}`,
  inspection: (id) => `/inspections/${id}`,
  checkout: (id) => `/checkout/${id}`,
};

function parseDiff(raw: string | null): AuditLogEntry["diff"] {
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuditLogEntry["diff"];
  } catch {
    return null;
  }
}

export function getAuditLogEntries(): AuditLogEntry[] {
  const rows = db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).all();
  const userNameById = new Map(
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .all()
      .map((user) => [user.id, user.name]),
  );

  return rows.map((row) => {
    const actorLabel = row.actorUserId ? (userNameById.get(row.actorUserId) ?? "Unknown user") : "System";

    return {
      id: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      action: row.action,
      actorName: row.originType === "ai" ? `AI (approved by ${actorLabel})` : actorLabel,
      originType: row.originType,
      summary: row.summary,
      diff: parseDiff(row.diff),
      createdAt: row.createdAt,
      entityHref: entityHrefBuilders[row.entityType]?.(row.entityId) ?? null,
    };
  });
}

export function getAuditLogActorOptions(entries: AuditLogEntry[]): string[] {
  return Array.from(new Set(entries.map((entry) => entry.actorName))).sort((a, b) => a.localeCompare(b));
}
