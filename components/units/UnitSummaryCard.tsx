import MotionMetricCard from "@/components/motion/MotionMetricCard";

type UnitSummaryCardProps = {
  label: string;
  value: string;
  helper: string;
};

export default function UnitSummaryCard({
  label,
  value,
  helper,
}: UnitSummaryCardProps) {
  return <MotionMetricCard title={label} value={value} subtitle={helper} />;
}
