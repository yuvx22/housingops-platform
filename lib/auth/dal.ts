import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { roles, users } from "@/db/schema";

import { getSessionPayload } from "./session";

export const getCurrentUser = cache(async () => {
  const session = await getSessionPayload();
  if (!session?.userId) return null;

  const result = db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      roleKey: roles.key,
      roleLabel: roles.label,
      active: users.active,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.id, session.userId))
    .get();

  if (!result || !result.active) return null;

  return result;
});
