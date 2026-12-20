import AppShell from "@/components/AppShell";
import CheckoutWorkspace from "@/components/checkout/CheckoutWorkspace";
import PageHeader from "@/components/PageHeader";
import QuickActionLink from "@/components/motion/QuickActionLink";
import EnvironmentBanner from "@/components/environment/EnvironmentBanner";
import UnsupportedInDemo from "@/components/environment/UnsupportedInDemo";
import DemoDataBadge from "@/components/ui/DemoDataBadge";
import GlassCard from "@/components/ui/GlassCard";
import { withOperationalContext } from "@/lib/environment/operationalDb";
import { getActiveRepository } from "@/lib/environment/resolve";
import { getCheckoutLocations, getHousingCheckouts } from "@/lib/queries/checkout";

// DB-backed: must render per-request, not at build time (see docs/ENGINEERING_GUIDELINES.md /
// docs/STAGING_DEPLOYMENT_RUNBOOK.md — Render's persistent disk holding
// the SQLite DB isn't mounted during the build step).
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const repository = await getActiveRepository();
  if (!repository.descriptor.capabilities.checkout) {
    return (
      <AppShell>
        <UnsupportedInDemo descriptor={repository.descriptor} moduleName="Checkout" />
      </AppShell>
    );
  }

  const checkoutData = await withOperationalContext((context) => ({
    checkouts: getHousingCheckouts(context),
    locations: getCheckoutLocations(context),
  }));
  const { checkouts, locations } = "error" in checkoutData ? { checkouts: [], locations: [] } : checkoutData;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-6 py-10">
        <EnvironmentBanner descriptor={repository.descriptor} />

        <PageHeader
          eyebrow="University Housing Operations"
          title="Checkout"
          description="Track checkout status, RA review, key/access return, and condition findings across housing locations without resident personal data."
          badges={<DemoDataBadge />}
        />

        <GlassCard glow="none" interactive={false} padding="p-4" className="mb-8">
          <div className="flex flex-wrap gap-3">
            <QuickActionLink
              href="/checkout/new"
              className="block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Record checkout
            </QuickActionLink>
            <QuickActionLink
              href="/inspections/new"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Start inspection
            </QuickActionLink>
            <QuickActionLink
              href="/units"
              className="block rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              View inventory
            </QuickActionLink>
          </div>
        </GlassCard>

        <CheckoutWorkspace checkouts={checkouts} locations={locations} />
      </div>
    </AppShell>
  );
}
