"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  getVerifiedInventoryBuildingById,
  getVerifiedInventoryUnitById,
} from "@/data/inventory-selection";
import { getInspectionTemplate, type InspectionItemResponse, type InspectionType } from "@/data/inspections";
import { db } from "@/db";
import { auditLogs, inspectionItems, inspections, ROOT_ORGANIZATION_ID, spaces } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { withDemoDb } from "@/lib/environment/demoConnection";
import { getActiveRepository } from "@/lib/environment/resolve";
import { withSimulationDb } from "@/lib/environment/simulationConnection";
import type { OperationalRepository } from "@/lib/environment/types";
import { deriveInspectionStatus } from "@/lib/inspection/statusDerivation";
import { SIMULATION_ORGANIZATION_ID } from "@/lib/simulation/university";

export type SaveInspectionInput = {
  existingInspectionId?: string;
  buildingId: string;
  unitId: string;
  inspectionType: InspectionType | "";
  inspectionDate: string;
  reinspectionOfId?: string;
  responses: Record<string, InspectionItemResponse>;
  finalize: boolean;
  // Set by the exception-only inspection flow (Sprint 24) once the RA has
  // confirmed every listed space was reviewed. Under that flow most items
  // are intentionally never "answered" (no exception found), so
  // answeredCount < totalItemCount is normal and expected, not a sign of an
  // incomplete inspection — this flag is the actual completion signal on
  // finalize, replacing the old "did every item get a response" heuristic.
  allSpacesReviewed?: boolean;
  // Template item IDs (e.g. "kitchen-cleanliness") whose response was
  // populated from an approved AI notes-assistant draft (see
  // components/inspections/AiNotesAssistant.tsx). Used only to write an
  // AI-origin audit log entry below — the human who saves this form is
  // always the one who actually persists the record.
  aiDraftAppliedItemIds?: string[];
};

export type SaveInspectionResult =
  | { error: string }
  | { success: true; inspectionId: string; status: string };

// The inspection template's space names ("Bedroom A", "Kitchen", "Room")
// come from data/inventory-selection.ts and are deliberately richer than the
// verified inventory's Space rows (bedroom letters + common spaces only).
// This is a best-effort link, not a guarantee — spaceName is always stored
// regardless of whether a real Space row matches.
function matchRealSpaceId(spaceName: string, realSpaceIdByLabel: Map<string, string>) {
  const bedroomMatch = spaceName.match(/^Bedroom ([A-D])$/);
  if (bedroomMatch) {
    return realSpaceIdByLabel.get(bedroomMatch[1]) ?? null;
  }

  if (spaceName === "Room") {
    return realSpaceIdByLabel.get("Room") ?? null;
  }

  return null;
}

