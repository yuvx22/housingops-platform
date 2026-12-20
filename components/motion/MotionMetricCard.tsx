"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

type MetricTone = "cyan" | "amber" | "emerald" | "red" | "slate";

type MotionMetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
  delay?: number;
  padding?: "p-5" | "p-6";
  tone?: MetricTone;
  icon?: ReactNode;
};

const toneAccent: Record<MetricTone, string> = {
  cyan: "from-cyan-500/60 via-cyan-500/10 to-transparent",
  amber: "from-amber-500/60 via-amber-500/10 to-transparent",
  emerald: "from-emerald-500/60 via-emerald-500/10 to-transparent",
  red: "from-red-500/60 via-red-500/10 to-transparent",
  slate: "from-slate-500/40 via-slate-500/10 to-transparent",
};

const toneValue: Record<MetricTone, string> = {
  cyan: "text-slate-50",
  amber: "text-amber-300",
  emerald: "text-emerald-300",
  red: "text-red-300",
  slate: "text-slate-50",
};

export default function MotionMetricCard({
  title,
  value,
  subtitle,
  delay = 0,
  padding = "p-5",
  tone = "cyan",
  icon,
}: MotionMetricCardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.32, delay, ease: "easeOut" }}
      whileHover={{ y: -3 }}
      className={`group relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-900/60 ${padding} shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_16px_32px_-24px_rgba(0,0,0,0.6)] transition-colors duration-200 hover:border-cyan-500/30`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${toneAccent[tone]}`}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{title}</p>
        {icon ? (
          <span className="text-slate-600 transition-colors duration-200 group-hover:text-cyan-400">
            {icon}
          </span>
        ) : null}
      </div>
      <p className={`mt-3 text-3xl font-bold tracking-tight ${toneValue[tone]}`}>
        {value}
      </p>
      <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
    </motion.article>
  );
}
