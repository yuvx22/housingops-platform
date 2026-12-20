import { db } from "@/db";
import { users } from "@/db/schema";

import { seedAll } from "./run";

// Run on every Render boot (`start:deploy`), after migrations, before
// `next start`. Unlike `db:seed` (unconditional — deletes and re-inserts
// every seed table), this only seeds when the `users` table is empty, so a
// normal restart/redeploy against an already-seeded persistent disk never
// wipes anything. It exists to make demo login self-healing: the very first
// boot against a fresh disk (migrated but empty, since `db:migrate` never
// inserts rows) seeds itself automatically instead of depending on a human
// remembering to run `npm run staging:seed` by hand in the Render Shell.
function ensureSeeded() {
  const existing = db.select({ id: users.id }).from(users).limit(1).all();

  if (existing.length > 0) {
    console.log("db:seed:if-empty — users table already has data, skipping seed.");
    return;
  }

  console.log("db:seed:if-empty — users table is empty, running full seed...");
  seedAll();
}

ensureSeeded();
