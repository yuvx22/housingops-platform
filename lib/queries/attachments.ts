import { and, desc, eq } from "drizzle-orm";

import { db as bayviewDb } from "@/db";
import { attachments } from "@/db/schema";
import type { OperationalDb } from "@/lib/environment/operationalDb";
import type { AttachableEntityType } from "@/lib/actions/attachments";

export function getAttachmentsForEntity(
  entityType: AttachableEntityType,
  entityId: string,
  db: OperationalDb = bayviewDb,
) {
  return db
    .select()
    .from(attachments)
    .where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId)))
    .orderBy(desc(attachments.createdAt))
    .all();
}
