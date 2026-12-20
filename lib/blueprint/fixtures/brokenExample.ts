// An intentionally broken Blueprint workbook (Sprint 22, Section 13: "Build
// at least one intentionally broken Blueprint workbook fixture and prove
// HousingOps refuses to generate it"). Every defect here is a distinct
// ERROR-level structural problem build.ts must catch:
//
//   - Buildings row 2 and row 3 share the same building_key ("dup-building")
//     -> DUPLICATE_KEY
//   - Buildings row 4 references a property_key that doesn't exist in
//     Properties ("ghost-campus") -> ORPHAN_REFERENCE
//   - Buildings row 5 is missing its required display_name -> MISSING_REQUIRED_FIELD
//   - Units row 2 references a floor_plan_key that doesn't exist in
//     Floor_Plans ("does-not-exist") -> ORPHAN_REFERENCE
//
// A workbook with these defects must never reach compileBlueprint() --
// hasBlockingErrors() must return true, and compileBlueprint() must throw
// rather than silently generating a partial/incorrect environment.
export const BROKEN_EXAMPLE_ROWS: Record<string, Record<string, string | number>[]> = {
  Organization: [
    { org_key: "broken-example", name: "Broken Example University", short_name: "Broken", timezone: "America/Chicago", brand_primary_color: "", brand_logo_url: "" },
  ],

  Properties: [{ property_key: "campus", display_name: "Main Campus", category: "Apartment Community" }],

  Buildings: [
    { building_key: "dup-building", display_name: "Building One", property_key: "campus", building_type: "apartment", floor_count: 1 },
    { building_key: "dup-building", display_name: "Building Two (duplicate key)", property_key: "campus", building_type: "apartment", floor_count: 1 },
    { building_key: "orphan-building", display_name: "Orphan Building", property_key: "ghost-campus", building_type: "apartment", floor_count: 1 },
    { building_key: "unnamed-building", display_name: "", property_key: "campus", building_type: "apartment", floor_count: 1 },
  ],

  Floor_Plans: [{ floor_plan_key: "studio", display_name: "Studio", capacity: 1 }],

  Spaces: [
    { floor_plan_key: "studio", space_key: "sleeping-space", display_label: "Sleeping Space", category: "Bedroom", order: 1, aliases: "" },
  ],

  Units: [
    { unit_key: "unit-1", display_number: "101", building_key: "dup-building", floor: 1, floor_plan_key: "does-not-exist" },
  ],

  Inspection_Items: [{ scope_type: "category", scope_key: "Bedroom", item_label: "Blinds", order: 1, notes: "" }],

  Terminology: [],

  Roles: [{ role_key: "admin", enabled: "TRUE", notes: "" }],
};
