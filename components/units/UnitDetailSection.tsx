import type { ReactNode } from "react";

import MotionSection from "@/components/ui/MotionSection";

type UnitDetailSectionProps = {
  eyebrow: string;
  title: string;
  helper?: string;
  delay?: number;
  children: ReactNode;
};

export default function UnitDetailSection({
  eyebrow,
  title,
  helper,
  delay,
  children,
}: UnitDetailSectionProps) {
  return (
    <MotionSection eyebrow={eyebrow} title={title} helper={helper} delay={delay}>
      {children}
    </MotionSection>
  );
}
