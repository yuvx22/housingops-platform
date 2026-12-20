// ABC University -- Sprint 22's synthetic institution (Section 4). Small,
// entirely synthetic, non-PII data used only for founder testing of the
// Blueprint pipeline end to end. Deliberately spans two property
// categories (an apartment community and a residence hall), three
// different floor plans, an optional space (Patio, only on one floor
// plan), a terminology rename (bedroom -> Bed Space), and alias
// preservation (Bedroom A / Bed Space A) -- every scenario Section 4 asks
// this fixture to cover.
//
// Row objects are keyed by column header exactly as defined in
// workbookSchema.ts, so they can be handed straight to
// writeFilledBlueprintWorkbookFile().

export const ABC_UNIVERSITY_ROWS: Record<string, Record<string, string | number>[]> = {
  Organization: [
    {
      org_key: "abc-university",
      name: "ABC University",
      short_name: "ABC",
      timezone: "America/Chicago",
      brand_primary_color: "#0F172A",
      brand_logo_url: "",
    },
  ],

  Properties: [
    { property_key: "lakeside", display_name: "Lakeside Community", category: "Apartment Community" },
    { property_key: "founders", display_name: "Founders Hall Community", category: "Residence Halls" },
  ],

  Buildings: [
    { building_key: "building-a", display_name: "Building A", property_key: "lakeside", building_type: "apartment", floor_count: 2 },
    { building_key: "building-b", display_name: "Building B", property_key: "lakeside", building_type: "apartment", floor_count: 1 },
    { building_key: "building-c", display_name: "Building C", property_key: "founders", building_type: "residence_hall", floor_count: 2 },
  ],

  Floor_Plans: [
    { floor_plan_key: "2x2-suite", display_name: "2 Bed / 2 Bath Suite", capacity: 4 },
    { floor_plan_key: "studio", display_name: "Studio", capacity: 1 },
    { floor_plan_key: "res-double", display_name: "Residence Hall Double", capacity: 2 },
  ],

  Spaces: [
    // 2x2-suite: full room set plus an optional Patio (not every floor plan has one).
    { floor_plan_key: "2x2-suite", space_key: "bedroom-a", display_label: "Bedroom A", category: "Bedroom", order: 1, aliases: "Bed Space A" },
    { floor_plan_key: "2x2-suite", space_key: "bedroom-b", display_label: "Bedroom B", category: "Bedroom", order: 2, aliases: "Bed Space B" },
    { floor_plan_key: "2x2-suite", space_key: "bathroom-1", display_label: "Bathroom 1", category: "Bathroom", order: 3, aliases: "" },
    { floor_plan_key: "2x2-suite", space_key: "kitchen", display_label: "Kitchen", category: "Kitchen", order: 4, aliases: "" },
    { floor_plan_key: "2x2-suite", space_key: "living-room", display_label: "Living Room", category: "Living", order: 5, aliases: "" },
    { floor_plan_key: "2x2-suite", space_key: "patio", display_label: "Patio", category: "Outdoor", order: 6, aliases: "" },

    // studio: smaller, different space set entirely.
    { floor_plan_key: "studio", space_key: "sleeping-space", display_label: "Sleeping Space", category: "Bedroom", order: 1, aliases: "" },
    { floor_plan_key: "studio", space_key: "bathroom-1", display_label: "Bathroom 1", category: "Bathroom", order: 2, aliases: "" },
    { floor_plan_key: "studio", space_key: "kitchenette", display_label: "Kitchenette", category: "Kitchen", order: 3, aliases: "" },

    // res-double: residence-hall configuration, no kitchen/living room, no patio.
    { floor_plan_key: "res-double", space_key: "bedroom-a", display_label: "Bedroom A", category: "Bedroom", order: 1, aliases: "Bed Space A" },
    { floor_plan_key: "res-double", space_key: "bedroom-b", display_label: "Bedroom B", category: "Bedroom", order: 2, aliases: "Bed Space B" },
    { floor_plan_key: "res-double", space_key: "bathroom-1", display_label: "Bathroom 1", category: "Bathroom", order: 3, aliases: "" },
  ],

  Units: [
    // Building A -- 2x2-suite, floors 1-2 (8 units).
    { unit_key: "building-a-101", display_number: "101", building_key: "building-a", floor: 1, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-102", display_number: "102", building_key: "building-a", floor: 1, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-103", display_number: "103", building_key: "building-a", floor: 1, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-104", display_number: "104", building_key: "building-a", floor: 1, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-201", display_number: "201", building_key: "building-a", floor: 2, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-202", display_number: "202", building_key: "building-a", floor: 2, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-203", display_number: "203", building_key: "building-a", floor: 2, floor_plan_key: "2x2-suite" },
    { unit_key: "building-a-204", display_number: "204", building_key: "building-a", floor: 2, floor_plan_key: "2x2-suite" },

    // Building B -- studio, single floor (6 units).
    { unit_key: "building-b-101", display_number: "101", building_key: "building-b", floor: 1, floor_plan_key: "studio" },
    { unit_key: "building-b-102", display_number: "102", building_key: "building-b", floor: 1, floor_plan_key: "studio" },
    { unit_key: "building-b-103", display_number: "103", building_key: "building-b", floor: 1, floor_plan_key: "studio" },
    { unit_key: "building-b-104", display_number: "104", building_key: "building-b", floor: 1, floor_plan_key: "studio" },
    { unit_key: "building-b-105", display_number: "105", building_key: "building-b", floor: 1, floor_plan_key: "studio" },
    { unit_key: "building-b-106", display_number: "106", building_key: "building-b", floor: 1, floor_plan_key: "studio" },

    // Building C -- res-double, floors 1-2 (6 units).
    { unit_key: "building-c-101", display_number: "101", building_key: "building-c", floor: 1, floor_plan_key: "res-double" },
    { unit_key: "building-c-102", display_number: "102", building_key: "building-c", floor: 1, floor_plan_key: "res-double" },
    { unit_key: "building-c-103", display_number: "103", building_key: "building-c", floor: 1, floor_plan_key: "res-double" },
    { unit_key: "building-c-104", display_number: "104", building_key: "building-c", floor: 1, floor_plan_key: "res-double" },
    { unit_key: "building-c-201", display_number: "201", building_key: "building-c", floor: 2, floor_plan_key: "res-double" },
    { unit_key: "building-c-202", display_number: "202", building_key: "building-c", floor: 2, floor_plan_key: "res-double" },
  ],

  Inspection_Items: [
    { scope_type: "category", scope_key: "Bedroom", item_label: "Blinds", order: 1, notes: "" },
    { scope_type: "category", scope_key: "Bedroom", item_label: "Walls", order: 2, notes: "" },
    { scope_type: "category", scope_key: "Bedroom", item_label: "Flooring", order: 3, notes: "" },
    { scope_type: "category", scope_key: "Bedroom", item_label: "Desk", order: 4, notes: "" },
    { scope_type: "category", scope_key: "Bedroom", item_label: "Chair", order: 5, notes: "" },
    { scope_type: "category", scope_key: "Bathroom", item_label: "Toilet", order: 1, notes: "" },
    { scope_type: "category", scope_key: "Bathroom", item_label: "Sink", order: 2, notes: "" },
    { scope_type: "category", scope_key: "Bathroom", item_label: "Shower", order: 3, notes: "" },
    { scope_type: "category", scope_key: "Bathroom", item_label: "Mirror", order: 4, notes: "" },
    { scope_type: "category", scope_key: "Kitchen", item_label: "Countertop", order: 1, notes: "" },
    { scope_type: "category", scope_key: "Kitchen", item_label: "Sink", order: 2, notes: "" },
    { scope_type: "category", scope_key: "Kitchen", item_label: "Cabinets", order: 3, notes: "" },
    { scope_type: "category", scope_key: "Living", item_label: "Flooring", order: 1, notes: "" },
    { scope_type: "category", scope_key: "Living", item_label: "Walls", order: 2, notes: "" },
    // Exception-only, space-scoped item: applies to the Patio space alone,
    // not a whole category (Section 2's founder-direction preview).
    { scope_type: "space", scope_key: "patio", item_label: "Furniture Condition", order: 1, notes: "Check for weather damage" },
  ],

  Terminology: [
    { standard_term: "bedroom", display_label: "Bed Space" },
    { standard_term: "unit", display_label: "Suite" },
  ],

  Roles: [
    { role_key: "ra", display_label: "Community Assistant", enabled: "TRUE", notes: "" },
    { role_key: "operations", display_label: "", enabled: "TRUE", notes: "" },
    { role_key: "supervisor", display_label: "", enabled: "TRUE", notes: "" },
    { role_key: "admin", display_label: "", enabled: "TRUE", notes: "" },
    { role_key: "vendor_coordinator", display_label: "", enabled: "TRUE", notes: "Used for vendor/work-order demo testing" },
  ],
};
