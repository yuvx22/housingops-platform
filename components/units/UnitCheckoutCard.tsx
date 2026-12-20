import Link from "next/link";

import FadeIn from "@/components/motion/FadeIn";
import StatusPill, { getCheckoutKeyStatusTone, getCheckoutStatusTone } from "@/components/ui/StatusPill";
import type { HousingCheckout } from "@/data/checkout";

type UnitCheckoutCardProps = {
  checkout: HousingCheckout;
  delay?: number;
};

export default function UnitCheckoutCard({ checkout, delay = 0 }: UnitCheckoutCardProps) {
  return (
    <FadeIn
      delay={delay}
      className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition-colors duration-150 hover:border-cyan-500/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">Checkout Record</p>
          <h3 className="mt-2 font-semibold tracking-tight text-slate-100">{checkout.checkoutDate}</h3>
        </div>

        <StatusPill tone={getCheckoutStatusTone(checkout.status)}>{checkout.status}</StatusPill>
      </div>

      <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">RA review</span>
          <span className="font-medium text-slate-200">{checkout.raReviewStatus}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Key / access</span>
          <StatusPill tone={getCheckoutKeyStatusTone(checkout.keyStatus)}>{checkout.keyStatus}</StatusPill>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Findings</span>
          <span className="font-medium text-slate-200">
            {checkout.trashPresent || checkout.damageNoted || checkout.furnitureConcern ? "Logged" : "None"}
          </span>
        </div>
      </div>

      <Link
        href={`/checkout/${checkout.id}`}
        className="mt-4 block w-full rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
      >
        View checkout
      </Link>
    </FadeIn>
  );
}
