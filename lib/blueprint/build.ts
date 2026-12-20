import { validateCalendarDNA, validatePolicyDNA, validateRoleDNA, validateWorkflowDNA } from "./dnaValidation";
import { finding, type Finding } from "./findings";
import { coerceBoolean, coerceInteger, isBlank, isSuspiciouslySimilar, normalizeDisplayText, normalizeKey, splitAliases } from "./normalize";
import type { ParsedRow, ParsedWorkbook } from "./parser";
import {
  BLUEPRINT_SCHEMA_VERSION,
  makeProvenance,
  type Blueprint,
  type BlueprintBuilding,
  type BlueprintBuildingType,
  type BlueprintInspectionItem,
  type BlueprintOrganization,
  type BlueprintProperty,
  type BlueprintRoleConfig,
  type BlueprintSpace,
  type BlueprintTerminologyMapping,
  type BlueprintUnit,
} from "./types";
import { BUILDING_TYPE_VALUES } from "./workbookSchema";

// Blueprint build orchestrator (Sprint 22, Sections 6/7): "Raw workbook ->
// Parsed rows -> Normalized Blueprint" plus the validation/ambiguity engine
// that runs alongside it. This is the ONLY place parsed rows are turned
// into the canonical Blueprint model -- it never writes to any database
// (see compiler.ts for that, which only ever runs after a human has
// reviewed these findings and explicitly approved a dry run).
//
// Every check below is classified ERROR / WARNING / AMBIGUITY / INFO
// (findings.ts). The compiler (compiler.ts) refuses to generate anything
// while any ERROR remains -- WARNING/AMBIGUITY/INFO are surfaced for human
// review but don't block generation.

const KNOWN_ROLE_KEYS = ["ra", "operations", "supervisor", "admin", "vendor_coordinator"];

function requireField(row: ParsedRow, column: string, findings: Finding[]): string | undefined {
  const value = row.values[column];
  if (isBlank(value)) {
    findings.push(finding("ERROR", "MISSING_REQUIRED_FIELD", `${row.sheet} row ${row.rowNumber}: missing required field "${column}".`, row));
    return undefined;
  }
  return normalizeDisplayText(value);
}

function requireKey(row: ParsedRow, column: string, findings: Finding[]): string | undefined {
  const raw = requireField(row, column, findings);
  return raw === undefined ? undefined : normalizeKey(raw);
}