export async function saveInspection(
  input: SaveInspectionInput,
): Promise<SaveInspectionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to save or submit an inspection." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot create or update inspections.` };
  }

  if (input.finalize && !input.inspectionType) {
    return { error: "Inspection type is required to submit." };
  }

  const repository = await getActiveRepository();
  if (repository.descriptor.type === "blueprint-demo") {
    return saveInspectionToDemo(input, user, repository);
  }
  if (repository.descriptor.type === "simulation") {
    return saveInspectionToSimulation(input, user, repository);
  }

  const building = getVerifiedInventoryBuildingById(input.buildingId);
  const unit = getVerifiedInventoryUnitById(building, input.unitId);
  if (!building || !unit) {
    return { error: "Select a valid location, building, and unit before saving." };
  }

  const template = getInspectionTemplate(unit);
  const realUnitSpaces = db.select().from(spaces).where(eq(spaces.unitRoomId, unit.id)).all();
  const realSpaceIdByLabel = new Map(realUnitSpaces.map((space) => [space.label, space.id]));

  const itemRows: (typeof inspectionItems.$inferInsert)[] = [];
  const aiOriginItemLabels: string[] = [];
  let totalItemCount = 0;

  for (const space of template) {
    const realSpaceId = matchRealSpaceId(space.name, realSpaceIdByLabel);

    for (const item of space.items) {
      totalItemCount += 1;
      const response = input.responses[item.id];
      if (!response || response.status === "") continue;

      if (input.aiDraftAppliedItemIds?.includes(item.id)) {
        aiOriginItemLabels.push(`${space.name} — ${item.label}`);
      }

      itemRows.push({
        id: `${input.existingInspectionId ?? "pending"}-${item.id}`,
        inspectionId: "pending",
        spaceId: realSpaceId,
        spaceName: space.name,
        label: item.label,
        status: response.status,
        issueCategory: response.issueCategory || null,
        priority: response.priority,
        moveInBlocker: response.moveInBlocker,
        notes: response.notes || null,
      });
    }
  }

  const answeredCount = itemRows.length;
  const anyBlocker = itemRows.some((item) => item.moveInBlocker);

  const status = deriveInspectionStatus(input.finalize, input.allSpacesReviewed, answeredCount, totalItemCount, anyBlocker);

  const inspectionId = input.existingInspectionId ?? `inspection-${unit.id}-${Date.now()}`;
  for (const item of itemRows) {
    item.id = `${inspectionId}-${item.id.split("-").slice(1).join("-")}`;
    item.inspectionId = inspectionId;
  }

  const isUpdate = Boolean(input.existingInspectionId);

  db.transaction((tx) => {
    if (isUpdate) {
      tx.update(inspections)
        .set({
          inspectionType: input.inspectionType || undefined,
          status,
          scheduledDate: input.inspectionDate || undefined,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(inspections.id, inspectionId))
        .run();
      tx.delete(inspectionItems).where(eq(inspectionItems.inspectionId, inspectionId)).run();
    } else {
      tx.insert(inspections)
        .values({
          id: inspectionId,
          organizationId: ROOT_ORGANIZATION_ID,
          buildingId: building.id,
          unitRoomId: unit.id,
          inspectionType: (input.inspectionType || "Initial Turn Inspection") as InspectionType,
          status,
          inspectorUserId: user.id,
          scheduledDate: input.inspectionDate || new Date().toISOString().slice(0, 10),
          reinspectionOfId: input.reinspectionOfId ?? null,
          originType: "human",
        })
        .run();
    }

    if (itemRows.length > 0) {
      tx.insert(inspectionItems).values(itemRows).run();
    }

    tx.insert(auditLogs)
      .values({
        id: `audit-${inspectionId}-${Date.now()}`,
        entityType: "inspection",
        entityId: inspectionId,
        action: !input.finalize ? "draft_saved" : isUpdate ? "submitted" : "created_and_submitted",
        actorUserId: user.id,
        originType: "human",
        summary: `${user.name} ${!input.finalize ? "saved a draft of" : "submitted"} a ${input.inspectionType || "(untyped)"} inspection for ${unit.identifier} (${answeredCount}/${totalItemCount} items answered).`,
      })
      .run();

    // AI drafts are never saved on their own — this entry exists only
    // because a human reviewed and applied the AI notes-assistant draft
    // before the save above happened. originType "ai" marks the content's
    // origin; actorUserId + createdAt record which human approved it and
    // when, per the Batch 5 work order's audit rule.
    if (aiOriginItemLabels.length > 0) {
      tx.insert(auditLogs)
        .values({
          id: `audit-${inspectionId}-ai-${Date.now()}`,
          entityType: "inspection",
          entityId: inspectionId,
          action: "ai_draft_applied",
          actorUserId: user.id,
          originType: "ai",
          summary: `${user.name} reviewed and approved ${aiOriginItemLabels.length} AI-drafted inspection item(s) for ${unit.identifier} before saving.`,
          diff: JSON.stringify({
            items: { before: "—", after: aiOriginItemLabels.join(", ") },
          }),
        })
        .run();
    }
  });

  revalidatePath("/", "layout");

  return { success: true, inspectionId, status };
}

