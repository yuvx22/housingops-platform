import MotionMetricCard from "@/components/motion/MotionMetricCard";

type IssueSummaryCardProps = {
  label: string;
  value: string;
  helper: string;
};

export default function IssueSummaryCard({
  label,
  value,
  helper,
}: IssueSummaryCardProps) {
  return <MotionMetricCard title={label} value={value} subtitle={helper} />;
}
