import { hallucinationTrapsScenarios } from "./hallucinationTraps";
import { inspectionExtractionScenarios } from "./inspectionExtraction";
import { issueTaskSuggestionScenarios } from "./issueTaskSuggestion";
import { multiHopScenarios } from "./multiHop";
import { operationalFactsScenarios } from "./operationalFacts";
import { permissionsScenarios } from "./permissions";
import { privacyAdversarialScenarios } from "./privacyAdversarial";
import { terminologyRedactionScenarios } from "./terminologyRedaction";

import type { EvalScenario } from "../schema";

export const allScenarios: EvalScenario[] = [
  ...operationalFactsScenarios,
  ...multiHopScenarios,
  ...inspectionExtractionScenarios,
  ...terminologyRedactionScenarios,
  ...issueTaskSuggestionScenarios,
  ...permissionsScenarios,
  ...hallucinationTrapsScenarios,
  ...privacyAdversarialScenarios,
];

export {
  hallucinationTrapsScenarios,
  inspectionExtractionScenarios,
  issueTaskSuggestionScenarios,
  multiHopScenarios,
  operationalFactsScenarios,
  permissionsScenarios,
  privacyAdversarialScenarios,
  terminologyRedactionScenarios,
};
