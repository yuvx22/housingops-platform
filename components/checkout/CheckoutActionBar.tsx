"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import MotionSection from "@/components/ui/MotionSection";
import {
  addCheckoutNote,
  advanceCheckoutStatus,
  advanceInspectionHandoffStatus,
  advanceKeyStatus,
  advanceRaReviewStatus,
  handoffCheckoutToInspection,
  toggleDamageNoted,
  toggleFollowUpNeeded,
  toggleFurnitureConcern,
  toggleTrashPresent,
  type ActionResult,
} from "@/lib/actions/checkout";

export default function CheckoutActionBar({ checkoutId }: { checkoutId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  function run(label: string, action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        setMessage(result.error);
        return;
      }
      setMessage(`${label} saved.`);
      router.refresh();
    });
  }

  function submitNote() {
    if (!noteText.trim()) return;

    startTransition(async () => {
      const result = await addCheckoutNote(checkoutId, noteText);
      if ("error" in result) {
        setMessage(result.error);
        return;
      }
      setMessage("Note added.");
      setNoteText("");
      setNoteOpen(false);
      router.refresh();
    });
  }

  const buttonClass =
    "rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-cyan-500/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <MotionSection padding="p-5" className="mb-6" eyebrow="Actions">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Checkout status", () => advanceCheckoutStatus(checkoutId))}
          className={buttonClass}
        >
          Advance Status
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("RA review status", () => advanceRaReviewStatus(checkoutId))}
          className={buttonClass}
        >
          Advance RA Review
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Key / access status", () => advanceKeyStatus(checkoutId))}
          className={buttonClass}
        >
          Advance Key Status
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Inspection handoff status", () => advanceInspectionHandoffStatus(checkoutId))}
          className={buttonClass}
        >
          Advance Handoff Status
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Trash present", () => toggleTrashPresent(checkoutId))}
          className={buttonClass}
        >
          Toggle Trash Present
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Damage noted", () => toggleDamageNoted(checkoutId))}
          className={buttonClass}
        >
          Toggle Damage Noted
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Furniture concern", () => toggleFurnitureConcern(checkoutId))}
          className={buttonClass}
        >
          Toggle Furniture Concern
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Follow-up needed", () => toggleFollowUpNeeded(checkoutId))}
          className={buttonClass}
        >
          Toggle Follow-Up Needed
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => setNoteOpen((open) => !open)}
          className={buttonClass}
        >
          Add Note
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              const result = await handoffCheckoutToInspection(checkoutId);
              if (result && "error" in result) {
                setMessage(result.error);
              }
            })
          }
          className="rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Handoff to Inspection
        </button>
      </div>

      {noteOpen ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="Add a note for this checkout..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500"
          />
          <button
            type="button"
            disabled={isPending || !noteText.trim()}
            onClick={submitNote}
            className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Save note
          </button>
        </div>
      ) : null}

      {message ? (
        <p className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
          {message}
        </p>
      ) : null}
    </MotionSection>
  );
}
