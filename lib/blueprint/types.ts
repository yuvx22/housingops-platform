// Canonical Blueprint data model (Sprint 22, "Blueprint Lite").
//
// This is the single, source-agnostic description of an institution's
// housing structure that HousingOps compiles into a real (demo) operating
// environment. Per docs/VISION.md Section 14 ("Housing Blueprint /
// Implementation Engine"), the long-term direction is many possible SOURCES
// (Excel today, later CSV / a web questionnaire / an API / an
// implementation-specialist UI / document-assisted AI extraction) all
// producing this SAME canonical shape — nothing downstream of this file
// (validation, normalization, the compiler) should ever need to know that a
// Blueprint came from a spreadsheet.
//
// Versioned so a future source or compiler revision can detect and migrate
// an older Blueprint rather than silently misinterpreting it.

export const BLUEPRINT_SCHEMA_VERSION = 1 as const;

// --- Provenance --------------------------------------------------------
// Every Blueprint entity carries where it came from (Section 12). "imported"
// means it was read from a real source row; "generated" means HousingOps
// itself synthesized it (e.g. a default inspection item HousingOps infers
// for a category with none declared) — reserved for future compiler
// features, not used by the Sprint 22 ingestion pipeline itself, which only
// ever imports.
export type BlueprintOrigin = "imported" | "generated";

export type BlueprintProvenance = {
  sourceWorkbook: string;
  sourceSheet?: string;
  // 1-based row number as a human would see it in the spreadsheet
  // (header row is row 1), so validation/ambiguity messages can say
  // "Units row 14" and a founder can find it immediately.
  sourceRow?: number;
  origin: BlueprintOrigin;
};

function provenance(sourceWorkbook: string, sourceSheet: string, sourceRow: number): BlueprintProvenance {
  return { sourceWorkbook, sourceSheet, sourceRow, origin: "imported" };
}

// --- Entities ------------------------------------------------------------

export type BlueprintOrganization = {
  key: string;
  name: string;
  shortName?: string;
  timezone: string;
  brandPrimaryColor?: string;
  brandLogoUrl?: string;
  provenance: BlueprintProvenance;
};

export type BlueprintProperty = {
  key: string;
  displayName: string;
  category?: string;
  provenance: BlueprintProvenance;
};

// Sprint 25: explicit, validated per-building configuration -- replaces a
// compiler-side heuristic that used to guess this from whether the parent
// property's free-text category string happened to contain "residence".
// Mirrors db/schema.ts's own buildingTypeValues exactly.
export type BlueprintBuildingType = "apartment" | "residence_hall" | "crestline";

export type BlueprintBuilding = {
  key: string;
  displayName: string;
  propertyKey: string;
  buildingType: BlueprintBuildingType;
  floorCount?: number;
  provenance: BlueprintProvenance;
};

export type BlueprintFloorPlan = {
  key: string;
  displayName: string;
  capacity?: number;
  provenance: BlueprintProvenance;
};

// A space is scoped to exactly one floor plan (a "Bedroom A" in the 2BR
// floor plan is a conceptually distinct catalog entry from any "Bedroom A"
// in a 4BR floor plan, even though they share a display label) — this is
// what lets two floor plans have genuinely different space sets without
// forcing every floor plan to declare every possible space (Section 2: "do
// NOT assume every floor plan contains every space/item").
export type BlueprintSpace = {
  // Stable identity, independent of the current display label — renaming
  // "Bedroom A" to "Bed Space A" later must not change this key or it would
  // sever history (inspection items, findings, aliases) tied to it.
  key: string;
  floorPlanKey: string;
  displayLabel: string;
  category: string;
  order: number;
  aliases: string[];
  provenance: BlueprintProvenance;
};

export type BlueprintUnit = {
  key: string;
  displayNumber: string;
  buildingKey: string;
  floor?: number;
  floorPlanKey: string;
  provenance: BlueprintProvenance;
};

// Inspection items are scoped to either a specific space (an exception --
// "this particular Bedroom C has a fireplace to check") or a whole space
// CATEGORY ("every Bedroom-category space gets Blinds/Walls/Flooring/Desk/
// Chair"), which is what lets one Inspection_Items row cover every bedroom
// across every floor plan without repeating itself, while still supporting
// the founder's exception-only inspection direction later (Section 2).
export type BlueprintInspectionItemScope =
  | { type: "category"; category: string }
  | { type: "space"; spaceKey: string };

export type BlueprintInspectionItem = {
  scope: BlueprintInspectionItemScope;
  label: string;
  order: number;
  notes?: string;
  provenance: BlueprintProvenance;
};

// A terminology mapping renames how a standard HousingOps concept is
// DISPLAYED, without ever touching the underlying stable key/identifier
// (Section 2: "Do not globally mutate internal identifiers when labels
// change"). `standardTerm` is one of HousingOps' own vocabulary words
// (matched case-insensitively against lib/inspection/vocabulary.ts's
// GENERIC_HOUSING_VOCABULARY where applicable) -- not a free-form key.
export type BlueprintTerminologyMapping = {
  standardTerm: string;
  displayLabel: string;
  provenance: BlueprintProvenance;
};

