import TimelinePanel from "@/components/ui/TimelinePanel";
import type { IssueTimelineStep } from "@/data/issues";

type IssueLifecycleTimelineProps = {
  steps: IssueTimelineStep[];
};

export default function IssueLifecycleTimeline({
  steps,
}: IssueLifecycleTimelineProps) {
  return <TimelinePanel steps={steps} />;
}
