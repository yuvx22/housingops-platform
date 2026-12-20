import { hashPassword } from "@/lib/auth/password";
import {
  buildings,
  floorPlans,
  floorPlanSpaceTemplates,
  floors,
  housingAreas,
  inspectionConfigItems,
  locations,
  organizations,
  roleKeys,
  roles,
  spaces,
  unitRooms,
  users,
  vendors,
  vendorCategoryValues,
  type RoleKey,
} from "@/db/schema";
import { writeSimulationClockBaseline } from "@/lib/clock";
import type { SimulationDb } from "@/lib/simulation/db";

// Simulation State University (SSU) -- Phase 3A's deterministic, synthetic,
// 36-unit test institution. Deliberately named to be unmistakably distinct
// from Cedar Harbor University (the Sprint 26 onboarding-experiment
// artifact, a different, paused workstream) and from Bayview Housing (the
// one real organization).
//
// "Deterministic" here describes the STRUCTURAL data this function
// produces -- every id, name, count, and relationship is fixed and
// reproducible across runs. Password hashes are the one intentional
// exception: hashPassword() salts randomly on every call (correct security
// practice), so re-seeding produces different stored hashes for the SAME
// known plaintext password -- that does not affect functional
// determinism, since the login credential itself never changes.

export const SIMULATION_ORGANIZATION_ID = "org-simulation-state-university";
export const SIMULATION_DEV_PASSWORD = "housingops-simulation-dev";

// Day 1 of the simulated summer turn -- deliberately distinct from
// lib/today.ts's Bayview-mock "2026-07-10" so the two synthetic
// institutions' dates are never confused with each other.
export const SIMULATION_BASELINE_INSTANT = new Date("2026-06-01T08:00:00.000Z");

const LOCATION_ID = "sim-location-founders-ridge";
const HOUSING_AREA_RESIDENCE_HALLS_ID = "sim-housing-area-residence-halls";
const HOUSING_AREA_APARTMENTS_ID = "sim-housing-area-apartments";

const BUILDING_FOUNDERS_HALL_ID = "sim-building-founders-hall";
const BUILDING_RIDGELINE_ID = "sim-building-ridgeline-apartments";

// --- Floor plans -----------------------------------------------------------
// 6 floor plans across the 2 buildings, matching
// docs/testing/SIMULATION_ENVIRONMENT_DESIGN.md Section 3 exactly.

const FLOOR_PLAN_STANDARD_DOUBLE = "fp-standard-double";
const FLOOR_PLAN_STANDARD_SINGLE = "fp-standard-single";
const FLOOR_PLAN_ADA_DOUBLE = "fp-ada-double";
const FLOOR_PLAN_2BED_1BATH = "fp-2bed-1bath";
const FLOOR_PLAN_4BED_2BATH = "fp-4bed-2bath";
const FLOOR_PLAN_ADA_1BED = "fp-ada-1bed";

type FloorPlanDefinition = {
  key: string;
  displayName: string;
  capacity: number;
  isAda: boolean;
  privateBathroom: boolean;
  bedrooms: string[];
  hasKitchen: boolean;
  extraBathrooms: number; // beyond the first, for the 4-bed/2-bath plan
};

const FLOOR_PLAN_DEFINITIONS: FloorPlanDefinition[] = [
  {
    key: FLOOR_PLAN_STANDARD_DOUBLE,
    displayName: "Standard Double",
    capacity: 2,
    isAda: false,
    privateBathroom: false,
    bedrooms: ["Bedroom A", "Bedroom B"],
    hasKitchen: false,
    extraBathrooms: 0,
  },
  {
    key: FLOOR_PLAN_STANDARD_SINGLE,
    displayName: "Standard Single",
    capacity: 1,
    isAda: false,
    privateBathroom: false,
    bedrooms: ["Bedroom A"],
    hasKitchen: false,
    extraBathrooms: 0,
  },
  {
    key: FLOOR_PLAN_ADA_DOUBLE,
    displayName: "ADA Double",
    capacity: 2,
    isAda: true,
    privateBathroom: true,
    bedrooms: ["Bedroom A", "Bedroom B"],
    hasKitchen: false,
    extraBathrooms: 0,
  },
  {
    key: FLOOR_PLAN_2BED_1BATH,
    displayName: "2-Bed / 1-Bath Apartment",
    capacity: 2,
    isAda: false,
    privateBathroom: true,
    bedrooms: ["Bedroom A", "Bedroom B"],
    hasKitchen: true,
    extraBathrooms: 0,
  },
  {
    key: FLOOR_PLAN_4BED_2BATH,
    displayName: "4-Bed / 2-Bath Apartment",
    capacity: 4,
    isAda: false,
    privateBathroom: true,
    bedrooms: ["Bedroom A", "Bedroom B", "Bedroom C", "Bedroom D"],
    hasKitchen: true,
    extraBathrooms: 1,
  },
  {
    key: FLOOR_PLAN_ADA_1BED,
    displayName: "ADA 1-Bed Apartment",
    capacity: 1,
    isAda: true,
    privateBathroom: true,
    bedrooms: ["Bedroom A"],
    hasKitchen: true,
    extraBathrooms: 0,
  },
];

