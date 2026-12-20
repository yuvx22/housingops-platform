import MotionMetricCard from "@/components/motion/MotionMetricCard";

type InventorySummaryCardProps = {
  label: string;
  value: string;
  helper: string;
};

export default function InventorySummaryCard({
  label,
  value,
  helper,
}: InventorySummaryCardProps) {
  return <MotionMetricCard title={label} value={value} subtitle={helper} />;
}
