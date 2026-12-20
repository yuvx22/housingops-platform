import type { ReactNode } from "react";

import MotionSection from "@/components/ui/MotionSection";

type TaskDetailSectionProps = {
  eyebrow: string;
  title: string;
  helper?: string;
  delay?: number;
  children: ReactNode;
};

export default function TaskDetailSection({
  eyebrow,
  title,
  helper,
  delay,
  children,
}: TaskDetailSectionProps) {
  return (
    <MotionSection eyebrow={eyebrow} title={title} helper={helper} delay={delay}>
      {children}
    </MotionSection>
  );
}
