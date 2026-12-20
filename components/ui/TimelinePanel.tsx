"use client";

import { motion } from "framer-motion";

export type TimelineStep = {
  id: string;
  label: string;
  description: string;
  date: string;
  complete: boolean;
};

type TimelinePanelProps = {
  steps: TimelineStep[];
};

export default function TimelinePanel({ steps }: TimelinePanelProps) {
  return (
    <div className="relative grid gap-3">
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-4 left-[19px] top-4 w-px bg-slate-800"
      />

      {steps.map((step, index) => (
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.28, delay: Math.min(index, 6) * 0.05, ease: "easeOut" }}
          className="relative flex gap-4 rounded-xl border border-slate-800 bg-slate-950 p-4"
        >
          <div
            className={`relative z-10 mt-1 flex h-3 w-3 shrink-0 items-center justify-center rounded-full ${
              step.complete ? "bg-cyan-400 shadow-[0_0_0_3px_rgba(34,211,238,0.15)]" : "bg-slate-700"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-semibold text-slate-100">{step.label}</p>
              <p className="text-sm text-slate-500">{step.date}</p>
            </div>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {step.description}
            </p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