export function buildBlueprint(parsed: ParsedWorkbook): { blueprint: Blueprint; findings: Finding[] } {
  const findings: Finding[] = [];

  for (const issue of parsed.parserIssues) findings.push(finding("WARNING", "PARSER_ISSUE", issue.message));
  for (const name of parsed.unexpectedSheetNames) {
    findings.push(finding("WARNING", "UNEXPECTED_SHEET", `Sheet "${name}" isn't part of the Blueprint template and was ignored.`));
  }
  for (const name of parsed.missingSheetNames) {
    findings.push(finding("ERROR", "MISSING_SHEET", `Required sheet "${name}" is missing from the workbook.`));
  }

  // --- Organization (exactly one row expected) ------------------------
  const orgRows = parsed.sheets["Organization"]?.rows ?? [];
  let organization: BlueprintOrganization = {
    key: "unknown-org",
    name: "(missing organization)",
    timezone: "UTC",
    provenance: makeProvenance(parsed.sourceWorkbook, "Organization", 0),
  };
  if (orgRows.length === 0) {
    findings.push(finding("ERROR", "MISSING_ORGANIZATION", "Organization sheet has no data row -- exactly one is required."));
  } else {
    if (orgRows.length > 1) {
      findings.push(finding("WARNING", "MULTIPLE_ORGANIZATION_ROWS", "Organization sheet has more than one data row -- only the first is used.", orgRows[1]));
    }
    const row = orgRows[0];
    const key = requireKey(row, "org_key", findings);
    const name = requireField(row, "name", findings);
    const timezone = requireField(row, "timezone", findings);
    if (key && name && timezone) {
      organization = {
        key,
        name,
        shortName: isBlank(row.values.short_name) ? undefined : normalizeDisplayText(row.values.short_name),
        timezone,
        brandPrimaryColor: isBlank(row.values.brand_primary_color) ? undefined : normalizeDisplayText(row.values.brand_primary_color),
        brandLogoUrl: isBlank(row.values.brand_logo_url) ? undefined : normalizeDisplayText(row.values.brand_logo_url),
        provenance: makeProvenance(parsed.sourceWorkbook, "Organization", row.rowNumber),
      };
    }
  }

  // --- Properties -------------------------------------------------------
  const properties: BlueprintProperty[] = [];
  const propertyKeys = new Set<string>();
  for (const row of parsed.sheets["Properties"]?.rows ?? []) {
    const key = requireKey(row, "property_key", findings);
    const displayName = requireField(row, "display_name", findings);
    if (key === undefined || displayName === undefined) continue;
    if (propertyKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Properties row ${row.rowNumber}: duplicate property_key "${key}".`, row));
      continue;
    }
    propertyKeys.add(key);
    properties.push({
      key,
      displayName,
      category: isBlank(row.values.category) ? undefined : normalizeDisplayText(row.values.category),
      provenance: makeProvenance(parsed.sourceWorkbook, "Properties", row.rowNumber),
    });
  }
  if (properties.length === 0) findings.push(finding("WARNING", "NO_PROPERTIES", "No properties were defined."));

  // --- Buildings ----------------------------------------------------------
  const buildings: BlueprintBuilding[] = [];
  const buildingKeys = new Set<string>();
  const buildingCountByProperty = new Map<string, number>();
  for (const row of parsed.sheets["Buildings"]?.rows ?? []) {
    const key = requireKey(row, "building_key", findings);
    const displayName = requireField(row, "display_name", findings);
    const propertyKey = requireKey(row, "property_key", findings);
    if (key === undefined || displayName === undefined || propertyKey === undefined) continue;
    if (buildingKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Buildings row ${row.rowNumber}: duplicate building_key "${key}".`, row));
      continue;
    }
    if (!propertyKeys.has(propertyKey)) {
      findings.push(
        finding("ERROR", "ORPHAN_REFERENCE", `Buildings row ${row.rowNumber}: property_key "${propertyKey}" does not match any row in Properties.`, row, "Add a matching row to the Properties sheet, or fix this property_key."),
      );
      continue;
    }
    // Sprint 25: building_type is required and validated explicitly here --
    // replaces a compiler-side heuristic that used to infer it from whether
    // the parent property's free-text category string contained
    // "residence". Missing/invalid values are an ERROR, never a silent
    // guess (Section 5).
    const buildingTypeRaw = requireField(row, "building_type", findings)?.toLowerCase();
    if (buildingTypeRaw !== undefined && !(BUILDING_TYPE_VALUES as readonly string[]).includes(buildingTypeRaw)) {
      findings.push(
        finding(
          "ERROR",
          "INVALID_BUILDING_TYPE",
          `Buildings row ${row.rowNumber}: building_type "${buildingTypeRaw}" must be one of: ${BUILDING_TYPE_VALUES.join(", ")}.`,
          row,
        ),
      );
    }
    if (buildingTypeRaw === undefined || !(BUILDING_TYPE_VALUES as readonly string[]).includes(buildingTypeRaw)) continue;
    const buildingType = buildingTypeRaw as BlueprintBuildingType;

    buildingKeys.add(key);
    buildingCountByProperty.set(propertyKey, (buildingCountByProperty.get(propertyKey) ?? 0) + 1);
    const floorCount = coerceInteger(row.values.floor_count);
    if (!isBlank(row.values.floor_count) && floorCount === undefined) {
      findings.push(finding("WARNING", "INVALID_NUMBER", `Buildings row ${row.rowNumber}: floor_count "${String(row.values.floor_count)}" isn't a whole number -- ignored.`, row));
    }
    buildings.push({ key, displayName, propertyKey, buildingType, floorCount, provenance: makeProvenance(parsed.sourceWorkbook, "Buildings", row.rowNumber) });
  }
  for (const key of propertyKeys) {
    if (!buildingCountByProperty.has(key)) findings.push(finding("WARNING", "ORPHAN_ENTITY", `Property "${key}" has no buildings.`));
  }

  // --- Floor Plans --------------------------------------------------------
  const floorPlans: Blueprint["floorPlans"] = [];
  const floorPlanKeys = new Set<string>();
  for (const row of parsed.sheets["Floor_Plans"]?.rows ?? []) {
    const key = requireKey(row, "floor_plan_key", findings);
    const displayName = requireField(row, "display_name", findings);
    if (key === undefined || displayName === undefined) continue;
    if (floorPlanKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Floor_Plans row ${row.rowNumber}: duplicate floor_plan_key "${key}".`, row));
      continue;
    }
    floorPlanKeys.add(key);
    const capacity = coerceInteger(row.values.capacity);
    if (!isBlank(row.values.capacity) && capacity === undefined) {
      findings.push(finding("WARNING", "INVALID_NUMBER", `Floor_Plans row ${row.rowNumber}: capacity "${String(row.values.capacity)}" isn't a whole number -- ignored.`, row));
    }
    floorPlans.push({ key, displayName, capacity, provenance: makeProvenance(parsed.sourceWorkbook, "Floor_Plans", row.rowNumber) });
  }

  // --- Spaces (scoped to one floor plan each) ------------------------------
  const spaces: BlueprintSpace[] = [];
  const spaceKeysByFloorPlan = new Map<string, Set<string>>();
  const floorPlansWithSpaces = new Set<string>();
  const orderBySpaceScope = new Map<string, Map<number, number>>(); // floorPlanKey -> order -> count
  for (const row of parsed.sheets["Spaces"]?.rows ?? []) {
    const floorPlanKey = requireKey(row, "floor_plan_key", findings);
    const key = requireKey(row, "space_key", findings);
    const displayLabel = requireField(row, "display_label", findings);
    const category = requireField(row, "category", findings);
    const order = coerceInteger(row.values.order);
    if (isBlank(row.values.order)) {
      findings.push(finding("ERROR", "MISSING_REQUIRED_FIELD", `Spaces row ${row.rowNumber}: missing required field "order".`, row));
    } else if (order === undefined) {
      findings.push(finding("ERROR", "INVALID_NUMBER", `Spaces row ${row.rowNumber}: order "${String(row.values.order)}" isn't a whole number.`, row));
    }
    if (floorPlanKey === undefined || key === undefined || displayLabel === undefined || category === undefined || order === undefined) continue;

    if (!floorPlanKeys.has(floorPlanKey)) {
      findings.push(
        finding("ERROR", "ORPHAN_REFERENCE", `Spaces row ${row.rowNumber}: floor_plan_key "${floorPlanKey}" does not match any row in Floor_Plans.`, row, "Add a matching row to the Floor_Plans sheet, or fix this floor_plan_key."),
      );
      continue;
    }

    const existingKeys = spaceKeysByFloorPlan.get(floorPlanKey) ?? new Set<string>();
    if (existingKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Spaces row ${row.rowNumber}: duplicate space_key "${key}" within floor plan "${floorPlanKey}".`, row));
      continue;
    }
    existingKeys.add(key);
    spaceKeysByFloorPlan.set(floorPlanKey, existingKeys);
    floorPlansWithSpaces.add(floorPlanKey);

    const orderCounts = orderBySpaceScope.get(floorPlanKey) ?? new Map<number, number>();
    orderCounts.set(order, (orderCounts.get(order) ?? 0) + 1);
    orderBySpaceScope.set(floorPlanKey, orderCounts);

    spaces.push({
      key,
      floorPlanKey,
      displayLabel,
      category,
      order,
      aliases: splitAliases(row.values.aliases),
      provenance: makeProvenance(parsed.sourceWorkbook, "Spaces", row.rowNumber),
    });
  }
  for (const key of floorPlanKeys) {
    if (!floorPlansWithSpaces.has(key)) findings.push(finding("WARNING", "ORPHAN_ENTITY", `Floor plan "${key}" has no spaces defined.`));
  }
  for (const [scopeKey, orderCounts] of orderBySpaceScope) {
    for (const [order, count] of orderCounts) {
      if (count > 1) findings.push(finding("WARNING", "DUPLICATE_ORDER", `Floor plan "${scopeKey}" has ${count} spaces sharing order ${order}.`));
    }
  }

  // --- Units ----------------------------------------------------------------
  const units: BlueprintUnit[] = [];
  const unitKeys = new Set<string>();
  const displayNumbersByBuilding = new Map<string, Map<string, number>>();
  const unitCountByFloorPlan = new Map<string, number>();
  for (const row of parsed.sheets["Units"]?.rows ?? []) {
    const key = requireKey(row, "unit_key", findings);
    const displayNumber = requireField(row, "display_number", findings);
    const buildingKey = requireKey(row, "building_key", findings);
    const floorPlanKey = requireKey(row, "floor_plan_key", findings);
    if (key === undefined || displayNumber === undefined || buildingKey === undefined || floorPlanKey === undefined) continue;

    if (unitKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Units row ${row.rowNumber}: duplicate unit_key "${key}".`, row));
      continue;
    }
    if (!buildingKeys.has(buildingKey)) {
      findings.push(finding("ERROR", "ORPHAN_REFERENCE", `Units row ${row.rowNumber}: building_key "${buildingKey}" does not match any row in Buildings.`, row, "Add a matching row to the Buildings sheet, or fix this building_key."));
      continue;
    }
    if (!floorPlanKeys.has(floorPlanKey)) {
      findings.push(finding("ERROR", "ORPHAN_REFERENCE", `Units row ${row.rowNumber}: floor_plan_key "${floorPlanKey}" does not match any row in Floor_Plans.`, row, "Add a matching row to the Floor_Plans sheet, or fix this floor_plan_key."));
      continue;
    }

    const displayNumbersInBuilding = displayNumbersByBuilding.get(buildingKey) ?? new Map<string, number>();
    const normalizedDisplayNumber = normalizeKey(displayNumber);
    const priorCount = displayNumbersInBuilding.get(normalizedDisplayNumber) ?? 0;
    if (priorCount > 0) {
      findings.push(finding("ERROR", "DUPLICATE_UNIT_IDENTIFIER", `Units row ${row.rowNumber}: unit number "${displayNumber}" is already used within building "${buildingKey}".`, row));
      continue;
    }
    displayNumbersInBuilding.set(normalizedDisplayNumber, priorCount + 1);
    displayNumbersByBuilding.set(buildingKey, displayNumbersInBuilding);

    unitKeys.add(key);
    unitCountByFloorPlan.set(floorPlanKey, (unitCountByFloorPlan.get(floorPlanKey) ?? 0) + 1);
    const floor = coerceInteger(row.values.floor);
    if (!isBlank(row.values.floor) && floor === undefined) {
      findings.push(finding("WARNING", "INVALID_NUMBER", `Units row ${row.rowNumber}: floor "${String(row.values.floor)}" isn't a whole number -- ignored.`, row));
    }
    units.push({ key, displayNumber, buildingKey, floor, floorPlanKey, provenance: makeProvenance(parsed.sourceWorkbook, "Units", row.rowNumber) });
  }
  for (const key of floorPlanKeys) {
    if (!unitCountByFloorPlan.has(key)) findings.push(finding("WARNING", "ORPHAN_ENTITY", `Floor plan "${key}" is not used by any unit.`));
  }

  // --- Inspection Items -------------------------------------------------------
  const inspectionItems: BlueprintInspectionItem[] = [];
  const categoriesInUse = new Set(spaces.map((space) => normalizeKey(space.category)));
  const spaceKeysGlobal = new Set(spaces.map((space) => space.key));
  const orderByItemScope = new Map<string, Map<number, number>>();
  for (const row of parsed.sheets["Inspection_Items"]?.rows ?? []) {
    const scopeTypeRaw = requireField(row, "scope_type", findings)?.toLowerCase();
    const scopeKey = requireField(row, "scope_key", findings);
    const label = requireField(row, "item_label", findings);
    const order = coerceInteger(row.values.order);
    if (isBlank(row.values.order)) {
      findings.push(finding("ERROR", "MISSING_REQUIRED_FIELD", `Inspection_Items row ${row.rowNumber}: missing required field "order".`, row));
    } else if (order === undefined) {
      findings.push(finding("ERROR", "INVALID_NUMBER", `Inspection_Items row ${row.rowNumber}: order "${String(row.values.order)}" isn't a whole number.`, row));
    }
    if (scopeTypeRaw === undefined || scopeKey === undefined || label === undefined || order === undefined) continue;

    if (scopeTypeRaw !== "category" && scopeTypeRaw !== "space") {
      findings.push(finding("ERROR", "MALFORMED_SCOPE", `Inspection_Items row ${row.rowNumber}: scope_type must be "category" or "space", got "${scopeTypeRaw}".`, row));
      continue;
    }

    if (scopeTypeRaw === "space") {
      const normalizedSpaceKey = normalizeKey(scopeKey);
      if (!spaceKeysGlobal.has(normalizedSpaceKey)) {
        findings.push(
          finding("ERROR", "ORPHAN_REFERENCE", `Inspection_Items row ${row.rowNumber}: scope_key "${scopeKey}" does not match any space_key in Spaces.`, row, "Check the space_key spelling, or use scope_type \"category\" instead."),
        );
        continue;
      }
      inspectionItems.push({ scope: { type: "space", spaceKey: normalizedSpaceKey }, label, order, notes: isBlank(row.values.notes) ? undefined : normalizeDisplayText(row.values.notes), provenance: makeProvenance(parsed.sourceWorkbook, "Inspection_Items", row.rowNumber) });
    } else {
      if (!categoriesInUse.has(normalizeKey(scopeKey))) {
        findings.push(
          finding("WARNING", "UNUSED_CATEGORY_REFERENCE", `Inspection_Items row ${row.rowNumber}: category "${scopeKey}" is not used by any space in Spaces yet.`, row),
        );
      }
      inspectionItems.push({ scope: { type: "category", category: scopeKey }, label, order, notes: isBlank(row.values.notes) ? undefined : normalizeDisplayText(row.values.notes), provenance: makeProvenance(parsed.sourceWorkbook, "Inspection_Items", row.rowNumber) });
    }

    const scopeIdentifier = `${scopeTypeRaw}:${normalizeKey(scopeKey)}`;
    const orderCounts = orderByItemScope.get(scopeIdentifier) ?? new Map<number, number>();
    orderCounts.set(order, (orderCounts.get(order) ?? 0) + 1);
    orderByItemScope.set(scopeIdentifier, orderCounts);
  }
  for (const [scopeIdentifier, orderCounts] of orderByItemScope) {
    for (const [order, count] of orderCounts) {
      if (count > 1) findings.push(finding("WARNING", "DUPLICATE_ORDER", `Inspection items for "${scopeIdentifier}" have ${count} items sharing order ${order}.`));
    }
  }

  // --- Terminology --------------------------------------------------------
  const terminology: BlueprintTerminologyMapping[] = [];
  for (const row of parsed.sheets["Terminology"]?.rows ?? []) {
    const standardTerm = requireField(row, "standard_term", findings);
    const displayLabel = requireField(row, "display_label", findings);
    if (standardTerm === undefined || displayLabel === undefined) {
      findings.push(finding("ERROR", "MALFORMED_TERMINOLOGY", `Terminology row ${row.rowNumber}: both standard_term and display_label are required.`, row));
      continue;
    }
    terminology.push({ standardTerm: normalizeKey(standardTerm), displayLabel, provenance: makeProvenance(parsed.sourceWorkbook, "Terminology", row.rowNumber) });
  }

  // --- Roles ------------------------------------------------------------
  const roles: BlueprintRoleConfig[] = [];
  const seenRoleKeys = new Set<string>();
  for (const row of parsed.sheets["Roles"]?.rows ?? []) {
    const roleKey = requireKey(row, "role_key", findings);
    const enabledRaw = row.values.enabled;
    const enabled = coerceBoolean(enabledRaw);
    if (isBlank(enabledRaw)) {
      findings.push(finding("ERROR", "MISSING_REQUIRED_FIELD", `Roles row ${row.rowNumber}: missing required field "enabled".`, row));
    } else if (enabled === undefined) {
      findings.push(finding("ERROR", "INVALID_BOOLEAN", `Roles row ${row.rowNumber}: enabled "${String(enabledRaw)}" must be TRUE or FALSE.`, row));
    }
    if (roleKey === undefined || enabled === undefined) continue;

    if (!KNOWN_ROLE_KEYS.includes(roleKey)) {
      findings.push(finding("ERROR", "UNKNOWN_ROLE", `Roles row ${row.rowNumber}: "${roleKey}" is not a recognized HousingOps role (expected one of: ${KNOWN_ROLE_KEYS.join(", ")}).`, row));
      continue;
    }
    if (seenRoleKeys.has(roleKey)) {
      findings.push(finding("WARNING", "DUPLICATE_KEY", `Roles row ${row.rowNumber}: duplicate role_key "${roleKey}" -- only the first is used.`, row));
      continue;
    }
    seenRoleKeys.add(roleKey);
    roles.push({
      roleKey,
      displayLabel: isBlank(row.values.display_label) ? undefined : normalizeDisplayText(row.values.display_label),
      enabled,
      notes: isBlank(row.values.notes) ? undefined : normalizeDisplayText(row.values.notes),
      provenance: makeProvenance(parsed.sourceWorkbook, "Roles", row.rowNumber),
    });
  }

  // --- Ambiguity: near-identical labels without a declared alias link ------
  const aliasPairs = new Set<string>();
  for (const space of spaces) {
    for (const alias of space.aliases) aliasPairs.add(`${normalizeKey(alias)}|${normalizeKey(space.displayLabel)}`);
  }
  for (let i = 0; i < spaces.length; i += 1) {
    for (let j = i + 1; j < spaces.length; j += 1) {
      const a = spaces[i];
      const b = spaces[j];
      if (a.floorPlanKey !== b.floorPlanKey) continue;
      const linked = aliasPairs.has(`${normalizeKey(a.displayLabel)}|${normalizeKey(b.displayLabel)}`) || aliasPairs.has(`${normalizeKey(b.displayLabel)}|${normalizeKey(a.displayLabel)}`);
      if (!linked && isSuspiciouslySimilar(a.displayLabel, b.displayLabel)) {
        findings.push(
          finding(
            "AMBIGUITY",
            "SIMILAR_LABELS",
            `Spaces "${a.displayLabel}" and "${b.displayLabel}" in floor plan "${a.floorPlanKey}" look very similar but are not declared as aliases of each other -- confirm these are genuinely different spaces.`,
          ),
        );
      }
    }
  }

  // --- Workflow / Policy / Calendar DNA (Sprint 25 foundation) -------------
  // No workbook sheet populates these yet (Section 11: modest workbook
  // changes only -- Building Type and Roles, not "huge policy/workflow
  // spreadsheets solely because Excel already exists"). Always empty this
  // sprint; validating them here anyway (via dnaValidation.ts) proves the
  // pipeline is genuinely wired end to end, not just a floating unused
  // function, ready for Sprint 26/27's real intake to populate.
  const workflows: Blueprint["workflows"] = [];
  const policies: Blueprint["policies"] = [];
  const calendarMilestones: Blueprint["calendarMilestones"] = [];
  const anchorDates: Blueprint["anchorDates"] = [];

  findings.push(...validateRoleDNA(roles));
  findings.push(...validateWorkflowDNA(workflows));
  findings.push(...validatePolicyDNA(policies, workflows));
  findings.push(...validateCalendarDNA(calendarMilestones, anchorDates));

  const blueprint: Blueprint = {
    schemaVersion: BLUEPRINT_SCHEMA_VERSION,
    sourceWorkbook: parsed.sourceWorkbook,
    organization,
    properties,
    buildings,
    floorPlans,
    spaces,
    units,
    inspectionItems,
    terminology,
    roles,
    workflows,
    policies,
    calendarMilestones,
    anchorDates,
  };

  return { blueprint, findings };
}
