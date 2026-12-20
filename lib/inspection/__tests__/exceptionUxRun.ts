import assert from "node:assert/strict";

// Self-tests for the Sprint 24 Exception-Only Inspection Experience --
// the exception-draft data model (lib/inspection/exceptionDraft.ts), the
// finalize/completion status derivation shared by both save paths
// (lib/inspection/statusDerivation.ts), and the AI inspection-summary
// reference/validation layer (lib/inspection/summary.ts). This tests those
// modules' own correctness in isolation, independent of the browser UI
// (ExceptionInspectionFlow) and the server actions that call them, matching
// the plain-tsx, no-framework pattern used by lib/inspection/__tests__/run.ts,
// lib/environment/__tests__/run.ts, and lib/blueprint/__tests__/run.ts. Runs
// via `npm run inspection-ux:selftest`.

async function main() {
  let passCount = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passCount += 1;
      console.log(`  ok - ${name}`);
    } catch (error) {
      console.error(`  FAIL - ${name}`);
      throw error;
    }
  }

  // A Blueprint-driven-shaped template, deliberately NOT matching Bayview's
  // generic 3-item-per-space shape -- proves the draft model makes no
  // hardcoded assumption about item count/labels per space (Section 9/10,
  // Scenario D/E).
  const SUITE_TEMPLATE = [
    {
      id: "space-bed-a",
      name: "Bed Space A",
      aliases: ["Bedroom A"],
      items: [
        { id: "item-blinds", label: "Blinds", guidance: "Check blinds." },
        { id: "item-walls", label: "Walls", guidance: "Check walls." },
      ],
    },
    {
      id: "space-kitchen",
      name: "Kitchen",
      aliases: [],
      items: [{ id: "item-sink", label: "Sink", guidance: "Check sink." }],
    },
    {
      id: "space-bath-1",
      name: "Bathroom 1",
      aliases: [],
      items: [{ id: "item-toilet", label: "Toilet", guidance: "Check toilet." }],
    },
  ];

  console.log("=== Exception draft model: default state (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, getDraftProgress, allSpacesReviewed, collectExceptions } = await import(
      "../exceptionDraft"
    );

    await test("everything starts with no exception -- 'unmarked' is not 'passed'", () => {
      const draft = buildExceptionDraft(SUITE_TEMPLATE);
      assert.equal(draft.spaces.length, 3);
      for (const space of draft.spaces) {
        assert.equal(space.reviewed, false);
        for (const item of space.items) {
          assert.equal(item.hasException, false);
          assert.equal(item.note, "");
        }
      }
    });

    await test("aliases carry through from the template (terminology rename propagation, Section 10)", () => {
      const draft = buildExceptionDraft(SUITE_TEMPLATE);
      assert.deepEqual(draft.spaces[0].aliases, ["Bedroom A"]);
    });

    await test("a fresh draft has zero exceptions and zero reviewed spaces", () => {
      const draft = buildExceptionDraft(SUITE_TEMPLATE);
      const progress = getDraftProgress(draft);
      assert.deepEqual(progress, { totalSpaces: 3, reviewedSpaces: 0, exceptionCount: 0 });
      assert.equal(allSpacesReviewed(draft), false);
      assert.deepEqual(collectExceptions(draft), []);
    });

    await test("a floor plan with a different item count per space is handled with no hardcoded assumption", () => {
      const studioTemplate = [
        { id: "s1", name: "Sleeping Space", aliases: [], items: [{ id: "i1", label: "Cleanliness", guidance: "" }] },
      ];
      const draft = buildExceptionDraft(studioTemplate);
      assert.equal(draft.spaces.length, 1);
      assert.equal(draft.spaces[0].items.length, 1);
    });
  }

  console.log("=== Exception toggle, notes, and exact attribution (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, toggleException, setExceptionNote, collectExceptions } = await import(
      "../exceptionDraft"
    );

    await test("tapping an unmarked item flags it as an exception", () => {
      const draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-bed-a", "item-blinds");
      const item = draft.spaces[0].items.find((i) => i.id === "item-blinds");
      assert.equal(item?.hasException, true);
    });

    await test("tapping an already-flagged item removes it entirely (direct undo, Scenario C, no NL correction)", () => {
      let draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-bed-a", "item-blinds");
      draft = setExceptionNote(draft, "space-bed-a", "item-blinds", "Two slats are broken near the window.", "typed");
      draft = toggleException(draft, "space-bed-a", "item-blinds");
      const item = draft.spaces[0].items.find((i) => i.id === "item-blinds");
      assert.equal(item?.hasException, false);
      assert.equal(item?.note, "", "removing an exception must also clear its note");
    });

    await test("a note attaches to the EXACT space+item tapped, with no restated room/item name required", () => {
      let draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-bed-a", "item-blinds");
      draft = setExceptionNote(draft, "space-bed-a", "item-blinds", "Two slats are broken near the window.", "voice");
      const [entry] = collectExceptions(draft);
      assert.equal(entry.spaceName, "Bed Space A");
      assert.equal(entry.itemLabel, "Blinds");
      assert.equal(entry.note, "Two slats are broken near the window.");
      assert.ok(!entry.note.toLowerCase().includes("bed space"), "the note itself must not need to restate the space");
    });

    await test("marking items in three different spaces produces three correctly attributed exceptions (founder Scenario B)", () => {
      let draft = buildExceptionDraft(SUITE_TEMPLATE);
      draft = toggleException(draft, "space-bed-a", "item-blinds");
      draft = setExceptionNote(draft, "space-bed-a", "item-blinds", "Two slats are broken near the window.", "voice");
      draft = toggleException(draft, "space-kitchen", "item-sink");
      draft = setExceptionNote(draft, "space-kitchen", "item-sink", "Leaking underneath.", "voice");
      draft = toggleException(draft, "space-bath-1", "item-toilet");
      draft = setExceptionNote(draft, "space-bath-1", "item-toilet", "Keeps running.", "voice");

      const exceptions = collectExceptions(draft);
      assert.equal(exceptions.length, 3);
      assert.deepEqual(
        exceptions.map((e) => `${e.spaceName} • ${e.itemLabel}`),
        ["Bed Space A • Blinds", "Kitchen • Sink", "Bathroom 1 • Toilet"],
      );
    });

    await test("typing a note after a voice transcript overwrites it and records source 'typed'", () => {
      let draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-kitchen", "item-sink");
      draft = setExceptionNote(draft, "space-kitchen", "item-sink", "leek underneath", "voice");
      draft = setExceptionNote(draft, "space-kitchen", "item-sink", "Leaking underneath.", "typed");
      const item = draft.spaces[1].items[0];
      assert.equal(item.note, "Leaking underneath.");
      assert.equal(item.noteSource, "typed");
    });
  }

  console.log("=== Missing-note soft warning (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, toggleException, findExceptionsMissingNotes } = await import("../exceptionDraft");

    await test("an exception with no note is surfaced as missing, without being auto-populated or blocked", () => {
      const draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-bed-a", "item-blinds");
      const missing = findExceptionsMissingNotes(draft);
      assert.equal(missing.length, 1);
      assert.equal(missing[0].itemId, "item-blinds");
    });

    await test("an exception with a note is not flagged as missing", async () => {
      const { setExceptionNote } = await import("../exceptionDraft");
      let draft = toggleException(buildExceptionDraft(SUITE_TEMPLATE), "space-bed-a", "item-blinds");
      draft = setExceptionNote(draft, "space-bed-a", "item-blinds", "Cracked.", "typed");
      assert.equal(findExceptionsMissingNotes(draft).length, 0);
    });
  }

  console.log("=== Room Reviewed / overall review confirmation (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, setSpaceReviewed, allSpacesReviewed, getDraftProgress } = await import(
      "../exceptionDraft"
    );

    await test("allSpacesReviewed is false until every space is individually marked reviewed", () => {
      let draft = buildExceptionDraft(SUITE_TEMPLATE);
      draft = setSpaceReviewed(draft, "space-bed-a", true);
      draft = setSpaceReviewed(draft, "space-kitchen", true);
      assert.equal(allSpacesReviewed(draft), false);
      draft = setSpaceReviewed(draft, "space-bath-1", true);
      assert.equal(allSpacesReviewed(draft), true);
    });

    await test("the single 'confirm all reviewed' catch-all marks every remaining space in one operation", () => {
      const draft = buildExceptionDraft(SUITE_TEMPLATE);
      const confirmed = { spaces: draft.spaces.map((space) => ({ ...space, reviewed: true })) };
      assert.equal(allSpacesReviewed(confirmed), true);
      assert.equal(getDraftProgress(confirmed).reviewedSpaces, 3);
    });

    await test("an empty template is never reported as fully reviewed (no unit selected yet)", () => {
      assert.equal(allSpacesReviewed(buildExceptionDraft([])), false);
    });
  }

  console.log("=== Zero-issue and multi-issue submission mapping (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, toggleException, setExceptionNote, toSaveResponses } = await import(
      "../exceptionDraft"
    );

    await test("a zero-issue draft produces an EMPTY responses map -- no server row for any untouched item", () => {
      const draft = buildExceptionDraft(SUITE_TEMPLATE);
      assert.deepEqual(toSaveResponses(draft), {});
    });

    await test("a multi-issue draft maps only flagged items, each as 'Needs Attention' with its exact note", () => {
      let draft = buildExceptionDraft(SUITE_TEMPLATE);
      draft = toggleException(draft, "space-bed-a", "item-blinds");
      draft = setExceptionNote(draft, "space-bed-a", "item-blinds", "Two slats are broken near the window.", "voice");
      draft = toggleException(draft, "space-bath-1", "item-toilet");
      draft = setExceptionNote(draft, "space-bath-1", "item-toilet", "Keeps running.", "voice");

      const responses = toSaveResponses(draft);
      assert.equal(Object.keys(responses).length, 2);
      assert.equal(responses["item-blinds"].status, "Needs Attention");
      assert.equal(responses["item-blinds"].notes, "Two slats are broken near the window.");
      assert.equal(responses["item-walls"], undefined, "an untouched item in the same space must not appear");
      assert.equal(responses["item-toilet"].notes, "Keeps running.");
    });
  }

  console.log("=== Draft hydration / autosave round-trip (../exceptionDraft.ts) ===");
  {
    const { buildExceptionDraft, toggleException, setExceptionNote, toSaveResponses, hydrateExceptionDraft } =
      await import("../exceptionDraft");

    await test("a saved draft's responses re-hydrate back into the same marked exceptions (autosave/refresh recovery of recorded exceptions)", () => {
      let original = buildExceptionDraft(SUITE_TEMPLATE);
      original = toggleException(original, "space-kitchen", "item-sink");
      original = setExceptionNote(original, "space-kitchen", "item-sink", "Leaking underneath.", "voice");

      const saved = toSaveResponses(original);
      const rehydrated = hydrateExceptionDraft(SUITE_TEMPLATE, saved);

      const item = rehydrated.spaces.find((s) => s.id === "space-kitchen")!.items.find((i) => i.id === "item-sink")!;
      assert.equal(item.hasException, true);
      assert.equal(item.note, "Leaking underneath.");
    });

    await test("an item absent from the saved responses map re-hydrates as unmarked, not as a false pass", () => {
      const rehydrated = hydrateExceptionDraft(SUITE_TEMPLATE, {});
      assert.ok(rehydrated.spaces.every((space) => space.items.every((item) => !item.hasException)));
    });
  }

  console.log("=== Finalize status derivation (../statusDerivation.ts) ===");
  {
    const { deriveInspectionStatus } = await import("../statusDerivation");

    await test("a draft save (finalize=false) is always 'Scheduled' regardless of review state", () => {
      assert.equal(deriveInspectionStatus(false, false, 0, 5, false), "Scheduled");
      assert.equal(deriveInspectionStatus(false, true, 5, 5, false), "Scheduled");
    });

    await test("exception-only finalize: allSpacesReviewed=true completes the inspection even though most items were never answered", () => {
      // This is the exact bug the exception-only model exposed: under the
      // old formula (answeredCount < totalItemCount), a clean 8-item unit
      // with 0 answered items would have wrongly stayed 'In Progress'.
      assert.equal(deriveInspectionStatus(true, true, 0, 8, false), "Completed");
    });

    await test("exception-only finalize: allSpacesReviewed=false blocks completion even if items happen to be answered", () => {
      assert.equal(deriveInspectionStatus(true, false, 3, 8, false), "In Progress");
    });

    await test("a completed exception-only inspection with a move-in blocker still requires reinspection", () => {
      assert.equal(deriveInspectionStatus(true, true, 1, 8, true), "Reinspection Required");
    });

    await test("legacy path (allSpacesReviewed undefined) falls back to the original answered/total heuristic, unchanged", () => {
      assert.equal(deriveInspectionStatus(true, undefined, 5, 5, false), "Completed");
      assert.equal(deriveInspectionStatus(true, undefined, 3, 5, false), "In Progress");
    });
  }

  console.log("=== AI inspection summary: deterministic reference (../summary.ts) ===");
  {
    const { buildDeterministicInspectionSummary } = await import("../summary");

    await test("zero exceptions produce the exact fast-path sentence (Section 15)", () => {
      const summary = buildDeterministicInspectionSummary({
        unitIdentifier: "101",
        buildingName: "Building A",
        inspectionType: "Checkout Inspection",
        exceptions: [],
      });
      assert.equal(summary, "No exceptions found.");
    });

    await test("multi-issue summary is short, lists every exception, and never invents severity/rooms", () => {
      const summary = buildDeterministicInspectionSummary({
        unitIdentifier: "0-004",
        buildingName: "Building 0",
        inspectionType: "Checkout Inspection",
        exceptions: [
          { spaceName: "Living Room", itemLabel: "Visible damage", note: "Two slats are broken near the window." },
          { spaceName: "Kitchen", itemLabel: "Fixtures and equipment", note: "Leaking underneath." },
          { spaceName: "Bathroom 1", itemLabel: "Fixtures and equipment", note: "Keeps running." },
        ],
      });
      assert.match(summary, /^3 exceptions found in 0-004\./);
      assert.match(summary, /Living Room — Visible damage: Two slats are broken near the window\./);
      assert.match(summary, /Kitchen — Fixtures and equipment: Leaking underneath\./);
      assert.match(summary, /Bathroom 1 — Fixtures and equipment: Keeps running\./);
    });

    await test("an exception with no note is rendered honestly, not fabricated", () => {
      const summary = buildDeterministicInspectionSummary({
        unitIdentifier: "101",
        buildingName: "Building A",
        inspectionType: "Checkout Inspection",
        exceptions: [{ spaceName: "Bed Space A", itemLabel: "Blinds", note: "" }],
      });
      assert.match(summary, /Bed Space A — Blinds \(no note provided\)/);
    });
  }

  console.log("=== AI inspection summary: validation / deterministic fallback (../summary.ts) ===");
  {
    const { buildDeterministicInspectionSummary, validateInspectionSummary } = await import("../summary");

    const context = {
      unitIdentifier: "101",
      buildingName: "Building A",
      inspectionType: "Checkout Inspection",
      exceptions: [{ spaceName: "Bed Space A", itemLabel: "Blinds", note: "Two slats are broken near the window." }],
    };

    await test("the deterministic reference text always validates against its own context", () => {
      const reference = buildDeterministicInspectionSummary(context);
      assert.equal(validateInspectionSummary(reference, context).valid, true);
    });

    await test("a faithful rephrasing using only real facts validates", () => {
      const result = validateInspectionSummary(
        "1 exception found in unit Bed Space A: Blinds are broken near the window.",
        context,
      );
      assert.equal(result.valid, true);
    });

    await test("an empty AI response fails validation (falls back to deterministic)", () => {
      const result = validateInspectionSummary("   ", context);
      assert.equal(result.valid, false);
    });

    await test("an unsupported issue count fails validation", () => {
      const result = validateInspectionSummary("3 issues found in Bed Space A.", context);
      assert.equal(result.valid, false);
      assert.match(result.valid ? "" : result.reason, /count/);
    });

    await test("a hallucinated space name not present in the real exceptions fails validation", () => {
      const result = validateInspectionSummary("1 exception found: Bathroom 3 has broken blinds.", context);
      assert.equal(result.valid, false);
    });

    await test("a reintroduced name-shaped token fails validation (no PII reintroduction)", () => {
      const result = validateInspectionSummary("Jordan mentioned the blinds in Bed Space A are broken.", context);
      assert.equal(result.valid, false);
    });

    await test("a sentence-initial capitalized word that is not a real entity does not false-positive", () => {
      const result = validateInspectionSummary("Overall, 1 exception found in Bed Space A: Blinds are broken.", context);
      assert.equal(result.valid, true);
    });
  }

  console.log("=== Local deterministic AI provider never rephrases the summary (../../ai/localProvider.ts) ===");
  {
    const { LocalDeterministicProvider } = await import("../../ai/localProvider");
    const provider = new LocalDeterministicProvider();

    await test("summarizeInspectionExceptions returns the deterministic reference completely unchanged", async () => {
      const result = await provider.summarizeInspectionExceptions({
        unitIdentifier: "101",
        buildingName: "Building A",
        inspectionType: "Checkout Inspection",
        exceptions: [],
        deterministicSummary: "No exceptions found.",
      });
      assert.equal(result, "No exceptions found.");
    });
  }

  console.log(`\n${passCount} check(s) passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
