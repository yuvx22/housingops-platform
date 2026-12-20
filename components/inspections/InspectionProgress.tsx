import MotionSection from "@/components/ui/MotionSection";
import ProgressRing from "@/components/ui/ProgressRing";

type InspectionProgressProps = {
  completedItems: number;
  totalItems: number;
  progress: number;
  blockerCount: number;
};

export default function InspectionProgress({
  completedItems,
  totalItems,
  progress,
  blockerCount,
}: InspectionProgressProps) {
  return (
    <MotionSection padding="p-5">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-400">
            Inspection Progress
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
            {completedItems} of {totalItems} items completed
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {blockerCount} move-in blockers marked in this mock inspection
          </p>
        </div>

        <ProgressRing
          value={progress}
          size={104}
          strokeWidth={9}
          sublabel="Completion"
          tone={progress >= 70 ? "cyan" : progress >= 40 ? "amber" : "red"}
        />
      </div>
    </MotionSection>
  );
}
