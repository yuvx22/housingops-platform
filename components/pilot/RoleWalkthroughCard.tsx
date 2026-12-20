import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import GlassCard from "@/components/ui/GlassCard";
import StatusPill from "@/components/ui/StatusPill";

export type WalkthroughStep = {
  label: string;
  href?: string;
};

type RoleWalkthroughCardProps = {
  icon: LucideIcon;
  role: string;
  summary: string;
  steps: WalkthroughStep[];
  footer?: ReactNode;
};

export default function RoleWalkthroughCard({
  icon: Icon,
  role,
  summary,
  steps,
  footer,
}: RoleWalkthroughCardProps) {
  return (
    <GlassCard glow="cyan" interactive={false} padding="p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
          <Icon size={18} />
        </div>
        <div>
          <p className="font-semibold text-slate-100">{role}</p>
          <p className="text-xs text-slate-500">{summary}</p>
        </div>
      </div>

      <ol className="mt-5 space-y-3">
        {steps.map((step, index) => (
          <li key={step.label} className="flex items-start gap-3">
            <StatusPill tone="cyan" className="mt-0.5 shrink-0 !px-2 !py-0.5">
              {index + 1}
            </StatusPill>
            {step.href ? (
              <Link href={step.href} className="text-sm text-slate-300 hover:text-cyan-300">
                {step.label}
              </Link>
            ) : (
              <span className="text-sm text-slate-300">{step.label}</span>
            )}
          </li>
        ))}
      </ol>

      {footer ? <div className="mt-5 border-t border-slate-800 pt-4">{footer}</div> : null}
    </GlassCard>
  );
}
