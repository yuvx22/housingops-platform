"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import MotionSection from "@/components/ui/MotionSection";

type MockActionBarProps = {
  actions: readonly string[];
};

const FEEDBACK_TIMEOUT_MS = 4000;

export default function MockActionBar({ actions }: MockActionBarProps) {
  const [pressedLabel, setPressedLabel] = useState<string | null>(null);

  function handleClick(label: string) {
    setPressedLabel(label);
    window.setTimeout(() => {
      setPressedLabel((current) => (current === label ? null : current));
    }, FEEDBACK_TIMEOUT_MS);
  }

  return (
    <MotionSection padding="p-5" className="mb-6" eyebrow="Visual Actions">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {actions.map((label) => {
          const isPressed = pressedLabel === label;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={isPressed}
              onClick={() => handleClick(label)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                isPressed
                  ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-200"
                  : "border-slate-700 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {pressedLabel ? (
          <motion.p
            key={pressedLabel}
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100"
          >
            &ldquo;{pressedLabel}&rdquo; marked locally — this will update the real record once persistence ships in a later phase.
          </motion.p>
        ) : null}
      </AnimatePresence>
    </MotionSection>
  );
}
