"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

type Glow = "none" | "cyan" | "amber" | "red" | "emerald";

type GlassCardProps = {
  children: ReactNode;
  className?: string;
  glow?: Glow;
  interactive?: boolean;
  padding?: "p-4" | "p-5" | "p-6" | "p-7";
  delay?: number;
  as?: "div" | "article" | "section";
};

const glowRing: Record<Glow, string> = {
  none: "hover:border-slate-700",
  cyan: "hover:border-cyan-500/40",
  amber: "hover:border-amber-500/40",
  red: "hover:border-red-500/40",
  emerald: "hover:border-emerald-500/40",
};

export default function GlassCard({
  children,
  className = "",
  glow = "cyan",
  interactive = true,
  padding = "p-6",
  delay = 0,
  as = "article",
}: GlassCardProps) {
  const Component = motion[as];

  return (
    <Component
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.32, delay, ease: "easeOut" }}
      whileHover={interactive ? { y: -3 } : undefined}
      className={`relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-900/60 ${padding} shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_20px_40px_-24px_rgba(0,0,0,0.6)] transition-colors duration-200 ${
        interactive ? glowRing[glow] : ""
      } ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"
      />
      {children}
    </Component>
  );
}
