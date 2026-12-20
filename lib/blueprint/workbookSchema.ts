// Shared workbook schema (Sprint 22). This is the SINGLE definition of every
// sheet/column HousingOps_Blueprint_Template.xlsx exposes -- both
// templateGenerator.ts (writes the blank template) and parser.ts (reads a
// filled-in workbook) import this file, so the two can never silently drift
// apart into "the template says one thing, the parser expects another."

export type ColumnSpec = {
  header: string;
  required: boolean;
  description: string;
  example: string;
};

export type SheetSpec = {
  name: string;
  purpose: string;
  columns: ColumnSpec[];
};

export const ORGANIZATION_SHEET: SheetSpec = {
  name: "Organization",
  purpose: "One row describing the institution itself.",
  columns: [
    { header: "org_key", required: true, description: "Stable short code for this institution. Letters, numbers, and hyphens only.", example: "abc-university" },
    { header: "name", required: true, description: "Full institution name.", example: "ABC University" },
    { header: "short_name", required: false, description: "Short/display name used in tight UI spaces.", example: "ABC" },
    { header: "timezone", required: true, description: "IANA timezone.", example: "America/Chicago" },
    { header: "brand_primary_color", required: false, description: "Optional hex color for future branding.", example: "#0F172A" },
    { header: "brand_logo_url", required: false, description: "Optional logo URL for future branding.", example: "" },
  ],
};

export const PROPERTIES_SHEET: SheetSpec = {
  name: "Properties",
  purpose: "Communities/properties within the institution.",
  columns: [
    { header: "property_key", required: true, description: "Stable short code, unique across this workbook.", example: "north-campus" },
    { header: "display_name", required: true, description: "Name shown in HousingOps.", example: "North Campus Community" },
    { header: "category", required: false, description: "Free-text grouping, e.g. Apartments / Residence Halls.", example: "Residence Halls" },
  ],
};

export const BUILDING_TYPE_VALUES = ["apartment", "residence_hall", "crestline"] as const;

export const BUILDINGS_SHEET: SheetSpec = {
  name: "Buildings",
  purpose: "Buildings within a property.",
  columns: [
    { header: "building_key", required: true, description: "Stable short code, unique across this workbook.", example: "hall-a" },
    { header: "display_name", required: true, description: "Name shown in HousingOps.", example: "Hall A" },
    { header: "property_key", required: true, description: "Must match a property_key from the Properties sheet.", example: "north-campus" },
    // Sprint 25: previously inferred from whether the parent property's
    // free-text category string happened to contain "residence" -- a
    // fragile heuristic that silently misclassified anything else and had
    // no way to represent a mixed-type property. Now explicit and
    // validated per building instead of guessed from a sibling sheet.
    { header: "building_type", required: true, description: `One of: ${BUILDING_TYPE_VALUES.join(", ")}.`, example: "apartment" },
    { header: "floor_count", required: false, description: "Number of floors, if known.", example: "3" },
  ],
};

export const FLOOR_PLANS_SHEET: SheetSpec = {
  name: "Floor_Plans",
  purpose: "Reusable floor plan templates (e.g. Studio, 2BR Suite).",
  columns: [
    { header: "floor_plan_key", required: true, description: "Stable short code, unique across this workbook.", example: "2br-suite" },
    { header: "display_name", required: true, description: "Name shown in HousingOps.", example: "2BR Suite" },
    { header: "capacity", required: false, description: "Number of residents this floor plan houses, if known.", example: "2" },
  ],
};

export const SPACES_SHEET: SheetSpec = {
  name: "Spaces",
  purpose:
    "The rooms/spaces that make up one floor plan. A space belongs to exactly one floor plan -- repeat a space for every floor plan it appears in. Not every floor plan needs the same spaces.",
  columns: [
    { header: "floor_plan_key", required: true, description: "Must match a floor_plan_key from the Floor_Plans sheet.", example: "2br-suite" },
    { header: "space_key", required: true, description: "Stable short code, unique within this floor plan. Renaming display_label later never changes this.", example: "bedroom-a" },
    { header: "display_label", required: true, description: "Name shown in HousingOps.", example: "Bedroom A" },
    { header: "category", required: true, description: "Space type, used to group inspection items. Free text, but stay consistent (e.g. always 'Bedroom', not 'Bedroom'/'BR').", example: "Bedroom" },
    { header: "order", required: true, description: "Display order within the floor plan, starting at 1.", example: "3" },
    { header: "aliases", required: false, description: "Comma-separated alternate names this space is also known by, if any.", example: "Bed Space A" },
  ],
};

