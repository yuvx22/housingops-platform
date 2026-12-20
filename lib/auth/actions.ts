"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { db } from "@/db";
import { roles, users } from "@/db/schema";

import { verifyPassword } from "./password";
import { createSession, deleteSession } from "./session";

export type LoginState = { error: string } | undefined;

// Validates an untrusted redirectTo value at the one point it's ever
// trusted -- immediately before use. Proxy only preserves this value when
// it redirects to /login; it never validates it. A visitor can also hand-
// craft `/login?redirectTo=...` directly, so this check has to hold on its
// own regardless of where the value came from.
function safeRedirectTarget(raw: FormDataEntryValue | null): string {
  const value = typeof raw === "string" ? raw : "";

  if (
    value.length > 0 &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("://") &&
    value !== "/login" &&
    !value.startsWith("/login?") &&
    !value.startsWith("/login/")
  ) {
    return value;
  }

  return "/";
}

function findUserByField(field: "email" | "id", value: string) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      passwordHash: users.passwordHash,
      passwordSalt: users.passwordSalt,
      roleKey: roles.key,
      active: users.active,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(field === "email" ? users.email : users.id, value))
    .get();
}

export async function loginWithCredentials(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const user = findUserByField("email", email);

  if (!user || !user.active) {
    return { error: "Invalid email or password." };
  }

  const valid = verifyPassword(password, user.passwordHash, user.passwordSalt);
  if (!valid) {
    return { error: "Invalid email or password." };
  }

  await createSession({ userId: user.id, roleKey: user.roleKey, name: user.name });
  redirect(safeRedirectTarget(formData.get("redirectTo")));
}

export async function loginAsDevUser(userId: string): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    redirect("/login?error=dev-switcher-disabled");
  }

  const user = findUserByField("id", userId);
  if (!user || !user.active) {
    redirect("/login?error=dev-account-not-found");
  }

  await createSession({ userId: user.id, roleKey: user.roleKey, name: user.name });
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
