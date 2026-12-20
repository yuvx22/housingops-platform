"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

import ProgressRing from "./ProgressRing";

type CommandStat = {
  label: string;
  value: string;
  tone?: "cyan" | "amber" | "emerald" | "sky" | "slate";
};

type CommandPanelProps = {
  eyebrow: string;
  title: string;
  description: string;
  ringValue: number;
  ringLabel?: string;
  ringSublabel?: string;
  ringTone?: "cyan" | "amber" | "emerald" | "red";
  stats: CommandStat[];
  badges?: ReactNode;
  actions?: ReactNode;
};

const statTone: Record<NonNullable<CommandStat["tone"]>, string> = {
  cyan: "text-cyan-300",
  amber: "text-amber-300",
  emerald: "text-emerald-300",
  sky: "text-sky-300",
  slate: "text-slate-200",
};

export default function CommandPanel({
  eyebrow,
  title,
  description,
  ringValue,
  ringLabel,
  ringSublabel,
  ringTone = "cyan",
  stats,
  badges,
  actions,
}: CommandPanelProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-slate-900 p-7 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset,0_30px_60px_-30px_rgba(0,0,0,0.7)] sm:p-8"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-command-grid opacity-80"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium uppercase tracking-[0.25em] text-cyan-400">
              {eyebrow}
            </p>
            {badges}
          </div>

          <h1 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            {title}
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
            {description}
          </p>

          {stats.length > 0 ? (
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <p className={`text-2xl font-bold tracking-tight ${statTone[stat.tone ?? "slate"]}`}>
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {actions ? (
            <div className="mt-7 flex flex-wrap gap-3">{actions}</div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-center gap-3 self-center">
          <ProgressRing
            value={ringValue}
            size={168}
            strokeWidth={12}
            label={ringLabel ?? `${ringValue}%`}
            sublabel={ringSublabel}
            tone={ringTone}
          />
        </div>
      </div>
    </motion.section>
  );
}
