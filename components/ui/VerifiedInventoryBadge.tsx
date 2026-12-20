import { ShieldCheck } from "lucide-react";

export default function VerifiedInventoryBadge({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300 ${className}`}
      title="Confirmed structural inventory record"
    >
      <ShieldCheck size={12} />
      Verified inventory
    </span>
  );
}
