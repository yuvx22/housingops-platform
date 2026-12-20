import MotionMetricCard from "@/components/motion/MotionMetricCard";

type TaskSummaryCardProps = {
  label: string;
  value: string;
  helper: string;
};

export default function TaskSummaryCard({
  label,
  value,
  helper,
}: TaskSummaryCardProps) {
  return <MotionMetricCard title={label} value={value} subtitle={helper} />;
}