// Role DNA (Sprint 25). Evolves the previously-decorative BlueprintRoleConfig
// (Sprint 22) -- parsed, validated, and then never read anywhere except a
// dry-run row count (lib/blueprint/generationPlan.ts) -- into a contract the
// compiler actually persists (see roleConfigurations in db/schema.ts). Keeps
// two identities deliberately distinct, per Section 6: `roleKey` is the
// fixed platform/system role this maps onto (still one of db/schema.ts's
// five real roleKeys -- Blueprint Lite does not invent new RBAC, and this
// sprint does not replace the RBAC engine); `displayLabel` is what THIS
// institution calls that role in its own UI (e.g. "RA" -> "Community
// Assistant"), independent of the underlying permission grant.
export type BlueprintRoleConfig = {
  roleKey: string;
  displayLabel?: string;
  enabled: boolean;
  notes?: string;
  provenance: BlueprintProvenance;
};

// --- Workflow DNA (Sprint 25 foundation) ------------------------------------
// Describes HOW an institution uses one bounded HousingOps capability --
// deliberately not a generic state-machine/BPMN definition (Section 6:
// "Start bounded. Do NOT create a generic BPMN engine."). No workbook sheet
// or compiler wiring exists for this yet (Section 11); the type and its
// validator (dnaValidation.ts) are the contract Sprint 26/27's intake and
// runtime wiring will produce/consume.
export type BlueprintWorkflowType =
  | "checkout"
  | "inspection"
  | "reinspection"
  | "early_move_in"
  | "late_move_out"
  | "maintenance"
  | "readiness";

export type BlueprintWorkflow = {
  key: string;
  displayName: string;
  workflowType: BlueprintWorkflowType;
  enabled: boolean;
  requiredFields: string[];
  requiresEvidence: boolean;
  requiresApproval: boolean;
  // Which part of the institution this applies to -- absent/undefined means
  // institution-wide. A specific property/building/floor-plan scope is a
  // later refinement once a real customer's workbook actually needs one.
  scope?: { propertyKey?: string; buildingKey?: string; floorPlanKey?: string };
  provenance: BlueprintProvenance;
};

// --- Policy DNA (Sprint 25 foundation) --------------------------------------
// Institutional RULES, represented separately from operational state and
// from the workflow they constrain (Section 6). `rules` is deliberately a
// small typed bag rather than a fully modeled rules language -- "define
// typed domain concepts but do not attempt to encode every conceivable
// university policy."
export type BlueprintPolicyType = "readiness" | "evidence" | "approval" | "escalation" | "exception";

export type BlueprintPolicy = {
  key: string;
  displayName: string;
  policyType: BlueprintPolicyType;
  // The workflow this policy constrains, if any -- validated to exist
  // (Section 14: "policy referencing nonexistent workflow").
  appliesToWorkflowKey?: string;
  rules: Record<string, string | number | boolean>;
  provenance: BlueprintProvenance;
};

// --- Calendar Template DNA + Anchor Dates (Sprint 25 foundation) -----------
// The stable SHAPE of an institution's operating year (Template) versus the
// small set of concrete dates it needs re-supplied each cycle (Anchors).
// Explicitly a configuration CONTRACT only this sprint -- "Do not
// materialize calendars yet" / "Do not build the materializer in Sprint
// 25" (Section 6). No workbook sheet exists for either yet (Section 11:
// "Calendar anchors -> future structured date form").
export type BlueprintCalendarTriggerType =
  | { type: "relative_to_anchor"; anchorKey: string; offsetDays: number }
  | { type: "fixed_recurring"; month: number; day: number }
  | { type: "dependency_gated"; dependsOnMilestoneKey: string }
  // Reserved for a later sprint once real operational-state hooks exist to
  // gate on (Section 6: "operational-state-gated where appropriate later").
  // Modeled now so the trigger union doesn't need a breaking change later.
  | { type: "operational_state_gated"; stateKey: string };

export type BlueprintCalendarMilestone = {
  key: string;
  displayName: string;
  trigger: BlueprintCalendarTriggerType;
  provenance: BlueprintProvenance;
};

export type BlueprintAnchorDate = {
  // Stable key for the anchor itself, e.g. "fall-2027-move-in" -- distinct
  // from a milestone key; a milestone's relative_to_anchor trigger points at
  // this key (Section 14: "calendar milestone referencing missing anchor").
  key: string;
  displayName: string;
  // ISO date (YYYY-MM-DD) -- a specific, single cycle's concrete date, not a
  // recurring rule.
  date: string;
  provenance: BlueprintProvenance;
};

// The full canonical Blueprint -- what every source (workbook today, other
// sources later) must produce, and the only thing the compiler ever reads.
// Sprint 25 adds workflows/policies/calendarMilestones/anchorDates as
// required (never optional) arrays, always empty today since no source
// populates them yet -- keeping the shape uniform with every sibling array
// here, and making it explicit in one place (build.ts) that they're
// deliberately unpopulated this sprint, not silently missing.
export type Blueprint = {
  schemaVersion: typeof BLUEPRINT_SCHEMA_VERSION;
  sourceWorkbook: string;
  organization: BlueprintOrganization;
  properties: BlueprintProperty[];
  buildings: BlueprintBuilding[];
  floorPlans: BlueprintFloorPlan[];
  spaces: BlueprintSpace[];
  units: BlueprintUnit[];
  inspectionItems: BlueprintInspectionItem[];
  terminology: BlueprintTerminologyMapping[];
  roles: BlueprintRoleConfig[];
  workflows: BlueprintWorkflow[];
  policies: BlueprintPolicy[];
  calendarMilestones: BlueprintCalendarMilestone[];
  anchorDates: BlueprintAnchorDate[];
};

export { provenance as makeProvenance };