// --- Unit layout -------------------------------------------------------
// Founders Hall: 4 floors x 5 units/floor = 20 units.
// Ridgeline Apartments: 4 floors x 4 units/floor = 16 units.
// Total: 36 units, matching the approved design exactly.

const FOUNDERS_HALL_FLOOR_PATTERN = [
  FLOOR_PLAN_STANDARD_DOUBLE,
  FLOOR_PLAN_STANDARD_DOUBLE,
  FLOOR_PLAN_STANDARD_SINGLE,
  FLOOR_PLAN_STANDARD_SINGLE,
  FLOOR_PLAN_ADA_DOUBLE,
];

const RIDGELINE_FLOOR_PATTERN = [
  FLOOR_PLAN_2BED_1BATH,
  FLOOR_PLAN_2BED_1BATH,
  FLOOR_PLAN_4BED_2BATH,
  FLOOR_PLAN_ADA_1BED,
];

const FLOOR_COUNT_PER_BUILDING = 4;

// --- Staff (Phase 3A: real seeded user accounts, not mock data) -----------

type SimulationStaffMember = {
  id: string;
  roleKey: RoleKey;
  name: string;
  email: string;
};

const SIMULATION_ROLE_LABELS: Record<RoleKey, string> = {
  ra: "RA",
  operations: "Operations",
  supervisor: "Supervisor",
  admin: "Admin",
  vendor_coordinator: "Vendor Coordinator",
};

const SIMULATION_STAFF: SimulationStaffMember[] = [
  { id: "sim-user-ra-founders-hall", roleKey: "ra", name: "RA — Founders Hall (Simulation)", email: "sim-ra-founders-hall@simulation.housingops.dev" },
  { id: "sim-user-ra-ridgeline", roleKey: "ra", name: "RA — Ridgeline Apartments (Simulation)", email: "sim-ra-ridgeline@simulation.housingops.dev" },
  { id: "sim-user-operations", roleKey: "operations", name: "Operations (Simulation)", email: "sim-operations@simulation.housingops.dev" },
  { id: "sim-user-supervisor", roleKey: "supervisor", name: "Supervisor (Simulation)", email: "sim-supervisor@simulation.housingops.dev" },
  { id: "sim-user-vendor-coordinator", roleKey: "vendor_coordinator", name: "Vendor Coordinator (Simulation)", email: "sim-vendor-coordinator@simulation.housingops.dev" },
  { id: "sim-user-admin", roleKey: "admin", name: "Admin (Simulation)", email: "sim-admin@simulation.housingops.dev" },
];

// --- Vendor catalog (static seed data only -- no work orders, no mutation
// workflows; Phase 3A explicitly defers those, see the design doc) --------

const SIMULATION_VENDOR_CATEGORIES: (typeof vendorCategoryValues)[number][] = [
  "Plumbing",
  "Electrical",
  "Maintenance",
  "Cleaning",
  "Pest Control",
];

export type SimulationUniversitySeedCounts = {
  buildingCount: number;
  floorCount: number;
  unitRoomCount: number;
  spaceCount: number;
  floorPlanCount: number;
  floorPlanSpaceTemplateCount: number;
  inspectionConfigItemCount: number;
  vendorCount: number;
  roleCount: number;
  userCount: number;
  adaUnitCount: number;
};

