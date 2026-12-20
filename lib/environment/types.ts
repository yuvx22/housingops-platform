import type {
  BuildingReadinessBoardEntry,
  EnrichedFloorReadiness,
  PortfolioReadinessTotals,
} from "@/lib/queries/units";
import type {
  UnitBuilding,
  UnitDetail,
  UnitLocation,
  UnitOperationalDetail,
} from "@/data/units";

// Housing Environment abstraction (Sprint 23). The application asks "what
// housing environment am I operating in?" exactly once per request
// (lib/environment/resolve.ts), then reads everything through the returned
// repository -- pages never import data/units.ts or a demo-specific module
// directly, and never scatter `if (demo) {...} else {...}` blocks of their
// own. This is NOT multi-tenancy: there is no organization-aware auth, no
// per-tenant data model, and no expectation of more than a small, fixed set
// of environments today. It is the seam that future multi-university
// support will eventually grow from (see docs/architecture/ENVIRONMENT_ABSTRACTION.md).

export const ENVIRONMENT_TYPES = ["legacy", "blueprint-demo", "simulation"] as const;
export type EnvironmentType = (typeof ENVIRONMENT_TYPES)[number];

// Stable, url/cookie-safe identifier for one environment. "bayview" is a
// fixed, permanent id; a blueprint-demo environment's id is derived from
// its compiled Blueprint organization key (see demo/registry.ts) so the
// identity is never hardcoded to "ABC University" specifically.
export type EnvironmentId = string;

export type EnvironmentCapabilities = {
  inventory: boolean;
  inspections: boolean;
  readiness: boolean;
  issues: boolean;
  tasks: boolean;
  vendors: boolean;
  checkout: boolean;
  // Whether the AI Assistant may answer questions in domains beyond
  // inventory for this environment (see lib/assistant/knowledge/planner.ts).
  assistantFullDomain: boolean;
};

export type EnvironmentDescriptor = {
  id: EnvironmentId;
  type: EnvironmentType;
  displayName: string;
  // The Blueprint organization key this environment was compiled from, or
  // "bayview" for the legacy environment. Never assume this is "abc-university"
  // -- a differently-named Blueprint produces a differently-named environment.
  organizationKey: string;
  // Demo environments are logically read/write for inspection data (so a
  // founder can actually complete a test inspection) but never expose a
  // "regenerate inventory" capability from the operational app itself --
  // that stays exclusively in Blueprint Lite's own admin flow (Sprint 22).
  readOnly: boolean;
  capabilities: EnvironmentCapabilities;
};

// --- Canonical operational read model (Section 6) --------------------------
// Every environment must be able to answer these regardless of source. A
// stable internal key is always carried separately from its current
// display label, so a Blueprint terminology rename changes what the UI
// shows without the application ever needing to know a rename happened.

export type EnvSpace = {
  key: string;
  displayLabel: string;
  category: string;
  order: number;
  aliases: string[];
};

export type EnvFloorPlan = {
  key: string;
  displayLabel: string;
  capacity?: number;
  spaces: EnvSpace[];
};

export type EnvInspectionConfigItem = {
  scopeType: "category" | "space";
  scopeKey: string;
  label: string;
  order: number;
  notes?: string;
};

export type EnvOrganizationSummary = {
  displayName: string;
  propertyCount: number;
  buildingCount: number;
  // Physical floors across all buildings -- distinct from floorPlanCount
  // (the number of reusable floor plan TEMPLATES like "Studio"/"2x2-suite").
  floorCount: number;
  floorPlanCount: number;
  unitCount: number;
  spaceCount: number;
};

// The full per-unit selection payload New Inspection needs to run entirely
// off environment-derived data (Section 9/10) -- computed once, server
// side, and handed to the client form as plain serializable props.
export type EnvUnitInspectionSelection = {
  unitId: string;
  unitLabel: string;
  buildingId: string;
  buildingLabel: string;
  floorPlanLabel: string;
  spaces: {
    key: string;
    displayLabel: string;
    // The space's label exactly as compiled into demo.db's physical
    // `spaces` table (before any terminology substitution) -- lets
    // lib/actions/inspections.ts match a submitted item back to its real
    // space row without needing to reconstruct the compiler's internal id
    // scheme (see that file's demo save path for why).
    rawLabel: string;
    aliases: string[];
    checklist: { id: string; label: string; guidance: string }[];
  }[];
};

export type EnvLocationOption = { id: string; label: string };
export type EnvBuildingOption = { id: string; label: string; locationId: string };
export type EnvUnitOption = { id: string; label: string; buildingId: string };

export type EnvInspectionSelectionTree = {
  locations: EnvLocationOption[];
  buildings: EnvBuildingOption[];
  units: EnvUnitOption[];
  selectionsByUnitId: Record<string, EnvUnitInspectionSelection>;
};

// The operational repository interface every environment implements. Kept
// intentionally close to the shapes lib/queries/units.ts already returns
// (UnitBuilding/UnitDetail/UnitOperationalDetail from data/units.ts) so the
// EXISTING Units/Readiness UI components can render either source without
// modification -- only the data feeding them differs (Section 7's proof).
export type OperationalRepository = {
  descriptor: EnvironmentDescriptor;

  getOrganizationSummary(): EnvOrganizationSummary;

  listLocations(): UnitLocation[];
  listEnrichedBuildings(): UnitBuilding[];
  getEnrichedBuildingById(buildingId: string): UnitBuilding | undefined;
  listEnrichedUnits(building: UnitBuilding): UnitDetail[];
  listEnrichedFloors(building: UnitBuilding, units: UnitDetail[]): EnrichedFloorReadiness[];
  getUnitOperationalDetail(building: UnitBuilding, unitId: string): UnitOperationalDetail | null;

  getReadinessBoard(): BuildingReadinessBoardEntry[];
  getPortfolioReadinessTotals(board: BuildingReadinessBoardEntry[]): PortfolioReadinessTotals;

  // New Inspection's full cascading selection tree (Section 9/10), built
  // once server-side from this environment's Blueprint/structural source.
  getInspectionSelectionTree(): EnvInspectionSelectionTree;

  // Bayview's live building/unit rename overlay (lib/queries/inventory-names.ts)
  // is a Bayview-specific concept -- a post-seed admin edit layered on top
  // of otherwise-static structural data. A Blueprint demo environment has no
  // equivalent (its repository already reads live names directly from
  // demo.db on every call), so this method exists precisely so callers never
  // need to import lib/queries/inventory-names.ts themselves or decide which
  // source to query -- the environment owns that decision (Sprint 23
  // isolation closeout, Section 1).
  getDisplayNameOverlays(): { buildingNames: Record<string, string>; unitNames: Record<string, string> };
};
