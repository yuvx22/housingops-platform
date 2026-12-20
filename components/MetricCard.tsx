import MotionMetricCard from "@/components/motion/MotionMetricCard";

type MetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
};

export default function MetricCard({
  title,
  value,
  subtitle,
}: MetricCardProps) {
  return (
    <MotionMetricCard title={title} value={value} subtitle={subtitle} padding="p-6" />
  );
}