export function seedSimulationUniversity(db: SimulationDb): SimulationUniversitySeedCounts {
  const floorPlanByKey = new Map(FLOOR_PLAN_DEFINITIONS.map((fp) => [fp.key, fp]));

  const floorRows: (typeof floors.$inferInsert)[] = [];
  const unitRoomRows: (typeof unitRooms.$inferInsert)[] = [];
  const spaceRows: (typeof spaces.$inferInsert)[] = [];
  let adaUnitCount = 0;

  function buildFloorsAndUnits(
    buildingId: string,
    buildingLabel: string,
    unitType: "residence_hall_room" | "apartment",
    pattern: string[],
    sharedBathrooms: boolean,
  ) {
    for (let floorNumber = 1; floorNumber <= FLOOR_COUNT_PER_BUILDING; floorNumber += 1) {
      const floorId = `${buildingId}-floor-${floorNumber}`;
      floorRows.push({
        id: floorId,
        buildingId,
        displayName: `Floor ${floorNumber}`,
        level: floorNumber,
        notes: null,
        sourceConfidence: "confirmed",
      });

      const sharedBathGroupId = sharedBathrooms ? `${buildingId}-floor-${floorNumber}-shared-bath` : null;

      if (sharedBathrooms) {
        spaceRows.push({
          id: `${floorId}-space-hall-bathroom`,
          floorId,
          unitRoomId: null,
          kind: "common",
          label: `Hall Bathroom — Floor ${floorNumber}`,
          sourceLabels: null,
          inspectable: true,
          notes: `Shared bathroom serving non-ADA units on Floor ${floorNumber} of ${buildingLabel}.`,
          sourceConfidence: "confirmed",
        });
        spaceRows.push({
          id: `${floorId}-space-lounge`,
          floorId,
          unitRoomId: null,
          kind: "common",
          label: `Lounge — Floor ${floorNumber}`,
          sourceLabels: null,
          inspectable: true,
          notes: null,
          sourceConfidence: "confirmed",
        });
      } else {
        spaceRows.push({
          id: `${floorId}-space-laundry`,
          floorId,
          unitRoomId: null,
          kind: "common",
          label: `Laundry Room — Floor ${floorNumber}`,
          sourceLabels: null,
          inspectable: true,
          notes: null,
          sourceConfidence: "confirmed",
        });
      }

      pattern.forEach((floorPlanKey, unitIndexOnFloor) => {
        const floorPlan = floorPlanByKey.get(floorPlanKey)!;
        const unitNumber = floorNumber * 100 + unitIndexOnFloor + 1;
        const unitId = `${buildingId}-unit-${unitNumber}`;
        const unitIsAda = floorPlan.isAda;
        if (unitIsAda) adaUnitCount += 1;

        const unitSharedBathGroupId = sharedBathrooms && !floorPlan.privateBathroom ? sharedBathGroupId : null;

        unitRoomRows.push({
          id: unitId,
          floorId,
          buildingId,
          displayName: `${buildingLabel} ${unitNumber}`,
          floorPlanCode: floorPlan.key,
          unitType,
          sharedBathGroupId: unitSharedBathGroupId,
          notes: unitIsAda ? "ADA-designated unit: roll-in shower, wider doorway, lowered fixtures." : null,
          sourceConfidence: "confirmed",
        });

        floorPlan.bedrooms.forEach((bedroomLabel, bedroomIndex) => {
          spaceRows.push({
            id: `${unitId}-bedroom-${bedroomIndex}`,
            floorId,
            unitRoomId: unitId,
            kind: "room",
            label: bedroomLabel,
            sourceLabels: null,
            inspectable: true,
            notes: null,
            sourceConfidence: "confirmed",
          });
        });

        if (floorPlan.privateBathroom) {
          const bathroomLabel = floorPlan.isAda ? "Accessible Bathroom" : "Bathroom";
          spaceRows.push({
            id: `${unitId}-bathroom-0`,
            floorId,
            unitRoomId: unitId,
            kind: "room",
            label: floorPlan.extraBathrooms > 0 ? `${bathroomLabel} 1` : bathroomLabel,
            sourceLabels: null,
            inspectable: true,
            notes: null,
            sourceConfidence: "confirmed",
          });
          for (let extra = 1; extra <= floorPlan.extraBathrooms; extra += 1) {
            spaceRows.push({
              id: `${unitId}-bathroom-${extra}`,
              floorId,
              unitRoomId: unitId,
              kind: "room",
              label: `${bathroomLabel} ${extra + 1}`,
              sourceLabels: null,
              inspectable: true,
              notes: null,
              sourceConfidence: "confirmed",
            });
          }
        }

        if (floorPlan.hasKitchen) {
          spaceRows.push({
            id: `${unitId}-kitchen`,
            floorId,
            unitRoomId: unitId,
            kind: "room",
            label: "Kitchen",
            sourceLabels: null,
            inspectable: true,
            notes: null,
            sourceConfidence: "confirmed",
          });
        }
      });
    }
  }

  buildFloorsAndUnits(BUILDING_FOUNDERS_HALL_ID, "Founders Hall", "residence_hall_room", FOUNDERS_HALL_FLOOR_PATTERN, true);
  buildFloorsAndUnits(BUILDING_RIDGELINE_ID, "Ridgeline Apartments", "apartment", RIDGELINE_FLOOR_PATTERN, false);

  const floorPlanRows: (typeof floorPlans.$inferInsert)[] = FLOOR_PLAN_DEFINITIONS.map((fp) => ({
    id: fp.key,
    organizationId: SIMULATION_ORGANIZATION_ID,
    key: fp.key,
    displayName: fp.displayName,
    capacity: fp.capacity,
  }));

  const floorPlanSpaceTemplateRows: (typeof floorPlanSpaceTemplates.$inferInsert)[] = [];
  for (const fp of FLOOR_PLAN_DEFINITIONS) {
    let order = 0;
    for (const bedroomLabel of fp.bedrooms) {
      floorPlanSpaceTemplateRows.push({
        id: `${fp.key}-template-${bedroomLabel.toLowerCase().replace(/\s+/g, "-")}`,
        floorPlanId: fp.key,
        key: bedroomLabel.toLowerCase().replace(/\s+/g, "-"),
        displayLabel: bedroomLabel,
        category: "Bedroom",
        order: order++,
        aliases: null,
      });
    }
    if (fp.privateBathroom) {
      const bathroomKey = fp.isAda ? "accessible-bathroom" : "bathroom";
      const bathroomLabel = fp.isAda ? "Accessible Bathroom" : "Bathroom";
      floorPlanSpaceTemplateRows.push({
        id: `${fp.key}-template-${bathroomKey}`,
        floorPlanId: fp.key,
        key: bathroomKey,
        displayLabel: fp.extraBathrooms > 0 ? `${bathroomLabel} 1` : bathroomLabel,
        category: "Bathroom",
        order: order++,
        aliases: null,
      });
      for (let extra = 1; extra <= fp.extraBathrooms; extra += 1) {
        floorPlanSpaceTemplateRows.push({
          id: `${fp.key}-template-bathroom-${extra}`,
          floorPlanId: fp.key,
          key: `bathroom-${extra + 1}`,
          displayLabel: `${bathroomLabel} ${extra + 1}`,
          category: "Bathroom",
          order: order++,
          aliases: null,
        });
      }
    }
    if (fp.hasKitchen) {
      floorPlanSpaceTemplateRows.push({
        id: `${fp.key}-template-kitchen`,
        floorPlanId: fp.key,
        key: "kitchen",
        displayLabel: "Kitchen",
        category: "Kitchen",
        order: order++,
        aliases: null,
      });
    }
  }

  // Inspection variation (Blueprint Lite's Form/Checklist DNA, Sprint
  // 22/25): category-level items shared by every space in that category,
  // plus space-specific items scoped to "accessible-bathroom" so an ADA
  // unit's checklist genuinely differs from a standard unit's -- not just
  // in name, but in what gets inspected.
  const inspectionConfigItemRows: (typeof inspectionConfigItems.$inferInsert)[] = [
    { id: "sim-inspect-category-bedroom-condition", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "category", scopeKey: "Bedroom", label: "Walls, flooring, and furniture condition", order: 0, notes: null },
    { id: "sim-inspect-category-bedroom-windows", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "category", scopeKey: "Bedroom", label: "Windows and blinds operate correctly", order: 1, notes: null },
    { id: "sim-inspect-category-bathroom-fixtures", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "category", scopeKey: "Bathroom", label: "Toilet, sink, and shower/tub condition", order: 0, notes: null },
    { id: "sim-inspect-category-kitchen-appliances", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "category", scopeKey: "Kitchen", label: "Appliance condition and cleanliness", order: 0, notes: null },
    { id: "sim-inspect-space-accessible-bathroom-grab-bars", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "space", scopeKey: "accessible-bathroom", label: "Grab bar security and roll-in shower clearance", order: 10, notes: "ADA-specific item; does not apply to a standard Bathroom." },
    { id: "sim-inspect-space-accessible-bathroom-fixtures", organizationId: SIMULATION_ORGANIZATION_ID, scopeType: "space", scopeKey: "accessible-bathroom", label: "Lowered fixture height and door width clearance", order: 11, notes: "ADA-specific item; does not apply to a standard Bathroom." },
  ];

  const vendorRows: (typeof vendors.$inferInsert)[] = SIMULATION_VENDOR_CATEGORIES.map((category, index) => ({
    id: `sim-vendor-${category.toLowerCase().replace(/\s+/g, "-")}`,
    organizationId: SIMULATION_ORGANIZATION_ID,
    name: `Simulation ${category} Partners`,
    category,
    status: "Available",
    contactName: `${category} Coordinator`,
    contactPhone: `555-02${String(index).padStart(2, "0")}`,
    nextWindow: null,
  }));

  const roleRows = roleKeys.map((key) => ({
    id: `sim-role-${key}`,
    key,
    label: SIMULATION_ROLE_LABELS[key],
    description: null,
  }));

  const userRows = SIMULATION_STAFF.map((staff) => {
    const { hash, salt } = hashPassword(SIMULATION_DEV_PASSWORD);
    return {
      id: staff.id,
      organizationId: SIMULATION_ORGANIZATION_ID,
      roleId: `sim-role-${staff.roleKey}`,
      name: staff.name,
      email: staff.email,
      passwordHash: hash,
      passwordSalt: salt,
    };
  });

  db.transaction((tx) => {
    // Delete in dependency order (children first) so re-seeding an
    // already-populated simulation database is idempotent rather than
    // failing on a foreign-key constraint. Unconditional deletes are safe
    // and correct here -- db/simulation.db only ever holds this one
    // organization's rows (see the module comment above), matching the
    // same unconditional-delete pattern already used by
    // db/seed/inventory.ts and db/seed/operations.ts.
    tx.delete(users).run();
    tx.delete(vendors).run();
    tx.delete(inspectionConfigItems).run();
    tx.delete(floorPlanSpaceTemplates).run();
    tx.delete(floorPlans).run();
    tx.delete(spaces).run();
    tx.delete(unitRooms).run();
    tx.delete(floors).run();
    tx.delete(buildings).run();
    tx.delete(housingAreas).run();
    tx.delete(locations).run();
    tx.delete(roles).run();

    tx.insert(organizations)
      .values({
        id: SIMULATION_ORGANIZATION_ID,
        name: "Simulation State University",
        code: "SSU-SIM",
        timezone: "America/Chicago",
      })
      .onConflictDoNothing()
      .run();

    tx.insert(locations)
      .values({ id: LOCATION_ID, name: "Founders Ridge Campus", organizationId: SIMULATION_ORGANIZATION_ID })
      .run();
    tx.insert(housingAreas)
      .values([
        { id: HOUSING_AREA_RESIDENCE_HALLS_ID, name: "Residence Halls", locationId: LOCATION_ID },
        { id: HOUSING_AREA_APARTMENTS_ID, name: "Apartments", locationId: LOCATION_ID },
      ])
      .run();

    tx.insert(buildings)
      .values([
        {
          id: BUILDING_FOUNDERS_HALL_ID,
          organizationId: SIMULATION_ORGANIZATION_ID,
          locationId: LOCATION_ID,
          housingAreaId: HOUSING_AREA_RESIDENCE_HALLS_ID,
          displayName: "Founders Hall",
          buildingType: "residence_hall",
          sourceConfidence: "confirmed",
        },
        {
          id: BUILDING_RIDGELINE_ID,
          organizationId: SIMULATION_ORGANIZATION_ID,
          locationId: LOCATION_ID,
          housingAreaId: HOUSING_AREA_APARTMENTS_ID,
          displayName: "Ridgeline Apartments",
          buildingType: "apartment",
          sourceConfidence: "confirmed",
        },
      ])
      .run();

    tx.insert(floors).values(floorRows).run();
    tx.insert(unitRooms).values(unitRoomRows).run();
    tx.insert(spaces).values(spaceRows).run();
    tx.insert(floorPlans).values(floorPlanRows).run();
    tx.insert(floorPlanSpaceTemplates).values(floorPlanSpaceTemplateRows).run();
    tx.insert(inspectionConfigItems).values(inspectionConfigItemRows).run();
    tx.insert(vendors).values(vendorRows).run();
    tx.insert(roles).values(roleRows).run();
    tx.insert(users).values(userRows).run();
  });

  writeSimulationClockBaseline(db, SIMULATION_BASELINE_INSTANT);

  return {
    buildingCount: 2,
    floorCount: floorRows.length,
    unitRoomCount: unitRoomRows.length,
    spaceCount: spaceRows.length,
    floorPlanCount: floorPlanRows.length,
    floorPlanSpaceTemplateCount: floorPlanSpaceTemplateRows.length,
    inspectionConfigItemCount: inspectionConfigItemRows.length,
    vendorCount: vendorRows.length,
    roleCount: roleRows.length,
    userCount: userRows.length,
    adaUnitCount,
  };
}
