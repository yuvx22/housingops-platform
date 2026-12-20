import MotionSection from "@/components/ui/MotionSection";
import type { TodayOperationsSummary } from "@/data/tasks";

type TodayOperationsProps = {
  summary: TodayOperationsSummary;
};

export default function TodayOperations({ summary }: TodayOperationsProps) {
  const items = [
    {
      label: "Staff assigned",
      value: summary.staffAssigned,
      helper: "Working active queues",
    },
    {
      label: "Staff available",
      value: summary.staffAvailable,
      helper: "Ready for reassignment",
    },
    {
      label: "Vendor escorts",
      value: summary.vendorEscortsScheduled,
      helper: "Scheduled today",
    },
    {
      label: "Urgent remaining",
      value: summary.urgentTasksRemaining,
      helper: "Need same-day attention",
    },
  ];

  return (
    <MotionSection
      padding="p-5"
      eyebrow="Today's Operations"
      title="Daily staffing snapshot"
      helper="July 10, 2026"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-800 bg-slate-950 p-4"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-100">
              {item.value}
            </p>
            <p className="mt-1 text-xs text-slate-600">{item.helper}</p>
          </div>
        ))}
      </div>
    </MotionSection>
  );
}
