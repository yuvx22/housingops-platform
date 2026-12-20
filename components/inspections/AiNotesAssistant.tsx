"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import MotionSection from "@/components/ui/MotionSection";
import StatusPill from "@/components/ui/StatusPill";
import type {
  InspectionIssueCategory,
  InspectionItemResponse,
  InspectionItemStatus,
  InspectionPriority,
} from "@/data/inspections";
import { generateInspectionDraft } from "@/lib/actions/ai-drafts";
import type { InspectionCompletenessSummary } from "@/lib/inspection/types";
import { WebSpeechRecognitionProvider } from "@/lib/inspection/speech/webSpeechProvider";

import InspectionItemCard from "./InspectionItemCard";

export type ApprovedAiDraftItem = {
  space: string;
  status: InspectionItemStatus;
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

type DraftItem = ApprovedAiDraftItem & { id: string };

type AiNotesAssistantProps = {
  buildingId: string;
  unitId: string;
  unitLabel: string;
  disabled: boolean;
  onApply: (items: ApprovedAiDraftItem[]) => void;
};

export default function AiNotesAssistant({
  buildingId,
  unitId,
  unitLabel,
  disabled,
  onApply,
}: AiNotesAssistantProps) {
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [droppedNotes, setDroppedNotes] = useState<string[]>([]);
  const [unresolvedNotes, setUnresolvedNotes] = useState<string[]>([]);
  const [correctionsApplied, setCorrectionsApplied] = useState<string[]>([]);
  const [completeness, setCompleteness] = useState<InspectionCompletenessSummary | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isRecording, setIsRecording] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const speechProviderRef = useRef<WebSpeechRecognitionProvider | null>(null);

  useEffect(() => {
    // Feature detection only — SpeechRecognition doesn't exist during SSR,
    // so this must run post-hydration rather than during render.
    speechProviderRef.current = new WebSpeechRecognitionProvider();
    setVoiceSupported(speechProviderRef.current.isSupported());
  }, []);

  function toggleVoiceDictation() {
    const speechProvider = speechProviderRef.current;
    if (!speechProvider) return;

    if (isRecording) {
      speechProvider.stop();
      setIsRecording(false);
      return;
    }

    if (!speechProvider.isSupported()) return;

    speechProvider.start({
      onTranscript: (transcript) => {
        setNotes((current) => (current ? `${current} ${transcript}` : transcript));
      },
      onError: () => setIsRecording(false),
      onEnd: () => setIsRecording(false),
    });
    setIsRecording(true);
  }

  function generateDraft() {
    setGenError(null);
    setAppliedCount(null);

    startTransition(async () => {
      const result = await generateInspectionDraft({ buildingId, unitId, notes });

      if ("error" in result) {
        setGenError(result.error);
        return;
      }

      setDraftItems(result.items.map((item) => ({ ...item })));
      setDroppedNotes(result.droppedNotes);
      setUnresolvedNotes(result.unresolvedNotes);
      setCorrectionsApplied(result.correctionsApplied);
      setCompleteness(result.completeness);
      setProviderUsed(result.provider);
    });
  }

  function updateDraftItem(id: string, updates: Partial<InspectionItemResponse>) {
    setDraftItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              status: updates.status ? updates.status : item.status,
              category: updates.issueCategory !== undefined ? updates.issueCategory : item.category,
              priority: updates.priority ?? item.priority,
              moveInBlocker: updates.moveInBlocker !== undefined ? updates.moveInBlocker : item.moveInBlocker,
              notes: updates.notes !== undefined ? updates.notes : item.notes,
            }
          : item,
      ),
    );
  }

  function removeDraftItem(id: string) {
    setDraftItems((current) => current.filter((item) => item.id !== id));
  }

  function applyDraftItems() {
    if (draftItems.length === 0) return;

    onApply(draftItems.map(({ space, status, category, priority, moveInBlocker, notes: itemNotes }) => ({
      space,
      status,
      category,
      priority,
      moveInBlocker,
      notes: itemNotes,
    })));
    setAppliedCount(draftItems.length);
    setDraftItems([]);
    setDroppedNotes([]);
  }

  return (
    <MotionSection padding="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-slate-100">AI Notes Assistant</h2>
        <StatusPill tone="purple">AI Draft</StatusPill>
        <StatusPill tone="amber">Human review required</StatusPill>
        <StatusPill tone="neutral">Preview only until approved</StatusPill>
      </div>
      <p className="mt-2 text-sm text-slate-500">
        Paste or dictate inspection notes for {unitLabel || "the selected unit"} and the
        assistant will draft structured findings. Nothing is added to the inspection until you
        review, edit, and apply the draft below — the AI never saves anything on its own.
      </p>

      <div className="mt-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-300">Inspection notes</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            disabled={disabled}
            placeholder="e.g. Living room has trash on the floor, kitchen sink is leaking, bedroom A has wall damage near the closet."
            rows={4}
            className="mt-2 w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>

        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={generateDraft}
              disabled={disabled || isPending || !notes.trim()}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "Drafting..." : "Generate AI Draft"}
            </button>

            {voiceSupported ? (
              <button
                type="button"
                onClick={toggleVoiceDictation}
                disabled={disabled}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                  isRecording
                    ? "border-red-500/40 bg-red-500/10 text-red-300"
                    : "border-slate-700 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
                }`}
              >
                {isRecording ? "Stop Dictation" : "Dictate Notes"}
              </button>
            ) : (
              <span className="text-xs text-slate-600">
                Voice dictation isn&apos;t available in this browser — text entry works the same way.
              </span>
            )}
          </div>

          {disabled ? (
            <span className="text-xs text-amber-300">
              Select a building and unit above to use the AI notes assistant.
            </span>
          ) : null}
        </div>

        {genError ? (
          <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {genError}
          </p>
        ) : null}

        {appliedCount ? (
          <p className="mt-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-200">
            Applied {appliedCount} AI-drafted item{appliedCount === 1 ? "" : "s"} to the
            inspection below. Review them there before saving — approval is logged in the audit
            trail as AI-originated.
          </p>
        ) : null}
      </div>

      {completeness ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <p className="text-sm font-semibold text-slate-200">
            {completeness.verifiedCount}/{completeness.requiredTotal} required checklist items verified from this
            dictation.
          </p>
          {completeness.gaps.length > 0 ? (
            <p className="mt-1 text-xs text-slate-500">
              Not yet covered: {Array.from(new Set(completeness.gaps.map((gap) => gap.spaceName))).join(", ")}. Fill
              these in manually or with another dictation pass.
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Every space in the template was addressed by this dictation.</p>
          )}
        </div>
      ) : null}

      {unresolvedNotes.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-semibold text-amber-300">
            Some statements couldn&apos;t be tied to any space and need a human look:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-amber-100/80">
            {unresolvedNotes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {droppedNotes.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-semibold text-amber-300">
            Some notes couldn&apos;t be matched to a real space on this unit and were dropped:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-amber-100/80">
            {droppedNotes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {correctionsApplied.length > 0 ? (
        <div className="mt-4 rounded-xl border border-purple-500/30 bg-purple-500/10 p-4">
          <p className="text-sm font-semibold text-purple-300">
            Corrections applied while parsing your dictation — review these before applying:
          </p>
          <ul className="mt-2 space-y-1 text-sm text-purple-100/80">
            {correctionsApplied.map((correction, index) => (
              <li key={index}>{correction}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {draftItems.length > 0 ? (
        <div className="mt-4 space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            {providerUsed === "anthropic" ? "Anthropic API draft" : "Local deterministic draft"} — edit
            or remove items, then apply
          </p>

          <div className="grid gap-4">
            {draftItems.map((draftItem) => (
              <InspectionItemCard
                key={draftItem.id}
                item={{
                  id: draftItem.id,
                  label: `${draftItem.space} — AI-suggested finding`,
                  guidance: "Suggested from your notes. Review and edit every field before applying.",
                }}
                response={{
                  status: draftItem.status,
                  notes: draftItem.notes,
                  issueCategory: draftItem.category,
                  priority: draftItem.priority,
                  photoPlaceholder: false,
                  moveInBlocker: draftItem.moveInBlocker,
                }}
                onChange={(updates) => updateDraftItem(draftItem.id, updates)}
                badge={<StatusPill tone="purple">AI Suggested</StatusPill>}
                onRemove={() => removeDraftItem(draftItem.id)}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={applyDraftItems}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-cyan-500/20"
          >
            Apply {draftItems.length} reviewed item{draftItems.length === 1 ? "" : "s"} to inspection
          </button>
        </div>
      ) : null}
    </MotionSection>
  );
}
