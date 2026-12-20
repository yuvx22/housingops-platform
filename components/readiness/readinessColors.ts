import type { UnitReadinessStatus } from "@/data/units";

// Shared color mapping for the readiness graphical layer (Batch 10). Kept in
// one place so the heat map, legend, building detail bar, and dashboard bar
// all render the same status -> color meaning.

export const readinessStatusBg: Record<UnitReadinessStatus, string> = {
  Ready: "bg-cyan-500",
  "Provisionally Ready": "bg-emerald-400",
  "Needs Work": "bg-amber-400",
  "Reinspection Required": "bg-sky-400",
  "Not Inspected": "bg-slate-600",
};

export const readinessStatusText: Record<UnitReadinessStatus, string> = {
  Ready: "text-cyan-300",
  "Provisionally Ready": "text-emerald-300",
  "Needs Work": "text-amber-300",
  "Reinspection Required": "text-sky-300",
  "Not Inspected": "text-slate-400",
};

export type ReadinessTone = "cyan" | "amber" | "red";

export function getReadinessTone(percent: number): ReadinessTone {
  if (percent >= 70) return "cyan";
  if (percent >= 40) return "amber";
  return "red";
}

export const toneBg: Record<ReadinessTone, string> = {
  cyan: "bg-cyan-500/15",
  amber: "bg-amber-500/15",
  red: "bg-red-500/15",
};

export const toneBorder: Record<ReadinessTone, string> = {
  cyan: "border-cyan-500/40",
  amber: "border-amber-500/40",
  red: "border-red-500/40",
};

export const toneText: Record<ReadinessTone, string> = {
  cyan: "text-cyan-300",
  amber: "text-amber-300",
  red: "text-red-300",
};

export const toneDot: Record<ReadinessTone, string> = {
  cyan: "bg-cyan-400",
  amber: "bg-amber-400",
  red: "bg-red-400",
};
