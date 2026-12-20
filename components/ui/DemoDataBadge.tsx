import { CircleDot } from "lucide-react";

export default function DemoDataBadge({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/40 px-3 py-1 text-xs font-semibold text-slate-400 ${className}`}
      title="Deterministic mock operational data, not live resident or booking data"
    >
      <CircleDot size={12} />
      Mock operations
    </span>
  );
}
