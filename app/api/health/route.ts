import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";

// DB-backed: must run per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

// Unauthenticated by design — a deployment platform's health monitor hits this
// before a session exists. Returns process/database liveness and a seeded
// boolean (no emails, names, hashes, or row counts) only, never application
// data, so it's safe to leave open on a public staging URL.
export async function GET() {
  try {
    db.get(sql`select 1`);
    const seededUser = db.select({ id: users.id }).from(users).limit(1).all();
    return NextResponse.json({
      status: "ok",
      database: "ok",
      seeded: seededUser.length > 0,
    });
  } catch (cause) {
    console.error("Health check: database query failed", cause);
    return NextResponse.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
}
