"use client";

import { AlarmClock, FlaskConical, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { logout } from "@/lib/auth/actions";
import { setActiveEnvironment } from "@/lib/actions/environment";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

type CurrentUser = { name: string; roleLabel: string } | null;

type MeResponse = {
  user: CurrentUser;
  // Absent entirely (not null) on the signed-out response -- /api/me
  // returns exactly { user: null } when there's no session (a pre-existing
  // contract, e2e/smoke.spec.ts), since a signed-out visitor has no session
  // to attach environment info to.
  environment?: EnvironmentDescriptor | null;
  availableEnvironments?: EnvironmentDescriptor[];
  simulatedDate?: string;
};

// The internal/developer-oriented environment switcher (Sprint 23, Section
// 4) lives here rather than as a separate page -- this panel is already
// the one place every signed-in user sees on every single page, which is
// exactly the "impossible to forget which environment you're in" property
// Section 4 asks for. Switching itself is restricted to whoever
// listEnvironmentsForSwitcher/setActiveEnvironment (Admin + Supervisor,
// same bar as Blueprint preview) actually authorizes -- this component
// only renders the control when the server already told it
// availableEnvironments is non-empty for this user.
export default function AccountPanel() {
  const [currentUser, setCurrentUser] = useState<CurrentUser>(null);
  const [environment, setEnvironment] = useState<EnvironmentDescriptor | null>(null);
  const [availableEnvironments, setAvailableEnvironments] = useState<EnvironmentDescriptor[]>([]);
  const [simulatedDate, setSimulatedDate] = useState<string | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  function refresh() {
    return fetch("/api/me")
      .then((response) => response.json())
      .then((data: MeResponse) => {
        setCurrentUser(data.user);
        setEnvironment(data.environment ?? null);
        setAvailableEnvironments(data.availableEnvironments ?? []);
        setSimulatedDate(data.simulatedDate);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }

  useEffect(() => {
    refresh();
  }, []);

  function handleEnvironmentChange(environmentId: string) {
    startTransition(async () => {
      const result = await setActiveEnvironment(environmentId);
      if (result.ok) {
        await refresh();
        window.location.reload();
      }
    });
  }

  if (!loaded) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
        <div className="h-3 w-24 animate-pulse rounded bg-slate-800" />
        <div className="mt-2 h-2.5 w-32 animate-pulse rounded bg-slate-800" />
      </div>
    );
  }

  if (currentUser) {
    return (
      <div className="space-y-3">
        {environment?.type === "blueprint-demo" && (
          <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300">
            <FlaskConical size={12} className="shrink-0" />
            DEMO: {environment.displayName}
          </div>
        )}

        {environment?.type === "simulation" && (
          <div className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300">
            <AlarmClock size={12} className="shrink-0" />
            SIMULATION: {environment.displayName}
            {simulatedDate ? ` — ${simulatedDate}` : ""}
          </div>
        )}

        {availableEnvironments.length > 1 && (
          <label className="block">
            <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Environment</span>
            <select
              value={environment?.id ?? ""}
              onChange={(event) => handleEnvironmentChange(event.target.value)}
              disabled={isPending}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none transition focus:border-cyan-500 disabled:opacity-50"
            >
              {availableEnvironments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.displayName}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="truncate text-sm font-medium">{currentUser.name}</p>
          <p className="mt-1 text-xs text-slate-500">
            {currentUser.roleLabel} / {environment?.displayName ?? "Bayview Housing"}
          </p>
          <form action={logout} className="mt-3">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-400 transition-colors duration-150 hover:border-red-500/30 hover:text-red-300"
            >
              <LogOut size={13} />
              Log out
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <p className="text-sm font-medium">Bayview Housing</p>
      <p className="mt-1 text-xs text-slate-500">
        Mock operations / verified inventory
      </p>
      <Link
        href="/login"
        className="mt-3 flex w-full items-center justify-center rounded-lg border border-cyan-500/40 px-3 py-2 text-xs font-medium text-cyan-300 transition-colors duration-150 hover:bg-cyan-500/10"
      >
        Sign in
      </Link>
    </div>
  );
}
