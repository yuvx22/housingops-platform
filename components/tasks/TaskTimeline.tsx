import TimelinePanel from "@/components/ui/TimelinePanel";
import type { TaskTimelineStep } from "@/data/tasks";

type TaskTimelineProps = {
  steps: TaskTimelineStep[];
};

export default function TaskTimeline({ steps }: TaskTimelineProps) {
  return <TimelinePanel steps={steps} />;
}
