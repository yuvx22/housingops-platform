"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import MotionSection from "@/components/ui/MotionSection";
import {
  addNote,
  assignNextStaff,
  completeTask,
  markBlocked,
  reassignTeam,
  startTask,
  type ActionResult,
} from "@/lib/actions/tasks";

export default function TaskActionBar({ taskId }: { taskId: string }) {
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
      const result = await addNote(taskId, noteText);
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Staff assigned", () => assignNextStaff(taskId))}
          className={buttonClass}
        >
          Assign Staff
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Task started", () => startTask(taskId))}
          className={buttonClass}
        >
          Start Task
        </button>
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
          onClick={() => run("Marked blocked", () => markBlocked(taskId))}
          className={buttonClass}
        >
          Mark Blocked
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Task completed", () => completeTask(taskId))}
          className={buttonClass}
        >
          Complete Task
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => run("Team reassigned", () => reassignTeam(taskId))}
          className={buttonClass}
        >
          Reassign Task
        </button>
      </div>

      {noteOpen ? (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="Add a note for this task..."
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