export const UNITS_SHEET: SheetSpec = {
  name: "Units",
  purpose: "Individual units/rooms within a building.",
  columns: [
    { header: "unit_key", required: true, description: "Stable short code, unique across this workbook.", example: "hall-a-101" },
    { header: "display_number", required: true, description: "Unit number/name shown in HousingOps. Must be unique within its building.", example: "101" },
    { header: "building_key", required: true, description: "Must match a building_key from the Buildings sheet.", example: "hall-a" },
    { header: "floor", required: false, description: "Floor number, if known.", example: "1" },
    { header: "floor_plan_key", required: true, description: "Must match a floor_plan_key from the Floor_Plans sheet.", example: "2br-suite" },
  ],
};

export const INSPECTION_ITEMS_SHEET: SheetSpec = {
  name: "Inspection_Items",
  purpose:
    "What gets checked during an inspection. Scope a row to a whole space CATEGORY (applies to every space of that category, e.g. every Bedroom) or to one specific space_key (an exception for just that space).",
  columns: [
    { header: "scope_type", required: true, description: "Either 'category' or 'space'.", example: "category" },
    { header: "scope_key", required: true, description: "A category name (matching a Spaces sheet category) when scope_type is 'category', or a space_key when scope_type is 'space'.", example: "Bedroom" },
    { header: "item_label", required: true, description: "What the inspector checks.", example: "Blinds" },
    { header: "order", required: true, description: "Display order within this scope, starting at 1.", example: "1" },
    { header: "notes", required: false, description: "Optional guidance for the inspector.", example: "" },
  ],
};

export const TERMINOLOGY_SHEET: SheetSpec = {
  name: "Terminology",
  purpose:
    "Rename how HousingOps displays a standard term for this institution. This never changes underlying stable keys, only display labels.",
  columns: [
    { header: "standard_term", required: true, description: "The standard HousingOps term being renamed.", example: "bedroom" },
    { header: "display_label", required: true, description: "What to display instead.", example: "Bed Space" },
  ],
};

export const ROLES_SHEET: SheetSpec = {
  name: "Roles",
  purpose: "Which standard HousingOps roles this institution uses, and what it calls them.",
  columns: [
    { header: "role_key", required: true, description: "One of: ra, operations, supervisor, admin, vendor_coordinator. This is the underlying platform permission grant and never changes.", example: "ra" },
    // Sprint 25: this Role DNA is now actually persisted (see
    // roleConfigurations in db/schema.ts) instead of being parsed,
    // validated, and discarded after a dry-run count.
    { header: "display_label", required: false, description: "What this institution calls this role in its own UI (e.g. \"Community Assistant\" for ra). Leave blank to use the platform default label.", example: "" },
    { header: "enabled", required: true, description: "TRUE or FALSE.", example: "TRUE" },
    { header: "notes", required: false, description: "Optional notes.", example: "" },
  ],
};

export const BLUEPRINT_SHEETS: SheetSpec[] = [
  ORGANIZATION_SHEET,
  PROPERTIES_SHEET,
  BUILDINGS_SHEET,
  FLOOR_PLANS_SHEET,
  SPACES_SHEET,
  UNITS_SHEET,
  INSPECTION_ITEMS_SHEET,
  TERMINOLOGY_SHEET,
  ROLES_SHEET,
];

export const DATA_SHEET_NAMES = BLUEPRINT_SHEETS.map((sheet) => sheet.name);
export const INSTRUCTIONS_SHEET_NAME = "Instructions";
export const ALL_SHEET_NAMES = [INSTRUCTIONS_SHEET_NAME, ...DATA_SHEET_NAMES];
