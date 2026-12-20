import { eq } from "drizzle-orm";

import DevRoleSwitcher from "@/components/auth/DevRoleSwitcher";
import LoginForm from "@/components/auth/LoginForm";
import GlassCard from "@/components/ui/GlassCard";
import { db } from "@/db";
import { roles, users } from "@/db/schema";
import { DEV_PASSWORD } from "@/db/seed/users";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; redirectTo?: string }>;
};

const errorMessages: Record<string, string> = {
  "dev-account-not-found": "That dev account could not be found.",
  "dev-switcher-disabled": "The dev role switcher is disabled in production.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error, redirectTo } = await searchParams;
  const isDev = process.env.NODE_ENV !== "production";
  const devUsers = isDev
    ? db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          roleLabel: roles.label,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .all()
    : [];

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
      <div
        aria-hidden
        className="bg-command-grid pointer-events-none fixed inset-0 opacity-60"
      />

      <div className="relative w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 font-bold text-slate-950 shadow-[0_0_24px_-4px_rgba(34,211,238,0.6)]">
            H
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            Sign in to HousingOps
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Operations platform for university housing turn management.
          </p>
        </div>

        {error ? (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-sm text-red-200">
            {errorMessages[error] ?? "Something went wrong. Try again."}
          </p>
        ) : null}

        <GlassCard glow="cyan" interactive={false} padding="p-6">
          {/* redirectTo is untrusted, carried through only -- validated
              server-side in loginWithCredentials() before it's ever used. */}
          <LoginForm redirectTo={redirectTo} />
        </GlassCard>

        {isDev ? (
          <GlassCard glow="none" interactive={false} padding="p-6">
            <p className="text-sm font-medium text-slate-400">
              Dev role switcher
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Local development only — one-click sign-in for each seeded
              role. Shared password for all seeded accounts:{" "}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                {DEV_PASSWORD}
              </code>
            </p>
            <div className="mt-4">
              <DevRoleSwitcher users={devUsers} />
            </div>
          </GlassCard>
        ) : null}
      </div>
    </main>
  );
}
