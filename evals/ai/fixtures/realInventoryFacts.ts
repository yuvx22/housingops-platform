import { unitBuildings } from "@/data/units";

// Independent ground-truth facts about the app's REAL (Bayview Housing mock)
// inventory, computed directly from data/units.ts's structural inventory --
// deliberately NOT via lib/assistant/groundedAnswers.ts or any other code
// path the Assistant itself uses, so grading a scenario against these facts
// never becomes circular. This module has no database dependency (data/
// units.ts's structural fields are pure, computed at import time), which is
// exactly why it can supply ground truth for the "how many units do we have"
// class of question even though the Assistant's own intent handlers require
// a seeded local database (see lib/queries/units.ts).
//
// This intentionally reads the app's real mock data, not the synthetic
// evals/ai/fixtures/environment.ts fixture -- see the feature-by-feature
// comment on AssistantQaScenario in evals/ai/schema.ts for why.

export function getRealTotalUnitCount(): number {
  return unitBuildings.reduce((total, building) => total + building.totalUnits, 0);
}

export function getRealBuildingCount(): number {
  return unitBuildings.length;
}

export function getRealUnitCountByBuildingName(): Record<string, number> {
  return unitBuildings.reduce<Record<string, number>>((counts, building) => {
    counts[building.name] = building.totalUnits;
    return counts;
  }, {});
}

export function getRealBuildingNames(): string[] {
  return unitBuildings.map((building) => building.name);
}

export function getRealTotalFloorCount(): number {
  return unitBuildings.reduce((total, building) => total + building.floorCount, 0);
}
