"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

type MotionSectionProps = {
  eyebrow?: string;
  title?: string;
  helper?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  delay?: number;
  className?: string;
  padding?: "p-5" | "p-6" | "p-7";
};

export default function MotionSection({
  eyebrow,
  title,
  helper,
  actions,
  children,
  delay = 0,
  className = "",
  padding = "p-5",
}: MotionSectionProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.32, delay, ease: "easeOut" }}
      className={`relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-900/60 ${padding} shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_20px_40px_-24px_rgba(0,0,0,0.6)] ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"
      />

      {title || eyebrow || actions ? (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {eyebrow ? (
              <p className="text-sm font-medium text-slate-400">{eyebrow}</p>
            ) : null}
            {title ? (
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
                {title}
              </h2>
            ) : null}
          </div>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : helper ? (
            <p className="text-sm text-slate-500">{helper}</p>
          ) : null}
        </div>
      ) : null}

      {children}
    </motion.section>
  );
}
