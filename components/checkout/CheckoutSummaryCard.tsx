import MotionMetricCard from "@/components/motion/MotionMetricCard";

type CheckoutSummaryCardProps = {
  label: string;
  value: string;
  helper: string;
};

export default function CheckoutSummaryCard({ label, value, helper }: CheckoutSummaryCardProps) {
  return <MotionMetricCard title={label} value={value} subtitle={helper} />;
}
