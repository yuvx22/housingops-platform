import { eq } from "drizzle-orm";

import * as schema from "@/db/schema";
import { type Finding, hasBlockingErrors } from "@/lib/blueprint/findings";
import { buildGenerationPlan, type GenerationPlan } from "@/lib/blueprint/generationPlan";
import type { DemoDb } from "@/lib/blueprint/demoDb";
import type { Blueprint, BlueprintProvenance } from "@/lib/blueprint/types";

function slug(text: string): string {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
}

export type CompileResult = {
  organizationId: string;
  plan: GenerationPlan;
};

// Compiles a validated Blueprint into an isolated demo database (Section
// 11). This is the ONLY stage in the pipeline that writes to a database --
// parsing, validation, normalization, preview, and dry-run are all pure/
// read-only. Refuses outright if any ERROR-level finding remains
// unresolved (Section 6: "must not silently guess"), and is deterministic:
// every id is derived from the Blueprint's own stable keys, so re-compiling
// the SAME Blueprint into a freshly-reset demo db always reproduces an
// identical structural result (Section 10), and re-compiling into a demo
// db that already holds a PRIOR compile of the same organization cleanly
// replaces it (stale entities removed, not just upserted) -- unless
// operational test data (inspections, issues, etc.) now references those
// rows, in which case the foreign-key constraint blocks the delete and
// throws rather than silently orphaning records; reset the demo db first
// in that case.
export function compileBlueprint(blueprint: Blueprint, findings: Finding[], db: DemoDb): CompileResult {
  if (hasBlockingErrors(findings)) {
    throw new Error("Refusing to compile Blueprint: unresolved ERROR-level findings remain. Resolve them first.");
  }

  const plan = buildGenerationPlan(blueprint);
  const orgSlug = slug(blueprint.organization.key);
  const orgId = `org-${orgSlug}`;

  const provenanceRows: (typeof schema.blueprintProvenance.$inferInsert)[] = [];
  const recordProvenance = (
    entityType: (typeof schema.blueprintProvenanceEntityTypeValues)[number],
    entityId: string,
    p: BlueprintProvenance,
  ) => {
    provenanceRows.push({
      id: `prov-${entityType}-${entityId}`,
      entityType,
      entityId,
      sourceWorkbook: p.sourceWorkbook,
      sourceSheet: p.sourceSheet ?? null,
      sourceRow: p.sourceRow ?? null,
      origin: p.origin,
    });
  };

  db.transaction((tx) => {
    // Remove any prior compiled structural rows for this organization,
    // deepest dependency first, so a re-compile fully replaces stale
    // entities rather than merely upserting the ones still present.
    const buildingIds = tx
      .select({ id: schema.buildings.id })
      .from(schema.buildings)
      .where(eq(schema.buildings.organizationId, orgId))
      .all()
      .map((r) => r.id);
    for (const buildingId of buildingIds) {
      const floorIds = tx
        .select({ id: schema.floors.id })
        .from(schema.floors)
        .where(eq(schema.floors.buildingId, buildingId))
        .all()
        .map((r) => r.id);
      for (const floorId of floorIds) {
        tx.delete(schema.spaces).where(eq(schema.spaces.floorId, floorId)).run();
      }
      tx.delete(schema.unitRooms).where(eq(schema.unitRooms.buildingId, buildingId)).run();
      tx.delete(schema.floors).where(eq(schema.floors.buildingId, buildingId)).run();
    }
    tx.delete(schema.buildings).where(eq(schema.buildings.organizationId, orgId)).run();

    const floorPlanIds = tx
      .select({ id: schema.floorPlans.id })
      .from(schema.floorPlans)
      .where(eq(schema.floorPlans.organizationId, orgId))
      .all()
      .map((r) => r.id);
    for (const floorPlanId of floorPlanIds) {
      tx.delete(schema.floorPlanSpaceTemplates).where(eq(schema.floorPlanSpaceTemplates.floorPlanId, floorPlanId)).run();
    }
    tx.delete(schema.floorPlans).where(eq(schema.floorPlans.organizationId, orgId)).run();

    tx.delete(schema.inspectionConfigItems).where(eq(schema.inspectionConfigItems.organizationId, orgId)).run();
    tx.delete(schema.terminologyMappings).where(eq(schema.terminologyMappings.organizationId, orgId)).run();
    tx.delete(schema.roleConfigurations).where(eq(schema.roleConfigurations.organizationId, orgId)).run();

    // locations/housingAreas predate Blueprint and aren't organizationId-
    // scoped (pre-existing schema), so scope the cleanup by this
    // organization's own id-prefix convention instead.
    const housingAreaIds = tx
      .select({ id: schema.housingAreas.id })
      .from(schema.housingAreas)
      .all()
      .filter((r) => r.id.startsWith(`ha-${orgSlug}-`))
      .map((r) => r.id);
    for (const id of housingAreaIds) tx.delete(schema.housingAreas).where(eq(schema.housingAreas.id, id)).run();
    const locationIds = tx
      .select({ id: schema.locations.id })
      .from(schema.locations)
      .all()
      .filter((r) => r.id.startsWith(`loc-${orgSlug}-`))
      .map((r) => r.id);
    for (const id of locationIds) tx.delete(schema.locations).where(eq(schema.locations.id, id)).run();

    // --- Organization ---
    // Sprint 25: timezone/brandPrimaryColor/brandLogoUrl were already parsed
    // and validated (lib/blueprint/build.ts) since Sprint 22 but had no
    // schema column to land in -- silently dropped on every compile. Now
    // persisted for real (Identity DNA, Section 4).
    tx.insert(schema.organizations)
      .values({
        id: orgId,
        name: blueprint.organization.name,
        code: orgSlug,
        timezone: blueprint.organization.timezone,
        brandPrimaryColor: blueprint.organization.brandPrimaryColor ?? null,
        brandLogoUrl: blueprint.organization.brandLogoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: schema.organizations.id,
        set: {
          name: blueprint.organization.name,
          timezone: blueprint.organization.timezone,
          brandPrimaryColor: blueprint.organization.brandPrimaryColor ?? null,
          brandLogoUrl: blueprint.organization.brandLogoUrl ?? null,
        },
      })
      .run();
    recordProvenance("organization", orgId, blueprint.organization.provenance);

    // --- Properties -> locations + housingAreas ---
    // Blueprint has no first-class "location"/"housingArea" concept
    // (Section 2 only asks for Organization/Property/Building/...); those
    // two tables are a pre-existing schema requirement left over from the
    // Bayview-specific inventory model (buildings.locationId/
    // housingAreaId are NOT NULL). Mapping each Blueprint property to one
    // synthesized location + one housingArea of the same name is a
    // documented simplification, not a new first-class Blueprint concept.
    const locationIdByPropertyKey = new Map<string, string>();
    const housingAreaIdByPropertyKey = new Map<string, string>();
    for (const property of blueprint.properties) {
      const propertySlug = slug(property.key);
      const locationId = `loc-${orgSlug}-${propertySlug}`;
      const housingAreaId = `ha-${orgSlug}-${propertySlug}`;
      tx.insert(schema.locations)
        .values({ id: locationId, organizationId: orgId, name: property.displayName })
        .onConflictDoUpdate({ target: schema.locations.id, set: { name: property.displayName } })
        .run();
      tx.insert(schema.housingAreas)
        .values({ id: housingAreaId, locationId, name: property.displayName })
        .onConflictDoUpdate({ target: schema.housingAreas.id, set: { name: property.displayName } })
        .run();
      locationIdByPropertyKey.set(property.key, locationId);
      housingAreaIdByPropertyKey.set(property.key, housingAreaId);
      recordProvenance("property", locationId, property.provenance);
    }

    // --- Floor plans + space templates ---
    const floorPlanIdByKey = new Map<string, string>();
    for (const floorPlan of blueprint.floorPlans) {
      const floorPlanId = `fp-${orgSlug}-${slug(floorPlan.key)}`;
      floorPlanIdByKey.set(floorPlan.key, floorPlanId);
      tx.insert(schema.floorPlans)
        .values({
          id: floorPlanId,
          organizationId: orgId,
          key: floorPlan.key,
          displayName: floorPlan.displayName,
          capacity: floorPlan.capacity ?? null,
        })
        .onConflictDoUpdate({
          target: schema.floorPlans.id,
          set: { displayName: floorPlan.displayName, capacity: floorPlan.capacity ?? null },
        })
        .run();
      recordProvenance("floor_plan", floorPlanId, floorPlan.provenance);
    }
    for (const space of blueprint.spaces) {
      const floorPlanId = floorPlanIdByKey.get(space.floorPlanKey);
      if (!floorPlanId) continue; // orphan reference already reported as a validation ERROR upstream
      const templateId = `fpst-${slug(space.floorPlanKey)}-${slug(space.key)}`;
      tx.insert(schema.floorPlanSpaceTemplates)
        .values({
          id: templateId,
          floorPlanId,
          key: space.key,
          displayLabel: space.displayLabel,
          category: space.category,
          order: space.order,
          aliases: JSON.stringify(space.aliases),
        })
        .onConflictDoUpdate({
          target: schema.floorPlanSpaceTemplates.id,
          set: {
            displayLabel: space.displayLabel,
            category: space.category,
            order: space.order,
            aliases: JSON.stringify(space.aliases),
          },
        })
        .run();
      recordProvenance("floor_plan_space_template", templateId, space.provenance);
    }

    // --- Buildings ---
    const buildingIdByKey = new Map<string, string>();
    const buildingTypeByKey = new Map<string, (typeof schema.buildingTypeValues)[number]>();
    for (const building of blueprint.buildings) {
      const property = blueprint.properties.find((p) => p.key === building.propertyKey);
      const locationId = property ? locationIdByPropertyKey.get(property.key) : undefined;
      const housingAreaId = property ? housingAreaIdByPropertyKey.get(property.key) : undefined;
      if (!locationId || !housingAreaId) continue; // orphan reference already reported upstream
      const buildingId = `bldg-${orgSlug}-${slug(building.key)}`;
      // Sprint 25: building.buildingType is explicit, workbook-supplied,
      // per-building configuration, validated in lib/blueprint/build.ts
      // (INVALID_BUILDING_TYPE) -- no longer inferred by guessing whether
      // the parent property's free-text category string contains
      // "residence" (a fragile heuristic that silently misclassified
      // anything else and couldn't represent a mixed-type property).
      const buildingType: (typeof schema.buildingTypeValues)[number] = building.buildingType;
      buildingIdByKey.set(building.key, buildingId);
      buildingTypeByKey.set(building.key, buildingType);
      tx.insert(schema.buildings)
        .values({
          id: buildingId,
          organizationId: orgId,
          locationId,
          housingAreaId,
          displayName: building.displayName,
          buildingType,
          status: "active",
          sourceConfidence: "confirmed",
        })
        .onConflictDoUpdate({
          target: schema.buildings.id,
          set: { displayName: building.displayName, buildingType, locationId, housingAreaId },
        })
        .run();
      recordProvenance("building", buildingId, building.provenance);
    }

    // --- Floors, synthesized from unit.floor numbers -- Blueprint has no
    // first-class floor entity of its own, only an optional floor number
    // per unit (Section 2's Units definition), defaulting to 1. ---
    const floorIdByBuildingAndLevel = new Map<string, string>();
    for (const unit of blueprint.units) {
      const buildingId = buildingIdByKey.get(unit.buildingKey);
      if (!buildingId) continue;
      const level = unit.floor ?? 1;
      const mapKey = `${unit.buildingKey}::${level}`;
      if (floorIdByBuildingAndLevel.has(mapKey)) continue;
      const floorId = `floor-${orgSlug}-${slug(unit.buildingKey)}-${level}`;
      floorIdByBuildingAndLevel.set(mapKey, floorId);
      tx.insert(schema.floors)
        .values({ id: floorId, buildingId, displayName: `Floor ${level}`, level, sourceConfidence: "confirmed" })
        .onConflictDoUpdate({ target: schema.floors.id, set: { displayName: `Floor ${level}`, level } })
        .run();
    }

    // --- Units (unitRooms) + their physical spaces ---
    for (const unit of blueprint.units) {
      const buildingId = buildingIdByKey.get(unit.buildingKey);
      if (!buildingId) continue; // orphan reference already reported upstream
      const level = unit.floor ?? 1;
      const floorId = floorIdByBuildingAndLevel.get(`${unit.buildingKey}::${level}`);
      if (!floorId) continue;
      const unitRoomId = `unit-${orgSlug}-${slug(unit.key)}`;
      const buildingType = buildingTypeByKey.get(unit.buildingKey) ?? "apartment";
      const unitType: (typeof schema.unitTypeValues)[number] =
        buildingType === "residence_hall" ? "residence_hall_room" : "apartment";
      tx.insert(schema.unitRooms)
        .values({
          id: unitRoomId,
          floorId,
          buildingId,
          displayName: unit.displayNumber,
          floorPlanCode: unit.floorPlanKey,
          unitType,
          status: "active",
          sourceConfidence: "confirmed",
        })
        .onConflictDoUpdate({
          target: schema.unitRooms.id,
          set: { displayName: unit.displayNumber, floorPlanCode: unit.floorPlanKey, unitType, floorId },
        })
        .run();
      recordProvenance("unit_room", unitRoomId, unit.provenance);

      const templatesForFloorPlan = blueprint.spaces.filter((s) => s.floorPlanKey === unit.floorPlanKey);
      for (const template of templatesForFloorPlan) {
        const spaceId = `space-${orgSlug}-${slug(unit.key)}-${slug(template.key)}`;
        tx.insert(schema.spaces)
          .values({
            id: spaceId,
            floorId,
            unitRoomId,
            kind: "room",
            label: template.displayLabel,
            inspectable: true,
            sourceConfidence: "confirmed",
          })
          .onConflictDoUpdate({ target: schema.spaces.id, set: { label: template.displayLabel, floorId, unitRoomId } })
          .run();
      }
    }

    // --- Inspection configuration ---
    for (const item of blueprint.inspectionItems) {
      const scopeKey = item.scope.type === "category" ? item.scope.category : item.scope.spaceKey;
      const itemId = `insp-cfg-${orgSlug}-${slug(item.scope.type)}-${slug(scopeKey)}-${slug(item.label)}`;
      tx.insert(schema.inspectionConfigItems)
        .values({
          id: itemId,
          organizationId: orgId,
          scopeType: item.scope.type,
          scopeKey,
          label: item.label,
          order: item.order,
          notes: item.notes ?? null,
        })
        .onConflictDoUpdate({
          target: schema.inspectionConfigItems.id,
          set: { scopeType: item.scope.type, scopeKey, label: item.label, order: item.order, notes: item.notes ?? null },
        })
        .run();
      recordProvenance("inspection_config_item", itemId, item.provenance);
    }

    // --- Terminology ---
    for (const mapping of blueprint.terminology) {
      const mappingId = `term-${orgSlug}-${slug(mapping.standardTerm)}`;
      tx.insert(schema.terminologyMappings)
        .values({ id: mappingId, organizationId: orgId, standardTerm: mapping.standardTerm, displayLabel: mapping.displayLabel })
        .onConflictDoUpdate({ target: schema.terminologyMappings.id, set: { displayLabel: mapping.displayLabel } })
        .run();
      recordProvenance("terminology_mapping", mappingId, mapping.provenance);
    }

    // --- Roles (Sprint 25 Role DNA) ---
    // Previously parsed, validated, and discarded after a dry-run count
    // (Section 5/6 of the Sprint 25 work order: "No validated configuration
    // may continue being silently discarded"). Descriptive only -- see the
    // comment on roleConfigurations in db/schema.ts; lib/auth/permissions.ts
    // is untouched.
    for (const role of blueprint.roles) {
      const roleConfigId = `role-${orgSlug}-${slug(role.roleKey)}`;
      // build.ts's KNOWN_ROLE_KEYS check (and dnaValidation's
      // validateRoleDNA, run over this same array) already reject any
      // roleKey outside schema.roleKeys before a Blueprint reaches this
      // point -- BlueprintRoleConfig.roleKey stays a plain string upstream
      // only because the workbook parser has no enum type of its own.
      const roleKey = role.roleKey as (typeof schema.roleKeys)[number];
      tx.insert(schema.roleConfigurations)
        .values({
          id: roleConfigId,
          organizationId: orgId,
          roleKey,
          displayLabel: role.displayLabel ?? null,
          enabled: role.enabled,
          notes: role.notes ?? null,
        })
        .onConflictDoUpdate({
          target: schema.roleConfigurations.id,
          set: { displayLabel: role.displayLabel ?? null, enabled: role.enabled, notes: role.notes ?? null },
        })
        .run();
      recordProvenance("role_config", roleConfigId, role.provenance);
    }

    for (const row of provenanceRows) {
      tx.insert(schema.blueprintProvenance)
        .values(row)
        .onConflictDoUpdate({
          target: schema.blueprintProvenance.id,
          set: { sourceWorkbook: row.sourceWorkbook, sourceSheet: row.sourceSheet, sourceRow: row.sourceRow, origin: row.origin },
        })
        .run();
    }
  });

  return { organizationId: orgId, plan };
}
