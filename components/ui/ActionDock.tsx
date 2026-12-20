"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

type ActionDockProps = {
  message?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function ActionDock({ message, children, className = "" }: ActionDockProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`sticky bottom-0 z-10 -mx-6 border-t border-slate-800 bg-slate-950/95 px-6 py-4 backdrop-blur ${className}`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {message ? <p className="text-sm text-slate-500">{message}</p> : <div />}
        <div className="flex flex-col gap-3 sm:flex-row">{children}</div>
      </div>
    </motion.section>
  );
}
