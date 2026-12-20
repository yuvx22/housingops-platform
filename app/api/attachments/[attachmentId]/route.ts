import { eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { db } from "@/db";
import { attachments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";

// Must match lib/actions/attachments.ts's STORAGE_ROOT exactly — same env
// override so a deployment's mounted volume path stays consistent.
const STORAGE_ROOT =
  process.env.UPLOADS_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "uploads");

const extensionByMimeType: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

// DB-backed: must run per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ attachmentId: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { attachmentId } = await params;
  const attachment = db.select().from(attachments).where(eq(attachments.id, attachmentId)).get();
  if (!attachment) {
    return new Response("Not found", { status: 404 });
  }

  const extension = extensionByMimeType[attachment.mimeType ?? ""] ?? "";

  try {
    const buffer = await readFile(
      path.join(/*turbopackIgnore: true*/ STORAGE_ROOT, `${attachment.id}${extension}`),
    );
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": attachment.mimeType ?? "application/octet-stream",
        "Content-Disposition": `inline; filename="${encodeURIComponent(attachment.fileName)}"`,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  } catch {
    return new Response("File not found on disk", { status: 404 });
  }
}
