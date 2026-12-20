import type { ReactNode } from "react";

import MotionSection from "@/components/ui/MotionSection";

type IssueDetailSectionProps = {
  eyebrow: string;
  title: string;
  helper?: string;
  delay?: number;
  children: ReactNode;
};

export default function IssueDetailSection({
  eyebrow,
  title,
  helper,
  delay,
  children,
}: IssueDetailSectionProps) {
  return (
    <MotionSection eyebrow={eyebrow} title={title} helper={helper} delay={delay}>
      {children}
    </MotionSection>
  );
}
