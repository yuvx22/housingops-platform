import type {
  InspectionIssueCategory,
  InspectionItemStatus,
  InspectionPriority,
} from "@/data/inspections";
import type { IssueAssignedTeam } from "@/data/issues";
import type { TaskTeam, TaskType } from "@/data/tasks";

// Raw, unvalidated shape a drafting provider returns. "space" is whatever
// the provider believes the finding belongs to — it may not exist on the
// unit's real layout (hallucination) and must be validated by the caller
// before it reaches a human reviewer.
export type AiRawDraftItem = {
  space: string;
  status: InspectionItemStatus;
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

export type AiProviderId = "local-deterministic" | "anthropic";

export type AiDraftRequestInput = {
  notes: string;
  availableSpaces: string[];
};

// A single Failed/Needs Attention inspection finding, handed to a provider
// to propose an Issue (and optionally a Task) from. The provider only
// phrases/organizes — it never invents facts not present in this input.
export type AiIssueTaskSuggestionInput = {
  unitIdentifier: string;
  buildingName: string;
  spaceName: string;
  itemLabel: string;
  status: "Failed" | "Needs Attention";
  category: InspectionIssueCategory | "";
  priority: InspectionPriority;
  moveInBlocker: boolean;
  notes: string;
};

export type AiIssueTaskSuggestion = {
  title: string;
  description: string;
  category: InspectionIssueCategory;
  priority: InspectionPriority;
  moveInBlocker: boolean;
  recommendedTeam: IssueAssignedTeam;
  taskSuggested: boolean;
  task?: {
    title: string;
    taskType: TaskType;
    assignedTeam: TaskTeam;
    priority: InspectionPriority;
    instructions: string;
  };
};

// Supervisor chat grounding — a citation always points back to a real
// record/page the asking user could already see through the normal UI.
export type ChatCitation = { label: string; href: string };
export type ChatSuggestedAction = { label: string; href: string };

// The chat's app-layer intent handler always computes the correct answer
// itself from real queries first (deterministicAnswer). A provider may
// only rephrase it using the supplied facts — it must never add facts,
// numbers, or names that aren't present in `facts`.
export type ChatAnswerInput = {
  question: string;
  intentLabel: string;
  deterministicAnswer: string;
  facts: unknown;
};

// Sprint 24: a short, post-submission report over the exceptions an RA
// recorded during an exception-only walkthrough. Follows the same
// "phrasing layer, never fact source" pattern as ChatAnswerInput above —
// deterministicSummary is already correct and complete (built in app code
// from the real recorded exceptions in lib/inspection/summary.ts); the
// provider may only rephrase it using the exceptions listed, never invent a
// new space, item, count, or resident detail.
export type InspectionExceptionSummaryInput = {
  unitIdentifier: string;
  buildingName: string;
  inspectionType: string;
  exceptions: { spaceName: string; itemLabel: string; note: string }[];
  deterministicSummary: string;
};

// Every AI capability in this app — notes drafting, issue/task suggestion,
// and supervisor-chat phrasing — implements this single interface so the
// rest of the app (validation, review UI, audit logging) never needs to
// know which engine produced an output. Swap providers in lib/ai/index.ts
// only.
export interface AiNotesProvider {
  readonly id: AiProviderId;
  draftInspectionItems(input: AiDraftRequestInput): Promise<AiRawDraftItem[]>;
  suggestIssueTask(input: AiIssueTaskSuggestionInput): Promise<AiIssueTaskSuggestion>;
  answerOperationalQuestion(input: ChatAnswerInput): Promise<string>;
  summarizeInspectionExceptions(input: InspectionExceptionSummaryInput): Promise<string>;
}
