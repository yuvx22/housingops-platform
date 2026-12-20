"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

type QuickActionLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

export default function QuickActionLink({
  href,
  className,
  children,
}: QuickActionLinkProps) {
  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
    >
      <Link href={href} className={className}>
        {children}
      </Link>
    </motion.div>
  );
}
