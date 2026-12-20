import { db } from "@/db";
import { roleKeys, roles, users, type RoleKey } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

import { ROOT_ORGANIZATION_ID } from "./inventory";

const roleLabels: Record<RoleKey, string> = {
  ra: "RA",
  operations: "Operations",
  supervisor: "Supervisor",
  admin: "Admin",
  vendor_coordinator: "Vendor Coordinator",
};

const roleDescriptions: Record<RoleKey, string> = {
  ra: "Runs inspections and logs issues from the field.",
  operations: "Coordinates day-to-day tasks and vendor work.",
  supervisor: "Oversees readiness across buildings and teams.",
  admin: "Manages inventory, accounts, and system configuration.",
  vendor_coordinator: "Schedules and tracks vendor work orders.",
};

// Local-development convenience default ONLY. Never treat this as a
// staging or production credential -- seedUsers() below refuses to use it
// whenever NODE_ENV=production, and requires a real per-role secret from
// the environment instead. See docs/security/ROUTE_AUTHENTICATION_FIX.md.
export const DEV_PASSWORD = "housingops-dev";

// Exported so the one-time rotation script (db/seed/rotate-credentials.ts)
// reuses the exact same mapping rather than duplicating it.
export const SEED_PASSWORD_ENV_VAR: Record<RoleKey, string> = {
  ra: "SEED_RA_PASSWORD",
  operations: "SEED_OPERATIONS_PASSWORD",
  supervisor: "SEED_SUPERVISOR_PASSWORD",
  admin: "SEED_ADMIN_PASSWORD",
  vendor_coordinator: "SEED_VENDOR_COORDINATOR_PASSWORD",
};

// In production, every seeded password must come from its own environment
// variable -- this function throws and fails the boot rather than ever
// falling back to DEV_PASSWORD in that environment. In any other
// environment (local dev, CI), DEV_PASSWORD remains the default so
// `npm run dev` / `npm run db:seed` keep working with zero setup.
function passwordForRole(key: RoleKey): string {
  if (process.env.NODE_ENV !== "production") {
    return DEV_PASSWORD;
  }

  const envVar = SEED_PASSWORD_ENV_VAR[key];
  const value = process.env[envVar];

  if (!value) {
    throw new Error(
      `Refusing to seed production users: ${envVar} is not set. ` +
        "Production seeding requires a real, unique password per role " +
        "supplied via environment variables -- it will never fall back to " +
        "the local-development default. Set all five SEED_*_PASSWORD " +
        "variables before deploying. See docs/security/ROUTE_AUTHENTICATION_FIX.md.",
    );
  }

  return value;
}

export function seedUsers() {
  db.transaction((tx) => {
    tx.delete(users).run();
    tx.delete(roles).run();

    tx.insert(roles)
      .values(
        roleKeys.map((key) => ({
          id: `role-${key}`,
          key,
          label: roleLabels[key],
          description: roleDescriptions[key],
        })),
      )
      .run();

    tx.insert(users)
      .values(
        roleKeys.map((key) => {
          const { hash, salt } = hashPassword(passwordForRole(key));

          return {
            id: `user-${key}`,
            organizationId: ROOT_ORGANIZATION_ID,
            roleId: `role-${key}`,
            name: `${roleLabels[key]} Demo`,
            email: `${key.replace("_", "-")}@housingops.dev`,
            passwordHash: hash,
            passwordSalt: salt,
          };
        }),
      )
      .run();
  });

  return { roleCount: roleKeys.length, userCount: roleKeys.length };
}
