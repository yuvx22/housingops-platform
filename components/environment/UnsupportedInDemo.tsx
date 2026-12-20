import { FlaskConical } from "lucide-react";
import Link from "next/link";

import PageHeader from "@/components/PageHeader";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import EmptyState from "@/components/ui/EmptyState";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

// Shared honest-empty-state for modules a Blueprint demo environment
// doesn't support yet (Sprint 23, Section 13). Used at the PAGE level so
// the real Bayview-scoped query for that module is never even called
// while a demo environment is active -- leak-proof by construction, not by
// filtering results after the fact.
export default function UnsupportedInDemo({
  descriptor,
  moduleName,
  reason,
}: {
  descriptor: EnvironmentDescriptor;
  moduleName: string;
  // Override for a module that IS demo-scoped in principle (e.g.
  // inspections) but whose browsing/history UI isn't wired to the demo
  // environment yet -- a more precise message than the generic
  // "no demo-scoped records" wording below.
  reason?: string;
}) {
  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <EnvironmentBanner descriptor={descriptor} />

      <PageHeader
        eyebrow="University Housing Operations"
        title={moduleName}
        description={reason ?? `${moduleName} is not yet supported in the ${descriptor.displayName} demo environment.`}
      />

      <EmptyState
        icon={<FlaskConical size={22} />}
        title="No activity yet"
        description={reason ?? `${moduleName} has no demo-scoped records in this environment. This module still works normally in Bayview Housing.`}
        actions={
          <Link
            href="/"
            className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
          >
            Back to Dashboard
          </Link>
        }
      />
    </div>
  );
}