// Demo environments have the full, identical Drizzle schema in their own
// isolated database file (Sprint 22) -- so an inspection actually run
// against a demo unit is really saved, really affects that unit's
// readiness, with zero risk of touching Bayview's data (a physically
// separate file, not a filtered query). Mirrors the Bayview path above:
// re-validates the building/unit/template server-side from the environment
// repository rather than trusting anything the client sent, and never
// evaluates client-submitted structure -- only status/notes/etc. values
// keyed by a server-known item id.
async function saveInspectionToDemo(
  input: SaveInspectionInput,
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
  repository: OperationalRepository,
): Promise<SaveInspectionResult> {
  const building = repository.getEnrichedBuildingById(input.buildingId);
  const unit = building ? repository.listEnrichedUnits(building).find((candidate) => candidate.id === input.unitId) : undefined;
  if (!building || !unit) {
    return { error: "Select a valid location, building, and unit before saving." };
  }

  const selection = repository.getInspectionSelectionTree().selectionsByUnitId[unit.id];
  if (!selection) {
    return { error: "This unit's inspection structure could not be found in the demo environment." };
  }

  // Sprint 25: the demo organization's own internal row id, NOT
  // ROOT_ORGANIZATION_ID (Bayview) and NOT descriptor.id (the
  // `demo-${code}` environment-routing id) -- reconstructed via the exact
  // same `org-${organizationKey}` convention lib/environment/demo/repository.ts
  // already uses everywhere it queries this org's own compiled rows. A demo
  // inspection must never be silently attributed to Bayview's organization.
  const demoOrganizationId = `org-${repository.descriptor.organizationKey}`;

  return withDemoDb((demoDb) => {
    const realUnitSpaces = demoDb.select().from(spaces).where(eq(spaces.unitRoomId, unit.id)).all();
    const realSpaceIdByRawLabel = new Map(realUnitSpaces.map((space) => [space.label, space.id]));

    const itemRows: (typeof inspectionItems.$inferInsert)[] = [];
    const aiOriginItemLabels: string[] = [];
    let totalItemCount = 0;

    for (const space of selection.spaces) {
      const realSpaceId = realSpaceIdByRawLabel.get(space.rawLabel) ?? null;

      for (const item of space.checklist) {
        totalItemCount += 1;
        const response = input.responses[item.id];
        if (!response || response.status === "") continue;

        if (input.aiDraftAppliedItemIds?.includes(item.id)) {
          aiOriginItemLabels.push(`${space.displayLabel} — ${item.label}`);
        }

        itemRows.push({
          id: `${input.existingInspectionId ?? "pending"}-${item.id}`,
          inspectionId: "pending",
          spaceId: realSpaceId,
          spaceName: space.displayLabel,
          label: item.label,
          status: response.status,
          issueCategory: response.issueCategory || null,
          priority: response.priority,
          moveInBlocker: response.moveInBlocker,
          notes: response.notes || null,
        });
      }
    }

    const answeredCount = itemRows.length;
    const anyBlocker = itemRows.some((item) => item.moveInBlocker);

    const status = deriveInspectionStatus(input.finalize, input.allSpacesReviewed, answeredCount, totalItemCount, anyBlocker);

    const inspectionId = input.existingInspectionId ?? `inspection-${unit.id}-${Date.now()}`;
    for (const item of itemRows) {
      item.id = `${inspectionId}-${item.id.split("-").slice(1).join("-")}`;
      item.inspectionId = inspectionId;
    }

    const isUpdate = Boolean(input.existingInspectionId);

    demoDb.transaction((tx) => {
      if (isUpdate) {
        tx.update(inspections)
          .set({
            inspectionType: input.inspectionType || undefined,
            status,
            scheduledDate: input.inspectionDate || undefined,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(inspections.id, inspectionId))
          .run();
        tx.delete(inspectionItems).where(eq(inspectionItems.inspectionId, inspectionId)).run();
      } else {
        tx.insert(inspections)
          .values({
            id: inspectionId,
            organizationId: demoOrganizationId,
            buildingId: building.id,
            unitRoomId: unit.id,
            inspectionType: (input.inspectionType || "Initial Turn Inspection") as InspectionType,
            status,
            inspectorUserId: null,
            scheduledDate: input.inspectionDate || new Date().toISOString().slice(0, 10),
            reinspectionOfId: input.reinspectionOfId ?? null,
            originType: "human",
          })
          .run();
      }

      if (itemRows.length > 0) {
        tx.insert(inspectionItems).values(itemRows).run();
      }

      tx.insert(auditLogs)
        .values({
          id: `audit-${inspectionId}-${Date.now()}`,
          entityType: "inspection",
          entityId: inspectionId,
          action: !input.finalize ? "draft_saved" : isUpdate ? "submitted" : "created_and_submitted",
          actorUserId: null,
          originType: "human",
          summary: `${user.name} ${!input.finalize ? "saved a draft of" : "submitted"} a ${input.inspectionType || "(untyped)"} inspection for ${unit.identifier} in the ${repository.descriptor.displayName} demo environment (${answeredCount}/${totalItemCount} items answered).`,
        })
        .run();

      if (aiOriginItemLabels.length > 0) {
        tx.insert(auditLogs)
          .values({
            id: `audit-${inspectionId}-ai-${Date.now()}`,
            entityType: "inspection",
            entityId: inspectionId,
            action: "ai_draft_applied",
            actorUserId: null,
            originType: "ai",
            summary: `${user.name} reviewed and approved ${aiOriginItemLabels.length} AI-drafted inspection item(s) for ${unit.identifier} before saving.`,
            diff: JSON.stringify({ items: { before: "—", after: aiOriginItemLabels.join(", ") } }),
          })
          .run();
      }
    });

    revalidatePath("/", "layout");

    return { success: true, inspectionId, status };
  }) ?? { error: "No demo environment is available right now. Generate one through Blueprint Lite locally." };
}

// Phase 3B fix for Blocker #1: the Bayview path above resolves
// building/unit via a hardcoded, in-memory lookup
// (data/inventory-selection.ts) against Bayview's real, fixed inventory
// -- structurally incapable of writing an inspection against any other
// organization, regardless of what database it's pointed at. This
// simulation path instead mirrors saveInspectionToDemo exactly: it
// re-validates building/unit/template server-side from the environment
// repository (which reads the Simulation State University's real,
// database-backed inventory), never trusts anything the client sent for
// structure, and writes only to the isolated simulation database --
// physically separate from both Bayview's db/local.db and the Blueprint
// demo's db/demo.db, so there is zero risk of cross-environment writes.
async function saveInspectionToSimulation(
  input: SaveInspectionInput,
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>,
  repository: OperationalRepository,
): Promise<SaveInspectionResult> {
  const building = repository.getEnrichedBuildingById(input.buildingId);
  const unit = building ? repository.listEnrichedUnits(building).find((candidate) => candidate.id === input.unitId) : undefined;
  if (!building || !unit) {
    return { error: "Select a valid location, building, and unit before saving." };
  }

  const selection = repository.getInspectionSelectionTree().selectionsByUnitId[unit.id];
  if (!selection) {
    return { error: "This unit's inspection structure could not be found in the simulation environment." };
  }

  return withSimulationDb((simulationDb) => {
    const realUnitSpaces = simulationDb.select().from(spaces).where(eq(spaces.unitRoomId, unit.id)).all();
    const realSpaceIdByRawLabel = new Map(realUnitSpaces.map((space) => [space.label, space.id]));

    const itemRows: (typeof inspectionItems.$inferInsert)[] = [];
    const aiOriginItemLabels: string[] = [];
    let totalItemCount = 0;

    for (const space of selection.spaces) {
      const realSpaceId = realSpaceIdByRawLabel.get(space.rawLabel) ?? null;

      for (const item of space.checklist) {
        totalItemCount += 1;
        const response = input.responses[item.id];
        if (!response || response.status === "") continue;

        if (input.aiDraftAppliedItemIds?.includes(item.id)) {
          aiOriginItemLabels.push(`${space.displayLabel} — ${item.label}`);
        }

        itemRows.push({
          id: `${input.existingInspectionId ?? "pending"}-${item.id}`,
          inspectionId: "pending",
          spaceId: realSpaceId,
          spaceName: space.displayLabel,
          label: item.label,
          status: response.status,
          issueCategory: response.issueCategory || null,
          priority: response.priority,
          moveInBlocker: response.moveInBlocker,
          notes: response.notes || null,
        });
      }
    }

    const answeredCount = itemRows.length;
    const anyBlocker = itemRows.some((item) => item.moveInBlocker);

    const status = deriveInspectionStatus(input.finalize, input.allSpacesReviewed, answeredCount, totalItemCount, anyBlocker);

    const inspectionId = input.existingInspectionId ?? `inspection-${unit.id}-${Date.now()}`;
    for (const item of itemRows) {
      item.id = `${inspectionId}-${item.id.split("-").slice(1).join("-")}`;
      item.inspectionId = inspectionId;
    }

    const isUpdate = Boolean(input.existingInspectionId);

    simulationDb.transaction((tx) => {
      if (isUpdate) {
        tx.update(inspections)
          .set({
            inspectionType: input.inspectionType || undefined,
            status,
            scheduledDate: input.inspectionDate || undefined,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(inspections.id, inspectionId))
          .run();
        tx.delete(inspectionItems).where(eq(inspectionItems.inspectionId, inspectionId)).run();
      } else {
        tx.insert(inspections)
          .values({
            id: inspectionId,
            organizationId: SIMULATION_ORGANIZATION_ID,
            buildingId: building.id,
            unitRoomId: unit.id,
            inspectionType: (input.inspectionType || "Initial Turn Inspection") as InspectionType,
            status,
            // No ROOT_ORGANIZATION_ID fallback, and no Bayview user id
            // stored here -- the acting person is whoever is signed in and
            // switched into simulation mode (a Bayview account; there is
            // no separate simulation login), which has no matching row in
            // this database's own `users` table. Mirrors
            // saveInspectionToDemo's identical inspectorUserId: null
            // precedent; the human's name is still recorded in the audit
            // summary text below for readability.
            inspectorUserId: null,
            scheduledDate: input.inspectionDate || new Date().toISOString().slice(0, 10),
            reinspectionOfId: input.reinspectionOfId ?? null,
            originType: "human",
          })
          .run();
      }

      if (itemRows.length > 0) {
        tx.insert(inspectionItems).values(itemRows).run();
      }

      tx.insert(auditLogs)
        .values({
          id: `audit-${inspectionId}-${Date.now()}`,
          entityType: "inspection",
          entityId: inspectionId,
          action: !input.finalize ? "draft_saved" : isUpdate ? "submitted" : "created_and_submitted",
          actorUserId: null,
          originType: "human",
          summary: `${user.name} ${!input.finalize ? "saved a draft of" : "submitted"} a ${input.inspectionType || "(untyped)"} inspection for ${unit.identifier} in the ${repository.descriptor.displayName} simulation environment (${answeredCount}/${totalItemCount} items answered).`,
        })
        .run();

      if (aiOriginItemLabels.length > 0) {
        tx.insert(auditLogs)
          .values({
            id: `audit-${inspectionId}-ai-${Date.now()}`,
            entityType: "inspection",
            entityId: inspectionId,
            action: "ai_draft_applied",
            actorUserId: null,
            originType: "ai",
            summary: `${user.name} reviewed and approved ${aiOriginItemLabels.length} AI-drafted inspection item(s) for ${unit.identifier} before saving.`,
            diff: JSON.stringify({ items: { before: "—", after: aiOriginItemLabels.join(", ") } }),
          })
          .run();
      }
    });

    revalidatePath("/", "layout");

    return { success: true, inspectionId, status };
  }) ?? { error: "No simulation environment is available right now. Run `npm run simulation:reset` locally first." };
}
