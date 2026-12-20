import { createInspectionSession, type InspectionMode, type InspectionSessionContext } from "@/lib/inspection/types";
import type { SpaceAliasMap } from "@/lib/inspection/spaceReference";
import type { EnvUnitInspectionSelection } from "@/lib/environment/types";

// Bridges an environment-derived unit selection (Section 6/9's canonical
// read model) into Sprint 21's inspection-intelligence inputs (Sprint 23,
// Section 10). Sprint 21's engine was already alias-aware --
// lib/inspection/spaceReference.ts's findGenericSynonymMatch already
// accepts a SpaceAliasMap and its own comment anticipates
// "institution-configured aliases" -- so this sprint's job is proving that
// input can be built correctly from Blueprint configuration, NOT changing
// any language-understanding logic (no new hardening cycle here).

export function buildSpacesInOrder(selection: EnvUnitInspectionSelection): string[] {
  return selection.spaces.map((space) => space.displayLabel);
}

// If ABC University configures Bed Space A with alias "Bedroom A", an
// inspector saying "Bedroom A" must still resolve to the space currently
// displayed as "Bed Space A" -- the alias maps TO the current display
// label, never to the space's internal stable key (which the inspector
// never sees or says).
export function buildSpaceAliasMap(selection: EnvUnitInspectionSelection): SpaceAliasMap {
  const aliasMap: SpaceAliasMap = {};
  for (const space of selection.spaces) {
    for (const alias of space.aliases) {
      aliasMap[alias] = space.displayLabel;
    }
  }
  return aliasMap;
}

export function createEnvironmentInspectionSession(
  selection: EnvUnitInspectionSelection,
  propertyName: string,
  mode: InspectionMode,
): InspectionSessionContext {
  return createInspectionSession({
    propertyName,
    buildingName: selection.buildingLabel,
    unitIdentifier: selection.unitLabel,
    floorPlanLabel: selection.floorPlanLabel,
    spacesInOrder: buildSpacesInOrder(selection),
    mode,
  });
}
