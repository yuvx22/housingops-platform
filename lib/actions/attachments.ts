"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { attachments, auditLogs, inspectionItems, issues } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";

// Local filesystem storage, gitignored (see .gitignore) — mirrors the
// existing local-persistence pattern (db/local.db). No cloud storage
// credentials are configured anywhere in this project; swapping this for a
// real bucket later only touches this file, not any call site. UPLOADS_DIR
// lets a staging/production deployment point this at a mounted persistent
// volume without touching code; defaults to the same local path used in dev.
const STORAGE_ROOT =
  process.env.UPLOADS_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "uploads");

const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const extensionByMimeType: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

// The MIME-type allowlist above trusts the client-declared Content-Type,
// which a renamed/spoofed file can lie about. These checks confirm the
// file's actual bytes match the type it claims to be — a real magic-byte
// signature check, not another extension-based guess — before anything
// touches disk or the database.
const fileSignatureMatchers: Record<string, (buffer: Buffer) => boolean> = {
  "image/jpeg": (buffer) =>
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  "image/png": (buffer) =>
    buffer.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => buffer[index] === byte),
  "image/webp": (buffer) =>
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP",
  "application/pdf": (buffer) => buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-",
  // HEIC is an ISO-BMFF container: a 4-byte box size, then "ftyp", then a
  // 4-byte major brand. Real-world HEIC photos report a handful of brands
  // depending on capture device/software, so check against the known set
  // rather than a single exact brand.
  "image/heic": (buffer) => {
    if (buffer.length < 12 || buffer.toString("ascii", 4, 8) !== "ftyp") return false;
    const brand = buffer.toString("ascii", 8, 12);
    return ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"].includes(brand);
  },
};

function matchesFileSignature(mimeType: string, buffer: Buffer): boolean {
  return fileSignatureMatchers[mimeType]?.(buffer) ?? false;
}

export type AttachableEntityType = "issue" | "inspection_item";

export type UploadAttachmentResult = { error: string } | { success: true; attachmentId: string };

function isAttachableEntityType(value: FormDataEntryValue | null): value is AttachableEntityType {
  return value === "issue" || value === "inspection_item";
}

async function entityExists(entityType: AttachableEntityType, entityId: string) {
  if (entityType === "issue") {
    return Boolean(db.select({ id: issues.id }).from(issues).where(eq(issues.id, entityId)).get());
  }

  return Boolean(
    db.select({ id: inspectionItems.id }).from(inspectionItems).where(eq(inspectionItems.id, entityId)).get(),
  );
}

// Every field here (fileName, and any future AI caption) must describe the
// structural/condition state only — never who lives there or is pictured.
export async function uploadAttachment(formData: FormData): Promise<UploadAttachmentResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "You must be signed in to upload evidence." };
  }

  const entityType = formData.get("entityType");
  const entityId = formData.get("entityId");
  const file = formData.get("file");

  if (!isAttachableEntityType(entityType)) {
    return { error: "Unsupported attachment target." };
  }
  if (typeof entityId !== "string" || !entityId) {
    return { error: "Missing entity id." };
  }
  if (!(file instanceof File)) {
    return { error: "No file provided." };
  }
  if (file.size === 0) {
    return { error: "The selected file is empty." };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { error: "Files must be 10MB or smaller." };
  }

  const extension = extensionByMimeType[file.type];
  if (!extension) {
    return { error: "Only JPEG, PNG, WEBP, HEIC, or PDF files are supported." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, buffer)) {
    return { error: "This file's contents don't match its declared type. Please upload a real JPEG, PNG, WEBP, HEIC, or PDF file." };
  }

  if (!(await entityExists(entityType, entityId))) {
    return { error: "That record no longer exists." };
  }

  const attachmentId = `attachment-${randomUUID()}`;
  const storedFileName = `${attachmentId}${extension}`;

  await mkdir(STORAGE_ROOT, { recursive: true });
  await writeFile(path.join(STORAGE_ROOT, storedFileName), buffer);

  db.insert(attachments)
    .values({
      id: attachmentId,
      entityType,
      entityId,
      fileName: file.name || storedFileName,
      mimeType: file.type,
      sizeBytes: file.size,
      url: `/api/attachments/${attachmentId}`,
      uploadedByUserId: user.id,
    })
    .run();

  db.insert(auditLogs)
    .values({
      id: `audit-${entityType}-${entityId}-attachment-${Date.now()}`,
      entityType,
      entityId,
      action: "attachment_added",
      actorUserId: user.id,
      originType: "human",
      summary: `${user.name} attached evidence (${file.name || storedFileName}).`,
    })
    .run();

  return { success: true, attachmentId };
}
