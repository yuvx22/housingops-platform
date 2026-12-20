import { getCheckoutReadinessSignal } from "@/lib/queries/checkout";

import type { KnowledgeAnswer } from "../types";

export function checkoutPendingCount(): KnowledgeAnswer {
  const signal = getCheckoutReadinessSignal();

  return {
    intentLabel: "checkout.pending_count",
    deterministicAnswer: `${signal.pending} checkout record${signal.pending === 1 ? " is" : "s are"} still pending, out of ${signal.total} total (${signal.percentComplete}% complete).`,
    facts: { metric: "checkout_pending_count", ...signal, provenance: ["checkout"] },
    citations: [{ label: "Checkout workspace", href: "/checkout" }],
  };
}
