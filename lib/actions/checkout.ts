"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type {
  CheckoutHandoffStatus,
  CheckoutKeyStatus,
  CheckoutReviewStatus,
  CheckoutStatus,
} from "@/data/checkout";
import {
  auditLogs,
  checkoutHandoffStatusValues,
  checkoutKeyStatusValues,
  checkoutRecords,
  checkoutReviewStatusValues,
  checkoutStatusValues,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";
import { getActiveRepository } from "@/lib/environment/resolve";
import { withOperationalContext, type OperationalDb } from "@/lib/environment/operationalDb";
import { resolveRequiredUnitSelection } from "@/lib/queries/operationalUnitContext";

export type CreateCheckoutInput = {
  buildingId: string;
  unitId: string;
  space: string;
  checkoutDate: string;
  keyStatus: CheckoutKeyStatus | "";
  trashPresent: boolean;
  damageNoted: boolean;
  furnitureConcern: boolean;
  followUpNeeded: boolean;
  notes: string;
  sourceInspectionId?: string;
};

export type ActionResult = { error: string } | { success: true; checkoutId: string };

// `actorUserId` is null for a Simulation write -- the person driving the
// browser is a real Bayview account (there is no separate simulation
// login; see lib/actions/inspections.ts's saveInspectionToSimulation for
// the identical reasoning), which has no matching row in the simulation
// database's own `users` table. The human's name is still recorded in the
// summary text.
function logAudit(db: OperationalDb, entityId: string, action: string, actorUserId: string | null, summary: string) {
  db.insert(auditLogs)
    .values({
      id: `audit-${entityId}-${Date.now()}`,
      entityType: "checkout" as const,
      entityId,
      action,
      actorUserId,
      originType: "human",
      summary,
    })
    .run();
}

export async function createCheckoutRecord(input: CreateCheckoutInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to record a checkout." };
  }

  if (!getRolePermissions(user.roleKey)?.canCreateOperationalRecords) {
    return { error: `${user.roleLabel} accounts cannot record checkouts.` };
  }

  if (!input.keyStatus || !input.checkoutDate) {
    return { error: "Complete all required fields before submitting." };
  }

  const repository = await getActiveRepository();

  const result = await withOperationalContext(({ db, organizationId, environmentType }) => {
    const selection = resolveRequiredUnitSelection(environmentType, repository, input.buildingId, input.unitId);
    if (!selection) {
      return { error: "Select a valid location, building, and unit before submitting." };
    }

    const checkoutId = `checkout-${selection.unitId}-${Date.now()}`;
    const actorUserId = environmentType === "simulation" ? null : user.id;

    db.insert(checkoutRecords)
      .values({
        id: checkoutId,
        organizationId: organizationId,
        buildingId: selection.buildingId,
        unitRoomId: selection.unitId,
        spaceName: input.space || selection.defaultSpaceName,
        status: "Pending",
        raReviewStatus: "Not Started",
        keyStatus: input.keyStatus as CheckoutKeyStatus,
        trashPresent: input.trashPresent,
        damageNoted: input.damageNoted,
        furnitureConcern: input.furnitureConcern,
        followUpNeeded: input.followUpNeeded,
        inspectionHandoffStatus: "Not Started",
        notes: input.notes,
        relatedInspectionId: input.sourceInspectionId ?? null,
        checkoutDate: input.checkoutDate,
        loggedByUserId: actorUserId,
        originType: "human",
      })
      .run();

    logAudit(db, checkoutId, "created", actorUserId, `${user.name} logged a checkout for ${selection.unitIdentifier}.`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

function nextInCycle<T extends string>(values: readonly T[], current: T): T {
  const currentIndex = values.indexOf(current);
  return values[(currentIndex + 1) % values.length];
}

export async function advanceCheckoutStatus(checkoutId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    const nextStatus: CheckoutStatus = nextInCycle(checkoutStatusValues, checkout.status);
    db.update(checkoutRecords)
      .set({ status: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(checkoutRecords.id, checkoutId))
      .run();
    logAudit(db, checkoutId, "status_changed", environmentType === "simulation" ? null : user.id, `${user.name} changed checkout status to ${nextStatus}.`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function advanceRaReviewStatus(checkoutId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    const nextStatus: CheckoutReviewStatus = nextInCycle(checkoutReviewStatusValues, checkout.raReviewStatus);
    db.update(checkoutRecords)
      .set({ raReviewStatus: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(checkoutRecords.id, checkoutId))
      .run();
    logAudit(db, checkoutId, "ra_review_updated", environmentType === "simulation" ? null : user.id, `${user.name} set RA review status to ${nextStatus}.`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function advanceKeyStatus(checkoutId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    const nextStatus: CheckoutKeyStatus = nextInCycle(checkoutKeyStatusValues, checkout.keyStatus);
    db.update(checkoutRecords)
      .set({ keyStatus: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(checkoutRecords.id, checkoutId))
      .run();
    logAudit(db, checkoutId, "key_status_updated", environmentType === "simulation" ? null : user.id, `${user.name} set key/access status to ${nextStatus}.`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function advanceInspectionHandoffStatus(checkoutId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    const nextStatus: CheckoutHandoffStatus = nextInCycle(checkoutHandoffStatusValues, checkout.inspectionHandoffStatus);
    db.update(checkoutRecords)
      .set({ inspectionHandoffStatus: nextStatus, updatedAt: new Date().toISOString() })
      .where(eq(checkoutRecords.id, checkoutId))
      .run();
    logAudit(db, checkoutId, "inspection_handoff_updated", environmentType === "simulation" ? null : user.id, `${user.name} set inspection handoff status to ${nextStatus}.`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

type ToggleField = "trashPresent" | "damageNoted" | "furnitureConcern" | "followUpNeeded";

const toggleFieldLabel: Record<ToggleField, string> = {
  trashPresent: "trash present",
  damageNoted: "damage noted",
  furnitureConcern: "furniture concern",
  followUpNeeded: "follow-up needed",
};

async function toggleFinding(checkoutId: string, field: ToggleField): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    const nextValue = !checkout[field];
    db.update(checkoutRecords)
      .set({ [field]: nextValue, updatedAt: new Date().toISOString() })
      .where(eq(checkoutRecords.id, checkoutId))
      .run();
    logAudit(
      db,
      checkoutId,
      "finding_updated",
      environmentType === "simulation" ? null : user.id,
      `${user.name} marked ${toggleFieldLabel[field]} as ${nextValue ? "yes" : "no"}.`,
    );

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function toggleTrashPresent(checkoutId: string): Promise<ActionResult> {
  return toggleFinding(checkoutId, "trashPresent");
}

export async function toggleDamageNoted(checkoutId: string): Promise<ActionResult> {
  return toggleFinding(checkoutId, "damageNoted");
}

export async function toggleFurnitureConcern(checkoutId: string): Promise<ActionResult> {
  return toggleFinding(checkoutId, "furnitureConcern");
}

export async function toggleFollowUpNeeded(checkoutId: string): Promise<ActionResult> {
  return toggleFinding(checkoutId, "followUpNeeded");
}

export async function addCheckoutNote(checkoutId: string, note: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  if (!note.trim()) {
    return { error: "Note cannot be empty." };
  }

  const result = await withOperationalContext(({ db, environmentType }) => {
    const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
    if (!checkout) return { error: "Checkout record not found." };

    logAudit(db, checkoutId, "note_added", environmentType === "simulation" ? null : user.id, `${user.name}: ${note.trim()}`);

    return { success: true as const, checkoutId };
  });

  revalidatePath("/", "layout");

  return result;
}

export async function handoffCheckoutToInspection(checkoutId: string): Promise<{ error: string } | undefined> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to update this checkout." };

  const result = await withOperationalContext(
    ({ db, environmentType }): { ok: true; buildingId: string; unitId: string } | { ok: false; error: string } => {
      const checkout = db.select().from(checkoutRecords).where(eq(checkoutRecords.id, checkoutId)).get();
      if (!checkout) return { ok: false, error: "Checkout record not found." };

      db.update(checkoutRecords)
        .set({
          status: "Ready for Inspection",
          inspectionHandoffStatus: "Scheduled",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(checkoutRecords.id, checkoutId))
        .run();
      logAudit(db, checkoutId, "inspection_handoff_requested", environmentType === "simulation" ? null : user.id, `${user.name} handed this checkout off for inspection.`);

      return { ok: true, buildingId: checkout.buildingId, unitId: checkout.unitRoomId };
    },
  );

  revalidatePath("/", "layout");

  if (!("ok" in result) || !result.ok) {
    return { error: "error" in result ? result.error : "This module is not available in this environment." };
  }

  const params = new URLSearchParams({
    buildingId: result.buildingId,
    unitId: result.unitId,
  });

  redirect(`/inspections/new?${params.toString()}`);
}
