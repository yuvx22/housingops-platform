"use client";

import { useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Circle, Mic, Square, X } from "lucide-react";

import FadeIn from "@/components/motion/FadeIn";
import MotionSection from "@/components/ui/MotionSection";
import {
  collectExceptions,
  findExceptionsMissingNotes,
  getDraftProgress,
  setExceptionNote,
  setSpaceReviewed,
  toggleException,
  type ExceptionInspectionDraft,
} from "@/lib/inspection/exceptionDraft";
import { useExceptionVoiceCapture } from "@/lib/inspection/useExceptionVoiceCapture";

// The primary RA-facing inspection experience (Sprint 24). Space-first,
// one-handed, exception-only: everything is assumed fine unless the RA taps
// it. This deliberately replaces the old "every item needs a Pass/Failed/
// Not Applicable click" screen for the walkthrough itself -- that detailed
// classification UI (InspectionItemCard) still exists and is still used by
// AiNotesAssistant's draft-review step, which remains available as a
// secondary, opt-in path (see NewInspectionForm), not deleted.
//
// "Room Reviewed" (marking a space complete) is a per-space, client-side-only
// confirmation that both (a) drives the simple "3 of 6 spaces reviewed"
// progress indicator and (b) accumulates into allSpacesReviewed(), which is
// itself the single Section-3 submission gate -- there is no separate final
// "I reviewed everything" checkbox, because that would just be asking the
// same question a second time. An RA who navigates with the arrows instead
// of marking spaces individually can still satisfy the gate in one tap from
// the review screen ("Confirm all reviewed").
export type ExceptionInspectionFlowProps = {
  unitLabel: string;
  draft: ExceptionInspectionDraft;
  onChange: (updater: (draft: ExceptionInspectionDraft) => ExceptionInspectionDraft) => void;
  aiAppliedItemIds?: string[];
};

