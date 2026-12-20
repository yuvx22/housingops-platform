"use client";

import { motion } from "framer-motion";

type ReadinessBarProps = {
  name: string;
  value: number;
};

function getTone(value: number) {
  if (value >= 85) return { bar: "bg-cyan-400", text: "text-cyan-300" };
  if (value >= 60) return { bar: "bg-emerald-400", text: "text-emerald-300" };
  if (value >= 35) return { bar: "bg-amber-400", text: "text-amber-300" };
  return { bar: "bg-red-400", text: "text-red-300" };
}

export default function ReadinessBar({ name, value }: ReadinessBarProps) {
  const tone = getTone(value);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-slate-300">{name}</p>
        <p className={`text-sm font-semibold ${tone.text}`}>{value}%</p>
      </div>

      <div className="h-3 overflow-hidden rounded-full bg-slate-800">
        <motion.div
          className={`h-full rounded-full ${tone.bar}`}
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}
