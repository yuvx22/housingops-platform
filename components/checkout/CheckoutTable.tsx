import Link from "next/link";

import StatusPill, {
  getCheckoutKeyStatusTone,
  getCheckoutStatusTone,
  getCheckoutReviewStatusTone,
} from "@/components/ui/StatusPill";
import type { HousingCheckout } from "@/data/checkout";

type CheckoutTableProps = {
  checkouts: HousingCheckout[];
};

export default function CheckoutTable({ checkouts }: CheckoutTableProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <div className="overflow-x-auto">
        <table className="min-w-[1200px] w-full border-collapse text-left text-sm">
          <thead className="bg-slate-900 text-xs uppercase tracking-[0.16em] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Checkout</th>
              <th className="px-4 py-3 font-medium">Location</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">RA review</th>
              <th className="px-4 py-3 font-medium">Key / access</th>
              <th className="px-4 py-3 font-medium">Findings</th>
              <th className="px-4 py-3 font-medium">Handoff</th>
              <th className="px-4 py-3 font-medium">Checkout date</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {checkouts.map((checkout) => (
              <tr key={checkout.id} className="align-top transition-colors duration-150 hover:bg-slate-900/60">
                <td className="px-4 py-4">
                  <p className="font-semibold text-slate-100">{checkout.unitIdentifier}</p>
                  <p className="mt-1 text-xs text-cyan-400">{checkout.id}</p>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  <p>{checkout.location}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {checkout.buildingName} / {checkout.roomOrSpace}
                  </p>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getCheckoutStatusTone(checkout.status)}>{checkout.status}</StatusPill>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getCheckoutReviewStatusTone(checkout.raReviewStatus)}>
                    {checkout.raReviewStatus}
                  </StatusPill>
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone={getCheckoutKeyStatusTone(checkout.keyStatus)}>{checkout.keyStatus}</StatusPill>
                </td>
                <td className="px-4 py-4 text-slate-300">
                  <div className="flex flex-wrap gap-1">
                    {checkout.trashPresent ? <StatusPill tone="amber">Trash</StatusPill> : null}
                    {checkout.damageNoted ? <StatusPill tone="red">Damage</StatusPill> : null}
                    {checkout.furnitureConcern ? <StatusPill tone="amber">Furniture</StatusPill> : null}
                    {!checkout.trashPresent && !checkout.damageNoted && !checkout.furnitureConcern ? (
                      <StatusPill tone="neutral">None</StatusPill>
                    ) : null}
                  </div>
                </td>
                <td className="px-4 py-4 text-slate-300">{checkout.inspectionHandoffStatus}</td>
                <td className="px-4 py-4 text-slate-300">{checkout.checkoutDate}</td>
                <td className="px-4 py-4">
                  <Link
                    href={`/checkout/${checkout.id}`}
                    className="inline-flex rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                  >
                    View checkout
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
