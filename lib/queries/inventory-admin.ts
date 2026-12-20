import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { auditLogs, buildings, floors, unitRooms, users } from "@/db/schema";

function getUserName(userId: string | null) {
  if (!userId) return "System";
  return db.select({ name: users.name }).from(users).where(eq(users.id, userId)).get()?.name ?? "Unknown user";
}

export function getEntityAuditTrail(entityType: "building" | "unit_room", entityId: string) {
  const rows = db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)))
    .orderBy(desc(auditLogs.createdAt))
    .all();

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    summary: row.summary,
    actorName: getUserName(row.actorUserId),
    createdAt: row.createdAt,
  }));
}

export function getAdminBuildings() {
  const buildingRows = db.select().from(buildings).orderBy(asc(buildings.displayName)).all();
  const unitRows = db
    .select({ id: unitRooms.id, buildingId: unitRooms.buildingId, status: unitRooms.status })
    .from(unitRooms)
    .all();

  return buildingRows.map((building) => {
    const buildingUnits = unitRows.filter((unit) => unit.buildingId === building.id);

    return {
      ...building,
      unitCount: buildingUnits.length,
      activeUnitCount: buildingUnits.filter((unit) => unit.status === "active").length,
    };
  });
}

export function getAdminBuildingDetail(buildingId: string) {
  const building = db.select().from(buildings).where(eq(buildings.id, buildingId)).get();
  if (!building) return null;

  const floorRows = db.select().from(floors).where(eq(floors.buildingId, buildingId)).all();
  const floorNameById = new Map(floorRows.map((floor) => [floor.id, floor.displayName]));

  const unitRows = db
    .select()
    .from(unitRooms)
    .where(eq(unitRooms.buildingId, buildingId))
    .orderBy(asc(unitRooms.displayName))
    .all();

  const units = unitRows.map((unit) => ({
    ...unit,
    floorName: floorNameById.get(unit.floorId) ?? "Unknown floor",
  }));

  return {
    building,
    units,
    auditTrail: getEntityAuditTrail("building", buildingId),
  };
}
