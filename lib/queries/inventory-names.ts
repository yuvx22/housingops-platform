import { db as bayviewDb } from "@/db";
import { buildings, unitRooms } from "@/db/schema";
import type { OperationalDb } from "@/lib/environment/operationalDb";

// Live building/unit display names, straight from the database rows the
// Admin inventory editor (lib/actions/inventory-admin.ts) writes to. This is
// the one piece of the structural inventory that's actually admin-editable
// post-seed — every other structural fact (hierarchy, floor plan mix, room
// labels) still comes from data/units.ts's static, verified-template-derived
// constants, which stay fixed by design (see docs/ENGINEERING_GUIDELINES.md). Every enrichment
// query that surfaces a building/unit name to an operational page should
// overlay these maps on top of the structural object so an admin rename is
// visible everywhere, not just on /administration.
//
// Phase 3B: both functions accept an optional `db` (defaulting to
// Bayview's real connection, preserving every existing call site's exact
// behavior unchanged) so Simulation's environment-aware callers can pass
// their own connection instead.

export function getBuildingDisplayNames(db: OperationalDb = bayviewDb): Map<string, string> {
  return new Map(
    db
      .select({ id: buildings.id, displayName: buildings.displayName })
      .from(buildings)
      .all()
      .map((row) => [row.id, row.displayName]),
  );
}

export function getUnitDisplayNames(db: OperationalDb = bayviewDb): Map<string, string> {
  return new Map(
    db
      .select({ id: unitRooms.id, displayName: unitRooms.displayName })
      .from(unitRooms)
      .all()
      .map((row) => [row.id, row.displayName]),
  );
}
