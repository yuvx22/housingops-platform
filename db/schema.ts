import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(current_timestamp)`),
};

// --- Organization, access, and roles ---------------------------------------

// Canonical Bayview Housing organization id (Sprint 25 — Pill Kernel
// Foundation). Also the deterministic backfill target for every legacy
// operational table below that gains organization ownership this sprint --
// there has only ever been one real organization writing to this physical
// database (Bayview); a Blueprint demo organization lives in a physically
// separate db/demo.db file entirely (lib/environment/demoConnection.ts), so
// this default can never silently misattribute a demo organization's rows.
//
// TEMPORARY BACKWARD-COMPATIBILITY MECHANISM ONLY -- this is not, and must
// never be treated as, the future multi-organization ownership model. It
// exists solely so six previously org-less tables could gain a NOT NULL
// organizationId column in one additive migration without a destructive
// rewrite (see docs/architecture/PILL_KERNEL.md Section 1). Every current
// write path sets organizationId explicitly (verified by
// `npm run pill:selftest`'s "no write path relies on the DB default" check,
// lib/blueprint/__tests__/pillKernelRun.ts) -- this default is a
// backfill/safety-net value, never something live code is meant to lean on.
//
// Future migration requirement: once an organization-aware runtime/request
// context exists (real multi-tenancy), a write with missing organization
// context must FAIL SAFELY (reject the write) rather than silently falling
// back to Bayview via this default. At that point this default must be
// removed/replaced with a hard-required value with no fallback -- before
// any second REAL organization is ever allowed to write into this same
// physical database.
export const ROOT_ORGANIZATION_ID = "org-bayview-housing";

// Identity DNA (Sprint 25). timezone/brandPrimaryColor/brandLogoUrl were
// already collected by the Blueprint Organization sheet
// (lib/blueprint/workbookSchema.ts) since Sprint 22 but had nowhere to be
// stored -- compileBlueprint() silently dropped them. These columns close
// that gap; a Blueprint-compiled organization now actually persists what it
// was asked for. Deliberately minimal (no theming system, no logo
// rendering pipeline) -- see Section 4 of the Sprint 25 work order.
export const organizations = sqliteTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  timezone: text("timezone"),
  brandPrimaryColor: text("brand_primary_color"),
  brandLogoUrl: text("brand_logo_url"),
  ...timestamps,
});

export const roleKeys = [
  "ra",
  "operations",
  "supervisor",
  "admin",
  "vendor_coordinator",
] as const;
export type RoleKey = (typeof roleKeys)[number];

export const roles = sqliteTable("roles", {
  id: text("id").primaryKey(),
  key: text("key", { enum: roleKeys }).notNull().unique(),
  label: text("label").notNull(),
  description: text("description"),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  roleId: text("role_id")
    .notNull()
    .references(() => roles.id),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  passwordSalt: text("password_salt").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

// --- Verified structural inventory ------------------------------------------
// Mirrors core/inventory/import/real-inventory-template.ts one-for-one:
// Building -> Floor -> UnitRoom -> Space (rooms), with common Spaces
// attached directly to a Floor (unitRoomId null). Every fidelity field the
// verified template carries (floorPlanCode, sourceConfidence, sharedBathGroupId,
// notes, sourceLabels) has a column here so importing it loses nothing.

export const sourceConfidenceValues = ["confirmed", "needs_review"] as const;
export type SourceConfidence = (typeof sourceConfidenceValues)[number];

export const locations = sqliteTable("locations", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  name: text("name").notNull().unique(),
});

export const housingAreas = sqliteTable("housing_areas", {
  id: text("id").primaryKey(),
  locationId: text("location_id")
    .notNull()
    .references(() => locations.id),
  name: text("name").notNull().unique(),
});

export const buildingTypeValues = [
  "apartment",
  "residence_hall",
  "crestline",
] as const;
export type BuildingType = (typeof buildingTypeValues)[number];

export const inventoryStatusValues = ["active", "inactive"] as const;
export type InventoryStatus = (typeof inventoryStatusValues)[number];

export const buildings = sqliteTable("buildings", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  locationId: text("location_id")
    .notNull()
    .references(() => locations.id),
  housingAreaId: text("housing_area_id")
    .notNull()
    .references(() => housingAreas.id),
  displayName: text("display_name").notNull(),
  buildingType: text("building_type", { enum: buildingTypeValues }).notNull(),
  status: text("status", { enum: inventoryStatusValues })
    .notNull()
    .default("active"),
  notes: text("notes"),
  sourceConfidence: text("source_confidence", {
    enum: sourceConfidenceValues,
  }).notNull(),
  ...timestamps,
});

export const floors = sqliteTable("floors", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  displayName: text("display_name").notNull(),
  level: integer("level").notNull(),
  notes: text("notes"),
  sourceConfidence: text("source_confidence", {
    enum: sourceConfidenceValues,
  }).notNull(),
});

export const unitTypeValues = [
  "apartment",
  "residence_hall_room",
  "crestline_unit",
] as const;
export type UnitType = (typeof unitTypeValues)[number];

export const unitRooms = sqliteTable("unit_rooms", {
  id: text("id").primaryKey(),
  floorId: text("floor_id")
    .notNull()
    .references(() => floors.id),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  displayName: text("display_name").notNull(),
  floorPlanCode: text("floor_plan_code").notNull(),
  unitType: text("unit_type", { enum: unitTypeValues }).notNull(),
  sharedBathGroupId: text("shared_bath_group_id"),
  status: text("status", { enum: inventoryStatusValues })
    .notNull()
    .default("active"),
  notes: text("notes"),
  sourceConfidence: text("source_confidence", {
    enum: sourceConfidenceValues,
  }).notNull(),
});

export const spaceKindValues = ["room", "common"] as const;
export type SpaceKind = (typeof spaceKindValues)[number];

export const spaces = sqliteTable("spaces", {
  id: text("id").primaryKey(),
  floorId: text("floor_id")
    .notNull()
    .references(() => floors.id),
  // Null for floor-level common spaces (Common/Kitchen/Laundry/Lounge);
  // set for a bedroom/room that belongs to a specific unit.
  unitRoomId: text("unit_room_id").references(() => unitRooms.id),
  kind: text("kind", { enum: spaceKindValues }).notNull(),
  label: text("label").notNull(),
  // JSON-encoded string[] of raw source labels (e.g. duplicate/flex rows kept for audit).
  sourceLabels: text("source_labels"),
  inspectable: integer("inspectable", { mode: "boolean" })
    .notNull()
    .default(true),
  notes: text("notes"),
  sourceConfidence: text("source_confidence", {
    enum: sourceConfidenceValues,
  }).notNull(),
});

// --- Blueprint Lite configuration ---------------------------------------
// Sprint 22. Additive-only tables (no changes to any table above) that give
// a first-class home to concepts the existing schema never modeled at all:
// floor plans were previously just a free-text `floorPlanCode` string on
// unitRooms, with the actual space/inspection-item template for each code
// hard-coded in TypeScript (data/inventory-selection.ts, data/inspections.ts)
// rather than data-driven. These tables are the compiled OUTPUT of a
// Blueprint (lib/blueprint/), not a new manual-entry admin feature.
//
// A `floorPlanSpaceTemplates` row is the CATALOG entry for a space within a
// floor plan (e.g. "Bedroom A" in the "2BR Suite" floor plan); the existing
// `spaces` table above still holds the actual PHYSICAL per-unit space rows
// generated from that template for every real unit using that floor plan —
// this mirrors the existing floors/buildings vs. units relationship rather
// than inventing a parallel structural model.

export const floorPlans = sqliteTable("floor_plans", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  key: text("key").notNull(),
  displayName: text("display_name").notNull(),
  capacity: integer("capacity"),
  ...timestamps,
});

export const floorPlanSpaceTemplates = sqliteTable("floor_plan_space_templates", {
  id: text("id").primaryKey(),
  floorPlanId: text("floor_plan_id")
    .notNull()
    .references(() => floorPlans.id),
  key: text("key").notNull(),
  displayLabel: text("display_label").notNull(),
  category: text("category").notNull(),
  order: integer("order").notNull(),
  // JSON-encoded string[] of alternate display labels this space is also
  // known by (Section 2's "Bedroom A" / "Bed Space A" alias support).
  aliases: text("aliases"),
});

export const inspectionConfigScopeTypeValues = ["category", "space"] as const;
export type InspectionConfigScopeType = (typeof inspectionConfigScopeTypeValues)[number];

export const inspectionConfigItems = sqliteTable("inspection_config_items", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  scopeType: text("scope_type", { enum: inspectionConfigScopeTypeValues }).notNull(),
  // A category name (matches floorPlanSpaceTemplates.category) when
  // scopeType is "category", or a floorPlanSpaceTemplates.key when "space".
  scopeKey: text("scope_key").notNull(),
  label: text("label").notNull(),
  order: integer("order").notNull(),
  notes: text("notes"),
});

export const terminologyMappings = sqliteTable("terminology_mappings", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  standardTerm: text("standard_term").notNull(),
  displayLabel: text("display_label").notNull(),
});

// Role DNA (Sprint 25). The Blueprint Roles sheet used to be parsed,
// validated, and then discarded entirely -- the only place it was ever read
// was a decorative count on the dry-run preview screen
// (lib/blueprint/generationPlan.ts). This table is its real destination:
// roleKey stays one of db/schema.ts's own five real roleKeys (Blueprint
// Lite does not invent new RBAC, and this table is NOT consulted by
// lib/auth/permissions.ts -- it is descriptive configuration, not an
// enforcement point, per Section 6's "do not prematurely replace the
// entire RBAC engine"), while displayLabel lets an institution rename how
// that role reads in its own UI without touching the underlying grant.
export const roleConfigurations = sqliteTable("role_configurations", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  roleKey: text("role_key", { enum: roleKeys }).notNull(),
  displayLabel: text("display_label"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  notes: text("notes"),
});

// Generic/polymorphic by entity type, matching the existing auditLogs/
// attachments pattern below — one provenance table for every kind of
// Blueprint-compiled entity instead of a parallel source-tracking column
// bolted onto each table (Section 12).
export const blueprintOriginValues = ["imported", "generated"] as const;
export type BlueprintEntityOrigin = (typeof blueprintOriginValues)[number];

// Sprint 25 adds the new Pill/DNA section entity types (Section 16 —
// provenance). Additive, TypeScript-only: Drizzle's `enum` option on a
// `text` column is a type-checking convenience, not a SQL CHECK constraint
// (confirmed against db/migrations/*.sql — no enum ever produces one), so
// widening this list requires no migration at all.
export const blueprintProvenanceEntityTypeValues = [
  "organization",
  "property",
  "building",
  "floor_plan",
  "floor_plan_space_template",
  "unit_room",
  "inspection_config_item",
  "terminology_mapping",
  "workflow",
  "policy",
  "role_config",
  "calendar_template",
  "calendar_milestone",
  "anchor_date",
] as const;
export type BlueprintProvenanceEntityType = (typeof blueprintProvenanceEntityTypeValues)[number];

export const blueprintProvenance = sqliteTable("blueprint_provenance", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", { enum: blueprintProvenanceEntityTypeValues }).notNull(),
  entityId: text("entity_id").notNull(),
  sourceWorkbook: text("source_workbook").notNull(),
  sourceSheet: text("source_sheet"),
  sourceRow: integer("source_row"),
  origin: text("origin", { enum: blueprintOriginValues }).notNull(),
  // Which Pill/configuration version this entity's provenance belongs to
  // (Sprint 25, Section 16/7). Nullable so every provenance row written by
  // the existing compiler (which has no concept of versions yet — that's
  // Sprint 27) remains valid as-is; a future version-aware compile pass can
  // start populating it without a migration.
  pillVersionId: text("pill_version_id").references(() => pillVersions.id),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// --- Pill configuration versioning (Sprint 25 foundation) -------------------
// Schema/domain foundation only (Section 7) -- no activation service, no
// diff/audit UI, and the compiler does not write to this table yet (that's
// Sprint 27's "Pill Compiler -> Runtime"). Exists now so the eventual
// version lifecycle (Draft -> validation -> Approved -> Active, with future
// versions superseding rather than mutating a prior one in place) has a
// real home from the start, instead of being retrofitted onto a mutable
// singleton configuration later. A version's own approval/activation
// timestamps are the version's OWN operational history (when did THIS
// configuration get approved), not the institution's operational state —
// still DNA-adjacent metadata about the configuration record itself.
export const pillVersionStatusValues = [
  "draft",
  "validating",
  "approved",
  "active",
  "superseded",
  "rejected",
] as const;
export type PillVersionStatus = (typeof pillVersionStatusValues)[number];

export const pillVersions = sqliteTable("pill_versions", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organizations.id),
  // Not DB-enforced unique per organization this sprint (Section 7: "do not
  // overbuild") -- a future sprint should add a composite unique index
  // (organizationId, versionNumber) once a real version-creation service
  // exists to violate it against. Documented as a known gap, not an
  // oversight.
  versionNumber: integer("version_number").notNull(),
  status: text("status", { enum: pillVersionStatusValues }).notNull().default("draft"),
  sourceWorkbook: text("source_workbook"),
  createdByUserId: text("created_by_user_id").references(() => users.id),
  approvedByUserId: text("approved_by_user_id").references(() => users.id),
  approvedAt: text("approved_at"),
  activatedAt: text("activated_at"),
  supersededAt: text("superseded_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// --- Operations --------------------------------------------------------------

export const inspectionTypeValues = [
  "Checkout Inspection",
  "Initial Turn Inspection",
  "Reinspection",
  "Final Walkthrough",
] as const;

export const inspectionStatusValues = [
  "Scheduled",
  "In Progress",
  "Completed",
  "Reinspection Required",
] as const;

export const originTypeValues = ["human", "ai"] as const;
export type OriginType = (typeof originTypeValues)[number];

export const inspections = sqliteTable("inspections", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25). Defaults to Bayview for every
  // pre-existing and legacy-path row -- see ROOT_ORGANIZATION_ID above.
  // Every new write should pass this explicitly rather than relying on the
  // default (lib/actions/inspections.ts does, for both the Bayview and
  // Blueprint-demo save paths).
  // No .references() here: SQLite's ALTER TABLE ADD COLUMN refuses to add a
  // column that combines a REFERENCES clause with a non-NULL default
  // ("Cannot add a REFERENCES column with non-NULL default value") -- the
  // only way around that is the destructive rebuild-and-copy procedure the
  // Sprint 25 work order explicitly ruled out. organizationId's referential
  // integrity is therefore enforced at the application layer (every insert
  // site sets it explicitly; see lib/actions/inspections.ts) rather than by
  // the database. See docs/architecture/PILL_KERNEL.md.
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  unitRoomId: text("unit_room_id")
    .notNull()
    .references(() => unitRooms.id),
  inspectionType: text("inspection_type", {
    enum: inspectionTypeValues,
  }).notNull(),
  status: text("status", { enum: inspectionStatusValues }).notNull(),
  inspectorUserId: text("inspector_user_id").references(() => users.id),
  scheduledDate: text("scheduled_date").notNull(),
  reinspectionOfId: text("reinspection_of_id").references(
    (): AnySQLiteColumn => inspections.id,
  ),
  originType: text("origin_type", { enum: originTypeValues })
    .notNull()
    .default("human"),
  ...timestamps,
});

export const inspectionItemStatusValues = [
  "Pass",
  "Needs Attention",
  "Failed",
  "Not Applicable",
] as const;

export const priorityValues = ["Low", "Medium", "High", "Urgent"] as const;
export type Priority = (typeof priorityValues)[number];

export const issueCategoryValues = [
  "Maintenance",
  "Cleaning",
  "Paint",
  "Pest",
  "Plumbing",
  "Mold/Moisture",
  "Furniture",
  "Appliance",
  "Safety",
  "Other",
] as const;
export type IssueCategory = (typeof issueCategoryValues)[number];

// Deliberately has no direct organizationId column (Sprint 25 audit) -- an
// item's inspectionId is always non-null and always resolves to exactly one
// inspection, so ownership is scoped transitively via
// inspections.organizationId, the same precedent already set by `spaces`
// (scoped via floorId -> buildings.organizationId) and
// `floorPlanSpaceTemplates` (scoped via floorPlanId). Denormalizing the
// column onto every child table was considered and rejected as unnecessary
// duplication with no query this codebase actually needs it for.
export const inspectionItems = sqliteTable("inspection_items", {
  id: text("id").primaryKey(),
  inspectionId: text("inspection_id")
    .notNull()
    .references(() => inspections.id),
  // The inspection template's space names (from data/inventory-selection.ts,
  // e.g. "Bedroom A", "Kitchen") are intentionally richer than the verified
  // inventory's Space rows (bedroom letters + floor-level common spaces
  // only — see docs/ENGINEERING_GUIDELINES.md's "no room-space IDs" rule), so spaceId is a
  // best-effort link and spaceName is always the source of truth for display.
  spaceId: text("space_id").references(() => spaces.id),
  spaceName: text("space_name").notNull(),
  label: text("label").notNull(),
  status: text("status", { enum: inspectionItemStatusValues }).notNull(),
  issueCategory: text("issue_category", { enum: issueCategoryValues }),
  priority: text("priority", { enum: priorityValues }).notNull(),
  moveInBlocker: integer("move_in_blocker", { mode: "boolean" })
    .notNull()
    .default(false),
  notes: text("notes"),
});

export const issueStatusValues = [
  "Open",
  "Assigned",
  "In Progress",
  "Waiting for Vendor",
  "Reinspection Required",
  "Resolved",
] as const;

export const issueAssignedTeamValues = [
  "RA Inspection Team",
  "Maintenance",
  "Housekeeping",
  "Paint Crew",
  "Vendor Escort",
  "Operations Lead",
  "Pending Assignment",
] as const;

export const issues = sqliteTable("issues", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25) -- no .references() here; see the
  // note on `inspections` (SQLite disallows ALTER TABLE ADD COLUMN with
  // both a REFERENCES clause and a non-NULL default).
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  title: text("title").notNull(),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  unitRoomId: text("unit_room_id")
    .notNull()
    .references(() => unitRooms.id),
  spaceId: text("space_id").references(() => spaces.id),
  spaceName: text("space_name"),
  sourceInspectionId: text("source_inspection_id").references(
    () => inspections.id,
  ),
  sourceInspectionItemId: text("source_inspection_item_id").references(
    () => inspectionItems.id,
  ),
  category: text("category", { enum: issueCategoryValues }).notNull(),
  priority: text("priority", { enum: priorityValues }).notNull(),
  status: text("status", { enum: issueStatusValues }).notNull(),
  assignedTeam: text("assigned_team", {
    enum: issueAssignedTeamValues,
  }).notNull(),
  description: text("description").notNull().default(""),
  moveInBlocker: integer("move_in_blocker", { mode: "boolean" })
    .notNull()
    .default(false),
  evidencePlaceholder: integer("evidence_placeholder", { mode: "boolean" })
    .notNull()
    .default(false),
  dueDate: text("due_date").notNull(),
  resolvedAt: text("resolved_at"),
  resolutionNotes: text("resolution_notes"),
  reportedByUserId: text("reported_by_user_id").references(() => users.id),
  originType: text("origin_type", { enum: originTypeValues })
    .notNull()
    .default("human"),
  ...timestamps,
});

export const taskTypeValues = [
  "Inspection",
  "Reinspection",
  "Vendor Escort",
  "Maintenance Follow-Up",
  "Cleaning Verification",
  "Final Walkthrough",
  "General Operations",
] as const;

export const taskStatusValues = [
  "Unassigned",
  "Assigned",
  "In Progress",
  "Blocked",
  "Completed",
  "Overdue",
] as const;

export const taskTeamValues = [
  "RA Inspection Team",
  "Maintenance",
  "Housekeeping",
  "Paint Crew",
  "Vendor Escort",
  "Operations Lead",
  "Turn Desk",
] as const;

// Sprint 25: taskStaffValues (a hardcoded enum of six fake human names) was
// identified by the independent architecture review as the single clearest
// prototype artifact in the schema -- a real customer's task board could
// never assign work to anyone but this fixed fake roster. Removed as an
// enum/schema constraint entirely. assignedStaffName below is now plain,
// unconstrained text: the existing New Task form's mock roster
// (data/tasks.ts's taskStaffMembers) still populates its dropdown and the
// existing "reassign to next person" demo action still cycles through that
// same app-level list (lib/actions/tasks.ts) -- nothing UI-visible changes,
// existing task rows and their values remain valid as-is. assignedUserId is
// the new, forward-looking structural reference: a real user, in a real
// organization, or NULL -- "Unassigned" as a genuine state, not a fake name.
// No UI writes to it yet (no staffing scheduler this sprint, per Section 3);
// it exists so Sprint 26+ has somewhere real to land real assignment.

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25) -- no .references() here; see the
  // note on `inspections` (SQLite disallows ALTER TABLE ADD COLUMN with
  // both a REFERENCES clause and a non-NULL default).
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  title: text("title").notNull(),
  taskType: text("task_type", { enum: taskTypeValues }).notNull(),
  buildingId: text("building_id").references(() => buildings.id),
  unitRoomId: text("unit_room_id").references(() => unitRooms.id),
  spaceName: text("space_name"),
  // Legacy display label -- see the comment above this table. Free text,
  // not organization- or schema-enforced.
  assignedStaffName: text("assigned_staff_name").notNull().default("Unassigned"),
  // The real, structural reference (Sprint 25). NULL means genuinely
  // unassigned; never populated by a fake name.
  assignedUserId: text("assigned_user_id").references(() => users.id),
  assignedTeam: text("assigned_team", { enum: taskTeamValues }).notNull(),
  priority: text("priority", { enum: priorityValues }).notNull(),
  status: text("status", { enum: taskStatusValues }).notNull(),
  instructions: text("instructions").notNull().default(""),
  evidencePlaceholder: integer("evidence_placeholder", { mode: "boolean" })
    .notNull()
    .default(false),
  dueDate: text("due_date").notNull(),
  dueTime: text("due_time").notNull(),
  relatedIssueId: text("related_issue_id").references(() => issues.id),
  relatedInspectionId: text("related_inspection_id").references(
    () => inspections.id,
  ),
  createdByUserId: text("created_by_user_id").references(() => users.id),
  originType: text("origin_type", { enum: originTypeValues })
    .notNull()
    .default("human"),
  ...timestamps,
});

export const checkoutStatusValues = [
  "Pending",
  "In Progress",
  "Ready for Inspection",
  "Completed",
  "Improper Checkout",
] as const;
export type CheckoutStatus = (typeof checkoutStatusValues)[number];

export const checkoutReviewStatusValues = [
  "Not Started",
  "In Review",
  "Approved",
  "Flagged",
] as const;
export type CheckoutReviewStatus = (typeof checkoutReviewStatusValues)[number];

export const checkoutKeyStatusValues = [
  "Not Returned",
  "Returned",
  "Lost / Reported",
] as const;
export type CheckoutKeyStatus = (typeof checkoutKeyStatusValues)[number];

export const checkoutHandoffStatusValues = [
  "Not Started",
  "Scheduled",
  "In Progress",
  "Complete",
] as const;
export type CheckoutHandoffStatus = (typeof checkoutHandoffStatusValues)[number];

// Operational checkout status only — deliberately no resident identity,
// booking, or occupancy fields (see docs/ENGINEERING_GUIDELINES.md). Every field here describes
// the unit/room's turn condition, not who moved out of it.
export const checkoutRecords = sqliteTable("checkout_records", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25) -- no .references() here; see the
  // note on `inspections` (SQLite disallows ALTER TABLE ADD COLUMN with
  // both a REFERENCES clause and a non-NULL default).
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  buildingId: text("building_id")
    .notNull()
    .references(() => buildings.id),
  unitRoomId: text("unit_room_id")
    .notNull()
    .references(() => unitRooms.id),
  spaceName: text("space_name"),
  status: text("status", { enum: checkoutStatusValues })
    .notNull()
    .default("Pending"),
  raReviewStatus: text("ra_review_status", {
    enum: checkoutReviewStatusValues,
  })
    .notNull()
    .default("Not Started"),
  keyStatus: text("key_status", { enum: checkoutKeyStatusValues })
    .notNull()
    .default("Not Returned"),
  trashPresent: integer("trash_present", { mode: "boolean" })
    .notNull()
    .default(false),
  damageNoted: integer("damage_noted", { mode: "boolean" })
    .notNull()
    .default(false),
  furnitureConcern: integer("furniture_concern", { mode: "boolean" })
    .notNull()
    .default(false),
  followUpNeeded: integer("follow_up_needed", { mode: "boolean" })
    .notNull()
    .default(false),
  inspectionHandoffStatus: text("inspection_handoff_status", {
    enum: checkoutHandoffStatusValues,
  })
    .notNull()
    .default("Not Started"),
  notes: text("notes").notNull().default(""),
  relatedInspectionId: text("related_inspection_id").references(
    () => inspections.id,
  ),
  checkoutDate: text("checkout_date").notNull(),
  loggedByUserId: text("logged_by_user_id").references(() => users.id),
  originType: text("origin_type", { enum: originTypeValues })
    .notNull()
    .default("human"),
  ...timestamps,
});

export const vendorCategoryValues = [
  "Maintenance",
  "Paint",
  "Pest Control",
  "Cleaning",
  "Plumbing",
  "Furniture",
  "HVAC",
  "Electrical",
] as const;

export const vendorStatusValues = [
  "Available",
  "Scheduled",
  "Delayed",
  "Needs Follow-up",
] as const;

export const vendors = sqliteTable("vendors", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25) -- no .references() here; see the
  // note on `inspections` (SQLite disallows ALTER TABLE ADD COLUMN with
  // both a REFERENCES clause and a non-NULL default).
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  name: text("name").notNull(),
  category: text("category", { enum: vendorCategoryValues }).notNull(),
  status: text("status", { enum: vendorStatusValues }).notNull(),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  nextWindow: text("next_window"),
  ...timestamps,
});

// "Rework Required" added in Phase 3B -- the pre-existing five states had
// no way to represent "the vendor did the work, but it failed and needs to
// be redone," which the founder's simulation scenarios explicitly need
// (mark failed/rework-required is one of the five required lifecycle
// transitions). Deliberately the only new state added, to keep this
// bounded rather than designing a full SLA/rework-tracking system.
export const workOrderStatusValues = [
  "Requested",
  "Scheduled",
  "In Progress",
  "Rework Required",
  "Completed",
  "Cancelled",
] as const;

export const workOrders = sqliteTable("work_orders", {
  id: text("id").primaryKey(),
  // Organization ownership (Sprint 25) -- no .references() here; see the
  // note on `inspections` (SQLite disallows ALTER TABLE ADD COLUMN with
  // both a REFERENCES clause and a non-NULL default).
  organizationId: text("organization_id").notNull().default(ROOT_ORGANIZATION_ID),
  vendorId: text("vendor_id")
    .notNull()
    .references(() => vendors.id),
  issueId: text("issue_id").references(() => issues.id),
  taskId: text("task_id").references(() => tasks.id),
  buildingId: text("building_id").references(() => buildings.id),
  status: text("status", { enum: workOrderStatusValues }).notNull(),
  priority: text("priority", { enum: priorityValues }).notNull(),
  dueDate: text("due_date"),
  originType: text("origin_type", { enum: originTypeValues })
    .notNull()
    .default("human"),
  ...timestamps,
});

// --- Audit, attachments, imports ---------------------------------------------
// Generic/polymorphic by design so every mutable entity above shares one
// audit trail and one attachment model instead of per-entity duplicates.

export const auditableEntityTypeValues = [
  "inspection",
  "inspection_item",
  "issue",
  "task",
  "work_order",
  "unit_room",
  "building",
  "vendor",
  "checkout",
] as const;
export type AuditableEntityType = (typeof auditableEntityTypeValues)[number];

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", {
    enum: auditableEntityTypeValues,
  }).notNull(),
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(),
  actorUserId: text("actor_user_id").references(() => users.id),
  originType: text("origin_type", { enum: originTypeValues }).notNull(),
  summary: text("summary").notNull(),
  // JSON-encoded { field: { before, after } } — nullable for create/seed events.
  diff: text("diff"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  entityType: text("entity_type", {
    enum: auditableEntityTypeValues,
  }).notNull(),
  entityId: text("entity_id").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type"),
  sizeBytes: integer("size_bytes"),
  // Real local-disk file storage (see lib/actions/attachments.ts and
  // app/api/attachments/[attachmentId]/route.ts, UPLOADS_DIR-backed) since
  // Batch 4/7. This column stores the path/URL to that stored file, not a
  // placeholder.
  url: text("url"),
  uploadedByUserId: text("uploaded_by_user_id").references(() => users.id),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

export const importBatchStatusValues = [
  "pending",
  "completed",
  "failed",
] as const;

export const importBatches = sqliteTable("import_batches", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  status: text("status", { enum: importBatchStatusValues }).notNull(),
  recordCount: integer("record_count").notNull().default(0),
  notes: text("notes"),
  createdByUserId: text("created_by_user_id").references(() => users.id),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// --- Pilot feedback -----------------------------------------------------
// Standalone table, not part of the auditable-entity model above — pilot
// feedback isn't an operational record with a lifecycle, it's a one-way
// note from a tester. Kept intentionally small per docs/ENGINEERING_GUIDELINES.md's "keep it
// simple" guidance for this batch.

export const feedbackCategoryValues = [
  "Bug",
  "Confusing",
  "Suggestion",
  "Praise",
  "Other",
] as const;
export type FeedbackCategory = (typeof feedbackCategoryValues)[number];

export const feedback = sqliteTable("feedback", {
  id: text("id").primaryKey(),
  submittedByUserId: text("submitted_by_user_id").references(() => users.id),
  // Snapshot of the role label at submission time so the entry stays
  // readable even if the underlying account/role assignment changes later.
  roleLabel: text("role_label").notNull(),
  category: text("category", { enum: feedbackCategoryValues }).notNull(),
  page: text("page"),
  message: text("message").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// --- Simulation clock (Phase 3A) -----------------------------------------
// A single-row table holding the simulation's current virtual "now" and its
// reset baseline. Exists in every database via the shared migrations (the
// same convention already used by pillVersions/roleConfigurations), but is
// only ever populated/read in the physically separate db/simulation.db --
// see lib/clock.ts and lib/simulation/db.ts. Bayview's real database never
// gets a row inserted here; OperationalClock's production implementation
// reads the real system clock directly and never touches this table.

export const simulationClock = sqliteTable("simulation_clock", {
  id: text("id").primaryKey(),
  currentInstant: text("current_instant").notNull(),
  baselineInstant: text("baseline_instant").notNull(),
  ...timestamps,
});
