import TimelinePanel from "@/components/ui/TimelinePanel";
import type { CheckoutTimelineStep } from "@/data/checkout";

type CheckoutLifecycleTimelineProps = {
  steps: CheckoutTimelineStep[];
};

export default function CheckoutLifecycleTimeline({ steps }: CheckoutLifecycleTimelineProps) {
  return <TimelinePanel steps={steps} />;
}