export default function ExceptionInspectionFlow({
  unitLabel,
  draft,
  onChange,
  aiAppliedItemIds = [],
}: ExceptionInspectionFlowProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [mode, setMode] = useState<"walk" | "review">("walk");

  const voice = useExceptionVoiceCapture((itemId, transcript) => {
    const space = draft.spaces[activeIndex];
    if (!space) return;
    onChange((current) => setExceptionNote(current, space.id, itemId, transcript, "voice"));
  });

  // Leaving a space (Prev/Next/jump/entering review) must never leave a
  // stale recording running (Section 7).
  function goToSpace(index: number) {
    voice.stop();
    setActiveIndex(index);
    setMode("walk");
  }

  function enterReview() {
    voice.stop();
    setMode("review");
  }

  const progress = getDraftProgress(draft);
  const activeSpace = draft.spaces[activeIndex];

  function markItem(itemId: string) {
    if (!activeSpace) return;
    const isCurrentlyException = activeSpace.items.find((item) => item.id === itemId)?.hasException;
    onChange((current) => toggleException(current, activeSpace.id, itemId));

    if (!isCurrentlyException) {
      // Immediate mic activation from the marking gesture itself (Section 7)
      // -- the RA taps the broken item and can start talking right away.
      voice.start(itemId);
    } else {
      voice.stop();
    }
  }

  function removeException(itemId: string) {
    if (!activeSpace) return;
    if (voice.activeItemId === itemId) voice.stop();
    onChange((current) => toggleException(current, activeSpace.id, itemId));
  }

  function markSpaceReviewedAndAdvance() {
    if (!activeSpace) return;
    voice.stop();
    onChange((current) => setSpaceReviewed(current, activeSpace.id, true));
    if (activeIndex + 1 < draft.spaces.length) {
      setActiveIndex(activeIndex + 1);
    } else {
      setMode("review");
    }
  }

  function confirmAllReviewed() {
    onChange((current) => ({
      spaces: current.spaces.map((space) => ({ ...space, reviewed: true })),
    }));
  }

  if (mode === "review") {
    return (
      <ReviewScreen
        unitLabel={unitLabel}
        draft={draft}
        onBackToSpaces={() => goToSpace(0)}
        onJumpToSpace={(index) => goToSpace(index)}
        onConfirmAllReviewed={confirmAllReviewed}
      />
    );
  }

  if (!activeSpace) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-900/60 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset,0_20px_40px_-24px_rgba(0,0,0,0.6)]">
      <div className="sticky top-0 z-10 space-y-3 rounded-t-2xl border-b border-slate-800 bg-slate-900/95 p-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{unitLabel}</p>
            <p className="mt-1 text-sm font-medium text-slate-300">
              {progress.reviewedSpaces} of {progress.totalSpaces} spaces reviewed
              {progress.exceptionCount > 0 ? ` · ${progress.exceptionCount} issue${progress.exceptionCount === 1 ? "" : "s"}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={enterReview}
            className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Review
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Jump to space">
          {draft.spaces.map((space, index) => {
            const exceptionCount = space.items.filter((item) => item.hasException).length;
            const isActive = index === activeIndex;
            return (
              <button
                key={space.id}
                type="button"
                aria-current={isActive ? "step" : undefined}
                aria-label={`${space.name}${space.reviewed ? ", reviewed" : ""}${exceptionCount > 0 ? `, ${exceptionCount} issue${exceptionCount === 1 ? "" : "s"}` : ""}`}
                onClick={() => goToSpace(index)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-200"
                    : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                }`}
              >
                {space.reviewed ? (
                  <Check className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                )}
                {space.name}
                {exceptionCount > 0 ? (
                  <span className="rounded-full bg-amber-500/20 px-1.5 text-xs font-semibold text-amber-300">
                    {exceptionCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 p-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-50">{activeSpace.name}</h2>
        <div className="space-y-2">
          {activeSpace.items.map((item) => (
            <ItemRow
              key={item.id}
              spaceId={activeSpace.id}
              item={item}
              isListening={voice.isListening && voice.activeItemId === item.id}
              voiceError={voice.activeItemId === item.id ? voice.error : null}
              voiceSupported={voice.supported}
              aiSuggested={aiAppliedItemIds.includes(item.id)}
              onMark={() => markItem(item.id)}
              onRemove={() => removeException(item.id)}
              onNoteChange={(note) =>
                onChange((current) => setExceptionNote(current, activeSpace.id, item.id, note, "typed"))
              }
              onStartVoice={() => voice.start(item.id)}
              onStopVoice={() => voice.stop()}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-800 p-4">
        <button
          type="button"
          onClick={() => goToSpace(Math.max(0, activeIndex - 1))}
          disabled={activeIndex === 0}
          aria-label="Previous space"
          className="rounded-lg border border-slate-700 p-3 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={markSpaceReviewedAndAdvance}
          className="flex-1 rounded-lg bg-cyan-500 px-4 py-3 text-base font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          {activeSpace.reviewed ? "Reviewed" : "Mark Reviewed"}
          {activeIndex + 1 < draft.spaces.length ? " — Next Space" : " — Finish"}
        </button>
        <button
          type="button"
          onClick={() => goToSpace(Math.min(draft.spaces.length - 1, activeIndex + 1))}
          disabled={activeIndex === draft.spaces.length - 1}
          aria-label="Next space"
          className="rounded-lg border border-slate-700 p-3 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

type ItemRowProps = {
  spaceId: string;
  item: ExceptionInspectionDraft["spaces"][number]["items"][number];
  isListening: boolean;
  voiceError: string | null;
  voiceSupported: boolean;
  aiSuggested: boolean;
  onMark: () => void;
  onRemove: () => void;
  onNoteChange: (note: string) => void;
  onStartVoice: () => void;
  onStopVoice: () => void;
};

function ItemRow({
  item,
  isListening,
  voiceError,
  voiceSupported,
  aiSuggested,
  onMark,
  onRemove,
  onNoteChange,
  onStartVoice,
  onStopVoice,
}: ItemRowProps) {
  if (!item.hasException) {
    return (
      <button
        type="button"
        onClick={onMark}
        aria-label={`Mark ${item.label} as an exception`}
        className="flex min-h-[3.25rem] w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-left transition-colors hover:border-amber-500/40 hover:bg-amber-500/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <span>
          <span className="block text-base font-medium text-slate-100">{item.label}</span>
          {item.guidance ? <span className="block text-sm text-slate-500">{item.guidance}</span> : null}
        </span>
        <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-slate-500" aria-hidden="true">
          Tap if wrong
        </span>
      </button>
    );
  }

  return (
    <FadeIn className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-base font-semibold text-amber-200">{item.label}</span>
          {aiSuggested ? (
            <span className="ml-2 rounded-full bg-purple-500/20 px-2 py-0.5 text-xs font-medium text-purple-300">
              AI Suggested
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove exception on ${item.label}`}
          className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:border-red-500/40 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex items-start gap-2">
        {voiceSupported ? (
          <button
            type="button"
            onClick={isListening ? onStopVoice : onStartVoice}
            aria-label={isListening ? `Stop recording note for ${item.label}` : `Record a voice note for ${item.label}`}
            aria-pressed={isListening}
            className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              isListening
                ? "border-red-500/50 bg-red-500/10 text-red-300"
                : "border-slate-700 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800"
            }`}
          >
            {isListening ? <Square className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            {isListening ? "Listening…" : "Voice"}
          </button>
        ) : null}

        <label className="sr-only" htmlFor={`note-${item.id}`}>
          Note for {item.label}
        </label>
        <input
          id={`note-${item.id}`}
          type="text"
          value={item.note}
          onChange={(event) => onNoteChange(event.target.value)}
          placeholder="What's wrong?"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-500 focus-visible:ring-2 focus-visible:ring-cyan-400"
        />
      </div>

      {voiceError ? <p className="mt-2 text-xs text-amber-300">{voiceError}</p> : null}
    </FadeIn>
  );
}

type ReviewScreenProps = {
  unitLabel: string;
  draft: ExceptionInspectionDraft;
  onBackToSpaces: () => void;
  onJumpToSpace: (index: number) => void;
  onConfirmAllReviewed: () => void;
};

function ReviewScreen({ unitLabel, draft, onBackToSpaces, onJumpToSpace, onConfirmAllReviewed }: ReviewScreenProps) {
  const exceptions = collectExceptions(draft);
  const missingNotes = new Set(findExceptionsMissingNotes(draft).map((entry) => entry.itemId));
  const unreviewedSpaces = draft.spaces.filter((space) => !space.reviewed);
  const complete = unreviewedSpaces.length === 0;

  return (
    <MotionSection padding="p-5">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">{unitLabel}</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
        {exceptions.length === 0 ? "No exceptions found." : `${exceptions.length} issue${exceptions.length === 1 ? "" : "s"} found`}
      </h2>

      {exceptions.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {exceptions.map((entry) => {
            const spaceIndex = draft.spaces.findIndex((space) => space.id === entry.spaceId);
            return (
              <li key={entry.itemId}>
                <button
                  type="button"
                  onClick={() => onJumpToSpace(spaceIndex)}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-left hover:border-cyan-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span className="text-sm text-slate-200">
                    <span className="font-semibold">{entry.spaceName}</span> • {entry.itemLabel} —{" "}
                    {entry.note || <span className="italic text-amber-300">No note added</span>}
                  </span>
                  {missingNotes.has(entry.itemId) ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4">
        {complete ? (
          <p className="flex items-center gap-2 text-sm font-medium text-cyan-300">
            <Check className="h-4 w-4" aria-hidden="true" />
            All listed inspection items reviewed
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-amber-300">
              {unreviewedSpaces.length} space{unreviewedSpaces.length === 1 ? "" : "s"} not yet reviewed:{" "}
              {unreviewedSpaces.map((space) => space.name).join(", ")}
            </p>
            <button
              type="button"
              onClick={onConfirmAllReviewed}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              Confirm all listed items reviewed
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onBackToSpaces}
        className="mt-4 rounded text-sm font-medium text-slate-400 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        Back to spaces
      </button>
    </MotionSection>
  );
}
