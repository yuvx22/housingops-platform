import { AlarmClock, FlaskConical } from "lucide-react";

import { getOperationalClock } from "@/lib/clock";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

// Prominent-but-tasteful environment indicator (Sprint 23, Section 4,
// extended to Simulation in Phase 3B): "it must be impossible for the
// founder to forget they are inside a synthetic demo/simulation." Renders
// nothing at all for Bayview (the default, expected state) -- only a
// generated environment needs a loud, unmissable marker, otherwise it only
// becomes clutter on every single page in the common case.
export default async function EnvironmentBanner({ descriptor }: { descriptor: EnvironmentDescriptor }) {
  if (descriptor.type === "blueprint-demo") {
    return (
      <div className="mb-6 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300">
        <FlaskConical size={16} className="shrink-0" />
        <span>
          DEMO ENVIRONMENT — {descriptor.displayName}
          <span className="ml-2 font-normal text-amber-300/80">
            Synthetic Blueprint data. Nothing here is Bayview Housing.
          </span>
        </span>
      </div>
    );
  }

  if (descriptor.type === "simulation") {
    const simulatedDate = getOperationalClock("simulation").today();
    return (
      <div className="mb-6 flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-sm font-semibold text-cyan-300">
        <AlarmClock size={16} className="shrink-0" />
        <span>
          SIMULATION — {descriptor.displayName} — simulated date {simulatedDate}
          <span className="ml-2 font-normal text-cyan-300/80">Nothing here is Bayview Housing.</span>
        </span>
      </div>
    );
  }

  return null;
}
