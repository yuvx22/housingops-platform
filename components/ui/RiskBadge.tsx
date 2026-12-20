import { Flame, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";

import StatusPill from "./StatusPill";

type RiskBadgeProps = {
  score: number;
  className?: string;
};

function getRiskLevel(score: number) {
  if (score >= 10) {
    return {
      label: "Critical",
      tone: "red" as const,
      icon: <Flame size={12} />,
    };
  }

  if (score >= 5) {
    return {
      label: "Elevated",
      tone: "amber" as const,
      icon: <TriangleAlert size={12} />,
    };
  }

  if (score >= 1) {
    return {
      label: "Watch",
      tone: "sky" as const,
      icon: <ShieldAlert size={12} />,
    };
  }

  return {
    label: "Stable",
    tone: "emerald" as const,
    icon: <ShieldCheck size={12} />,
  };
}

export default function RiskBadge({ score, className }: RiskBadgeProps) {
  const level = getRiskLevel(score);

  return (
    <StatusPill tone={level.tone} icon={level.icon} className={className}>
      {level.label} / Risk {score}
    </StatusPill>
  );
}
