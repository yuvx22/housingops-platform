import Link from "next/link";

import GlassCard from "@/components/ui/GlassCard";
import StatusPill, {
  getCheckoutKeyStatusTone,
  getCheckoutStatusTone,
  getCheckoutReviewStatusTone,
} from "@/components/ui/StatusPill";
import type { HousingCheckout } from "@/data/checkout";

type CheckoutCardProps = {
  checkout: HousingCheckout;
  delay?: number;
};

export default function CheckoutCard({ checkout, delay = 0 }: CheckoutCardProps) {
  const hasFindings = checkout.trashPresent || checkout.damageNoted || checkout.furnitureConcern;

  return (
    <GlassCard delay={delay} padding="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
            Checkout Record
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
            {checkout.unitIdentifier}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {checkout.location} / {checkout.buildingName} / {checkout.roomOrSpace}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          <StatusPill tone={getCheckoutStatusTone(checkout.status)}>{checkout.status}</StatusPill>
          <StatusPill tone={getCheckoutReviewStatusTone(checkout.raReviewStatus)}>
            {checkout.raReviewStatus}
          </StatusPill>
        </div>
      </div>

      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Key / access</p>
          <p className="mt-1 font-medium text-slate-100">
            <StatusPill tone={getCheckoutKeyStatusTone(checkout.keyStatus)}>{checkout.keyStatus}</StatusPill>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Checkout date</p>
          <p className="mt-1 font-medium text-slate-100">{checkout.checkoutDate}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Inspection handoff</p>
          <p className="mt-1 font-medium text-slate-100">{checkout.inspectionHandoffStatus}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <p className="text-slate-500">Follow-up needed</p>
          <p className="mt-1 font-medium text-slate-100">{checkout.followUpNeeded ? "Yes" : "No"}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {checkout.trashPresent ? <StatusPill tone="amber">Trash present</StatusPill> : null}
          {checkout.damageNoted ? <StatusPill tone="red">Damage noted</StatusPill> : null}
          {checkout.furnitureConcern ? <StatusPill tone="amber">Furniture concern</StatusPill> : null}
          {!hasFindings ? <StatusPill tone="neutral">No findings logged</StatusPill> : null}
        </div>

        <Link
          href={`/checkout/${checkout.id}`}
          className="rounded-lg border border-slate-700 px-3 py-2 text-center text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800"
        >
          View checkout
        </Link>
      </div>
    </GlassCard>
  );
}
