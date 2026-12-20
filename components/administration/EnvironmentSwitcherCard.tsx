"use client";

import { AlarmClock, FlaskConical, Globe2 } from "lucide-react";
import { useState, useTransition } from "react";

import { setActiveEnvironment } from "@/lib/actions/environment";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

type EnvironmentSwitcherCardProps = {
  activeEnvironment: EnvironmentDescriptor;
  availableEnvironments: EnvironmentDescriptor[];
};

// Sprint 24 founder-testing usability fix. The Sprint 23 environment
// switcher (components/auth/AccountPanel.tsx) is real, RBAC-correct, and
// already restricted to Admin/Supervisor via setActiveEnvironment's own
// requireEnvironmentViewer() check -- but it lives only as a small <select>
// tucked into the sidebar account card, and nothing on the Administration
// pages themselves (where Blueprint Lite actually generates a demo
// environment) ever surfaces it. This card is an additional, obvious
// presentation of that SAME already-authorized mechanism -- it introduces
// no new permission and no new server logic, and does not remove or change
// the sidebar control.
export default function EnvironmentSwitcherCard({
  activeEnvironment,
  availableEnvironments,
}: EnvironmentSwitcherCardProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDemo = activeEnvironment.type === "blueprint-demo";
  const isSimulation = activeEnvironment.type === "simulation";
  const otherEnvironments = availableEnvironments.filter((env) => env.id !== activeEnvironment.id);

  function switchTo(environmentId: string) {
    setError(null);
    startTransition(async () => {
      const result = await setActiveEnvironment(environmentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Every operational page reads the active environment at render time
      // (see AccountPanel's identical reload) -- a full reload is the
      // simplest way to guarantee every already-rendered page reflects the
      // switch, not just this card.
      window.location.reload();
    });
  }

  return (
    <div
      className={`rounded-xl border p-4 ${
        isDemo
          ? "border-amber-500/40 bg-amber-500/10"
          : isSimulation
            ? "border-cyan-500/40 bg-cyan-500/10"
            : "border-slate-800 bg-slate-950"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isDemo ? (
            <FlaskConical size={16} className="shrink-0 text-amber-300" aria-hidden="true" />
          ) : isSimulation ? (
            <AlarmClock size={16} className="shrink-0 text-cyan-300" aria-hidden="true" />
          ) : (
            <Globe2 size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
          )}
          <p
            className={`text-sm font-semibold ${
              isDemo ? "text-amber-300" : isSimulation ? "text-cyan-300" : "text-slate-200"
            }`}
          >
            Environment: {activeEnvironment.displayName}
            {isDemo ? " — DEMO" : isSimulation ? " — SIMULATION" : ""}
          </p>
        </div>

        {otherEnvironments.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {otherEnvironments.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => switchTo(env.id)}
                disabled={isPending}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending
                  ? "Switching…"
                  : `Switch to ${env.displayName}${env.type === "blueprint-demo" ? " — DEMO" : env.type === "simulation" ? " — SIMULATION" : ""}`}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {isDemo ? (
        <p className="mt-2 text-xs text-amber-300/80">
          You are viewing synthetic Blueprint demo data. Nothing here is Bayview Housing.
        </p>
      ) : isSimulation ? (
        <p className="mt-2 text-xs text-cyan-300/80">
          You are operating the Simulation State University on a simulated clock. Nothing here is Bayview Housing.
        </p>
      ) : availableEnvironments.length <= 1 ? (
        <p className="mt-2 text-xs text-slate-500">
          No demo or simulation environment exists yet. Generate one from Blueprint Lite, or run `npm run
          simulation:reset` locally, to test with synthetic data.
        </p>
      ) : null}

      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}
