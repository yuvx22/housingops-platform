import { db } from "@/db";
import {
  checkoutHandoffStatusValues,
  checkoutKeyStatusValues,
  checkoutRecords,
  checkoutReviewStatusValues,
  checkoutStatusValues,
  ROOT_ORGANIZATION_ID,
  unitRooms,
} from "@/db/schema";

// Deterministic (no randomness) — mirrors the index-cycling style already
// used by db/seed/operations.ts, applied against the real seeded
// unit_rooms. Offset from the inspection/issue seed cadence so checkout
// coverage overlaps only partially with inspected units.

export function seedCheckout() {
  const allUnitRooms = db.select().from(unitRooms).all();
  const raUserId = "user-ra";

  const checkoutRows: (typeof checkoutRecords.$inferInsert)[] = [];

  allUnitRooms.forEach((unit, unitIndex) => {
    // ~1 in 12 units gets a checkout record this pass.
    if (unitIndex % 12 !== 3) return;

    const sequence = checkoutRows.length;
    const status = checkoutStatusValues[sequence % checkoutStatusValues.length];
    const raReviewStatus = checkoutReviewStatusValues[sequence % checkoutReviewStatusValues.length];
    const keyStatus = checkoutKeyStatusValues[sequence % checkoutKeyStatusValues.length];
    const inspectionHandoffStatus =
      checkoutHandoffStatusValues[sequence % checkoutHandoffStatusValues.length];
    const trashPresent = sequence % 3 === 0;
    const damageNoted = sequence % 4 === 0;
    const furnitureConcern = sequence % 5 === 0;
    const followUpNeeded = trashPresent || damageNoted || furnitureConcern;
    const findings = [
      trashPresent ? "trash" : null,
      damageNoted ? "damage" : null,
      furnitureConcern ? "a furniture concern" : null,
    ].filter((value): value is string => value !== null);

    checkoutRows.push({
      id: `checkout-${unit.id}`,
      organizationId: ROOT_ORGANIZATION_ID,
      buildingId: unit.buildingId,
      unitRoomId: unit.id,
      status,
      raReviewStatus,
      keyStatus,
      trashPresent,
      damageNoted,
      furnitureConcern,
      followUpNeeded,
      inspectionHandoffStatus,
      notes:
        findings.length > 0
          ? `Checkout review found ${findings.join(", ")}.`
          : "Checkout reviewed with no condition findings.",
      checkoutDate: "2026-07-09",
      loggedByUserId: raUserId,
    });
  });

  db.transaction((tx) => {
    tx.delete(checkoutRecords).run();
    tx.insert(checkoutRecords).values(checkoutRows).run();
  });

  return { checkoutCount: checkoutRows.length };
}
