"use server";

import crypto from "node:crypto";

import { compileBlueprint } from "@/lib/blueprint/compiler";
import { openDemoDb, resetDemoDb } from "@/lib/blueprint/demoDb";
import { buildBlueprint } from "@/lib/blueprint/build";
import { hasBlockingErrors, type Finding } from "@/lib/blueprint/findings";
import { buildGenerationPlan, type GenerationPlan } from "@/lib/blueprint/generationPlan";
import { parseBlueprintWorkbook } from "@/lib/blueprint/parser";
import { canManageDemoEnvironment, isDemoGenerationAllowedInThisEnvironment } from "@/lib/blueprint/authorization";
import type { Blueprint } from "@/lib/blueprint/types";
import { getCurrentUser } from "@/lib/auth/dal";
import { getRolePermissions } from "@/lib/auth/permissions";

// This is a "use server" export, reachable directly by any authenticated
// client regardless of whether /administration/blueprint's own page-level
// gate ever rendered the calling component for them -- it must not rely on
// that page gate alone (same reasoning as loadAdminBuildingDetail in
// lib/actions/inventory-admin.ts).
//
// Analysis/preview never writes anything, so it stays on this existing
// Administration viewer policy (Supervisor + Admin) -- unchanged.
async function requireAdministrationViewer() {
  const user = await getCurrentUser();
  if (!user) return { ok: false } as const;
  if (!getRolePermissions(user.roleKey)?.canAccessAdministration) return { ok: false } as const;
  return { ok: true, user } as const;
}

// Generate/Reset are mutations (they create/destroy rows, even though only
// in the isolated demo database), and canAccessAdministration alone is too
// permissive for them since it also admits Supervisor -- see
// lib/blueprint/authorization.ts for the policy and why.
async function requireDemoEnvironmentManager() {
  const user = await getCurrentUser();
  if (!user) return { ok: false } as const;
  if (!canManageDemoEnvironment(user.roleKey)) return { ok: false } as const;
  return { ok: true, user } as const;
}

// Blueprint Lite's preview is internal/developer-facing tooling (Sprint 22,
// Section 8), not a production upload feature. An analyzed workbook is held
// in this server process's memory only, keyed by a short-lived token, so
// the Upload -> Validate -> Preview -> Dry Run -> Generate flow (Section 9)
// can act on the SAME already-parsed Blueprint across several requests
// without ever writing to a database before the founder explicitly clicks
// Generate. This assumes a single long-running server process, true of this
// app's current single-instance Render deployment; a horizontally-scaled
// deployment would need a shared store instead.
type AnalyzedEntry = { blueprint: Blueprint; findings: Finding[]; expiresAt: number };
const analyzedBlueprints = new Map<string, AnalyzedEntry>();
const ANALYSIS_TTL_MS = 30 * 60 * 1000;

function sweepExpiredAnalyses(): void {
  const now = Date.now();
  for (const [token, entry] of analyzedBlueprints) {
    if (entry.expiresAt < now) analyzedBlueprints.delete(token);
  }
}

// Untrusted-input hardening (Section 14): bound file size well above any
// realistic Blueprint workbook (~tens of KB) but far below anything that
// could meaningfully strain the server, and only accept the .xlsx
// extension -- the workbook is never written to disk (parsed directly from
// an in-memory buffer), so there is no path/file-handling surface at all.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type AnalyzeBlueprintResult =
  | { ok: true; token: string; blueprint: Blueprint; findings: Finding[]; plan: GenerationPlan }
  | { ok: false; error: string };

export async function analyzeBlueprintWorkbook(formData: FormData): Promise<AnalyzeBlueprintResult> {
  const auth = await requireAdministrationViewer();
  if (!auth.ok) return { ok: false, error: "Not authorized." };

  const file = formData.get("workbook");
  if (!(file instanceof File)) return { ok: false, error: "No workbook file was provided." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { ok: false, error: "Only .xlsx files are accepted." };
  if (file.size === 0) return { ok: false, error: "The uploaded file is empty." };
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `File is too large (max ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB).` };
  }

  let buffer: Buffer;
  try {
    buffer = Buffer.from(await file.arrayBuffer());
  } catch {
    return { ok: false, error: "Could not read the uploaded file." };
  }

  let blueprint: Blueprint;
  let findings: Finding[];
  try {
    const parsed = await parseBlueprintWorkbook(buffer, file.name);
    const built = buildBlueprint(parsed);
    blueprint = built.blueprint;
    findings = built.findings;
  } catch {
    // Untrusted input (Section 14) -- never surface a raw parser/library
    // exception (or a stack trace) to the client, only a safe, generic
    // message. A malformed/corrupt/hostile .xlsx should produce a finding
    // or this fallback, never a server crash.
    return {
      ok: false,
      error: "This file could not be read as a HousingOps Blueprint workbook. Confirm it is a valid, unmodified .xlsx export of the template.",
    };
  }

  sweepExpiredAnalyses();
  const token = crypto.randomUUID();
  analyzedBlueprints.set(token, { blueprint, findings, expiresAt: Date.now() + ANALYSIS_TTL_MS });

  const plan = buildGenerationPlan(blueprint);
  return { ok: true, token, blueprint, findings, plan };
}

export type GenerateDemoEnvironmentResult =
  | { ok: true; organizationId: string; plan: GenerationPlan }
  | { ok: false; error: string };

// The ONLY action in this file that writes anything, and only to the
// isolated demo database (lib/blueprint/demoDb.ts) -- never the app's real
// DATABASE_URL. Refuses outright if the analyzed Blueprint still has
// unresolved ERROR-level findings (Section 6). Restricted to Admin (see
// requireDemoEnvironmentManager above) and to non-production environments
// unless explicitly enabled (see isDemoGenerationAllowedInThisEnvironment).
export async function generateDemoEnvironment(token: string): Promise<GenerateDemoEnvironmentResult> {
  const auth = await requireDemoEnvironmentManager();
  if (!auth.ok) return { ok: false, error: "Not authorized." };
  if (!isDemoGenerationAllowedInThisEnvironment()) {
    return { ok: false, error: "Blueprint demo generation is disabled in this environment." };
  }

  sweepExpiredAnalyses();
  const entry = analyzedBlueprints.get(token);
  if (!entry) return { ok: false, error: "This analysis has expired or was never created. Re-upload the workbook and try again." };
  if (hasBlockingErrors(entry.findings)) {
    return { ok: false, error: "Refusing to generate: unresolved ERROR-level findings remain in this Blueprint." };
  }

  try {
    const db = openDemoDb();
    const result = compileBlueprint(entry.blueprint, entry.findings, db);
    return { ok: true, organizationId: result.organizationId, plan: result.plan };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Demo generation failed." };
  }
}

// Restricted the same way as generateDemoEnvironment above -- Admin-only,
// and disabled in production unless explicitly enabled.
export async function resetDemoEnvironment(): Promise<{ ok: true } | { ok: false; error: string }> {
  const auth = await requireDemoEnvironmentManager();
  if (!auth.ok) return { ok: false, error: "Not authorized." };
  if (!isDemoGenerationAllowedInThisEnvironment()) {
    return { ok: false, error: "Blueprint demo generation is disabled in this environment." };
  }

  try {
    resetDemoDb();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Reset failed." };
  }
}
