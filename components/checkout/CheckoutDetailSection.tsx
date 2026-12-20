import type { ReactNode } from "react";

import MotionSection from "@/components/ui/MotionSection";

type CheckoutDetailSectionProps = {
  eyebrow: string;
  title: string;
  helper?: string;
  delay?: number;
  children: ReactNode;
};

export default function CheckoutDetailSection({
  eyebrow,
  title,
  helper,
  delay,
  children,
}: CheckoutDetailSectionProps) {
  return (
    <MotionSection eyebrow={eyebrow} title={title} helper={helper} delay={delay}>
      {children}
    </MotionSection>
  );
}
