import { eq } from "drizzle-orm";

import { db } from "@/db";
import { roleKeys, users, type RoleKey } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

import { SEED_PASSWORD_ENV_VAR } from "./users";

// One-time credential rotation for ALREADY-SEEDED users (Batch 17).
//
// This is intentionally never invoked by `start:deploy` or any other
// automatic boot path -- run it by hand, once, when you actually need to
// rotate. It exists because `db:seed:if-empty` only seeds when the `users`
// table is empty (see db/seed/ensure.ts): on an already-seeded disk,
// editing db/seed/users.ts and redeploying does NOT change the live
// password hashes. This script does that instead, directly and narrowly.
//
// What it does NOT do: delete or recreate any user row, touch any
// operational table, or print/log a password value anywhere.
function emailForRole(key: RoleKey): string {
  return `${key.replace("_", "-")}@housingops.dev`;
}

function rotateCredentials() {
  const results: { role: RoleKey; email: string; updated: boolean }[] = [];

  for (const key of roleKeys) {
    const envVar = SEED_PASSWORD_ENV_VAR[key];
    const newPassword = process.env[envVar];

    if (!newPassword) {
      throw new Error(
        `Refusing to rotate credentials: ${envVar} is not set. ` +
          "All five SEED_*_PASSWORD variables must be set before running " +
          "this script -- it will not partially rotate some roles and " +
          "silently skip others.",
      );
    }

    const email = emailForRole(key);
    const { hash, salt } = hashPassword(newPassword);

    const updated = db
      .update(users)
      .set({ passwordHash: hash, passwordSalt: salt })
      .where(eq(users.email, email))
      .run();

    results.push({
      role: key,
      email,
      // better-sqlite3's RunResult exposes `changes` -- 0 means no row
      // matched this email, which is worth surfacing rather than hiding.
      updated: (updated as unknown as { changes: number }).changes > 0,
    });
  }

  return results;
}

const results = rotateCredentials();

console.log("db:rotate-credentials — rotation complete. No password values are ever printed.");
for (const { role, email, updated } of results) {
  console.log(`  ${role} (${email}): ${updated ? "rotated" : "NO MATCHING USER FOUND"}`);
}

if (results.some((r) => !r.updated)) {
  console.warn(
    "One or more roles had no matching seeded user -- verify the target " +
      "database actually has the expected seeded accounts before trusting " +
      "this rotation.",
  );
}
