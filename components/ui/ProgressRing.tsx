"use client";

import { motion, useReducedMotion } from "framer-motion";

type ProgressRingProps = {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  tone?: "cyan" | "amber" | "emerald" | "red";
};

const toneColor: Record<NonNullable<ProgressRingProps["tone"]>, string> = {
  cyan: "#22d3ee",
  amber: "#fbbf24",
  emerald: "#34d399",
  red: "#f87171",
};

export default function ProgressRing({
  value,
  size = 128,
  strokeWidth = 10,
  label,
  sublabel,
  tone = "cyan",
}: ProgressRingProps) {
  const shouldReduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const color = toneColor[tone];

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.15)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: shouldReduceMotion ? offset : circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.9, ease: "easeOut" }}
          style={{
            filter: `drop-shadow(0 0 6px ${color}55)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold tracking-tight text-slate-50">
          {label ?? `${clamped}%`}
        </span>
        {sublabel ? (
          <span className="mt-0.5 max-w-[80%] text-[11px] leading-tight text-slate-400">
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
