import type { InspectionItemResponse, InspectionTemplateSpace } from "@/data/inspections";

// Exception-only inspection draft model (Sprint 24). Replaces the primary
// RA experience's per-item Pass/Failed/Not Applicable classification with a
// single binary per item: does it have an exception (a problem) or not.
// Everything is assumed fine unless the RA marks it -- "unmarked" is NOT
// the same as "explicitly passed" (Section 3): this module never writes an
// item into the save payload unless hasException is true, so an untouched
// item produces zero server-side row, exactly like before, but WITHOUT
// requiring the RA to have clicked anything to get there.
//
// Deliberately independent of the Pass/Failed/Not Applicable status
// vocabulary in the type system -- a marked exception always saves as
// "Needs Attention" with sensible, unclassified defaults (category empty,
// priority Medium, not a move-in blocker). Severity/category
// classification happens later, when staff convert a finding into an
// Issue (the existing lib/actions/issues.ts flow), not during the
// walkthrough -- this is the "reduce decisions" principle applied to the
// data model, not just the UI.

export type NoteSource = "voice" | "typed" | "";

export type ExceptionDraftItem = {
  id: string;
  label: string;
  guidance: string;
  hasException: boolean;
  note: string;
  noteSource: NoteSource;
};

export type ExceptionDraftSpace = {
  id: string;
  name: string;
  aliases: string[];
  reviewed: boolean;
  items: ExceptionDraftItem[];
};

export type ExceptionInspectionDraft = {
  spaces: ExceptionDraftSpace[];
};

export function buildExceptionDraft(template: InspectionTemplateSpace[]): ExceptionInspectionDraft {
  return {
    spaces: template.map((space) => ({
      id: space.id,
      name: space.name,
      aliases: space.aliases ?? [],
      reviewed: false,
      items: space.items.map((item) => ({
        id: item.id,
        label: item.label,
        guidance: item.guidance,
        hasException: false,
        note: "",
        noteSource: "" as NoteSource,
      })),
    })),
  };
}

// Re-hydrates a draft from a previously-saved partial responses map (Section
// 20's autosave/draft-recovery path) -- any item with a non-empty status is
// treated as a recorded exception, everything else stays untouched/no
// exception, matching how the draft was originally built from the template.
export function hydrateExceptionDraft(
  template: InspectionTemplateSpace[],
  savedResponses: Record<string, InspectionItemResponse>,
): ExceptionInspectionDraft {
  const draft = buildExceptionDraft(template);
  return {
    spaces: draft.spaces.map((space) => ({
      ...space,
      items: space.items.map((item) => {
        const saved = savedResponses[item.id];
        if (!saved || saved.status === "") return item;
        return { ...item, hasException: true, note: saved.notes, noteSource: saved.notes ? "typed" : "" };
      }),
    })),
  };
}

function updateSpace(
  draft: ExceptionInspectionDraft,
  spaceId: string,
  update: (space: ExceptionDraftSpace) => ExceptionDraftSpace,
): ExceptionInspectionDraft {
  return { spaces: draft.spaces.map((space) => (space.id === spaceId ? update(space) : space)) };
}

function updateItem(
  space: ExceptionDraftSpace,
  itemId: string,
  update: (item: ExceptionDraftItem) => ExceptionDraftItem,
): ExceptionDraftSpace {
  return { ...space, items: space.items.map((item) => (item.id === itemId ? update(item) : item)) };
}

// Tapping an unmarked item flags it; tapping an already-flagged item
// removes the exception entirely (Section 19: "remove that exception
// quickly") and clears its note -- a straightforward direct undo, no
// natural-language correction required.
export function toggleException(
  draft: ExceptionInspectionDraft,
  spaceId: string,
  itemId: string,
): ExceptionInspectionDraft {
  return updateSpace(draft, spaceId, (space) =>
    updateItem(space, itemId, (item) =>
      item.hasException
        ? { ...item, hasException: false, note: "", noteSource: "" }
        : { ...item, hasException: true },
    ),
  );
}

export function setExceptionNote(
  draft: ExceptionInspectionDraft,
  spaceId: string,
  itemId: string,
  note: string,
  source: NoteSource,
): ExceptionInspectionDraft {
  return updateSpace(draft, spaceId, (space) => updateItem(space, itemId, (item) => ({ ...item, note, noteSource: source })));
}

export function setSpaceReviewed(
  draft: ExceptionInspectionDraft,
  spaceId: string,
  reviewed: boolean,
): ExceptionInspectionDraft {
  return updateSpace(draft, spaceId, (space) => ({ ...space, reviewed }));
}

export type DraftProgress = {
  totalSpaces: number;
  reviewedSpaces: number;
  exceptionCount: number;
};

export function getDraftProgress(draft: ExceptionInspectionDraft): DraftProgress {
  let reviewedSpaces = 0;
  let exceptionCount = 0;
  for (const space of draft.spaces) {
    if (space.reviewed) reviewedSpaces += 1;
    exceptionCount += space.items.filter((item) => item.hasException).length;
  }
  return { totalSpaces: draft.spaces.length, reviewedSpaces, exceptionCount };
}

export function allSpacesReviewed(draft: ExceptionInspectionDraft): boolean {
  return draft.spaces.length > 0 && draft.spaces.every((space) => space.reviewed);
}

export type ExceptionSummaryEntry = {
  spaceId: string;
  spaceName: string;
  itemId: string;
  itemLabel: string;
  note: string;
};

export function collectExceptions(draft: ExceptionInspectionDraft): ExceptionSummaryEntry[] {
  const entries: ExceptionSummaryEntry[] = [];
  for (const space of draft.spaces) {
    for (const item of space.items) {
      if (item.hasException) {
        entries.push({ spaceId: space.id, spaceName: space.name, itemId: item.id, itemLabel: item.label, note: item.note });
      }
    }
  }
  return entries;
}

// Surfaced on the final review screen as a soft warning (Section 14), never
// a hard submission block -- an RA who marked something wrong but hasn't
// finished dictating a note yet shouldn't be locked out of submitting.
export function findExceptionsMissingNotes(draft: ExceptionInspectionDraft): ExceptionSummaryEntry[] {
  return collectExceptions(draft).filter((entry) => entry.note.trim() === "");
}

// The wire format lib/actions/inspections.ts's saveInspection already
// expects (Record<itemId, InspectionItemResponse>) -- an item is included
// ONLY when it has a recorded exception, so an untouched item never
// produces a server-side row, exactly matching the pre-existing "skip
// items with an empty status" behavior in saveInspection. No server
// schema or contract change was needed for the exception model itself.
export function toSaveResponses(draft: ExceptionInspectionDraft): Record<string, InspectionItemResponse> {
  const responses: Record<string, InspectionItemResponse> = {};
  for (const entry of collectExceptions(draft)) {
    responses[entry.itemId] = {
      status: "Needs Attention",
      notes: entry.note,
      issueCategory: "",
      priority: "Medium",
      photoPlaceholder: false,
      moveInBlocker: false,
    };
  }
  return responses;
}
