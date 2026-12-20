import Anthropic from "@anthropic-ai/sdk";

import { inspectionIssueCategories, inspectionPriorities } from "@/data/inspections";
import { issueAssignedTeams } from "@/data/issues";
import { taskTeams, taskTypes } from "@/data/tasks";

import type {
  AiDraftRequestInput,
  AiIssueTaskSuggestion,
  AiIssueTaskSuggestionInput,
  AiNotesProvider,
  AiRawDraftItem,
  ChatAnswerInput,
  InspectionExceptionSummaryInput,
} from "./types";

// Optional real-AI provider. Only ever instantiated by lib/ai/index.ts when
// ANTHROPIC_API_KEY is set — the app must run fully offline otherwise (see
// LocalDeterministicProvider), so this file must never be imported by
// client code and must never run unless a key is explicitly configured.
const SYSTEM_PROMPT = `You are an inspection-notes structuring assistant for a university housing operations tool.
Convert the RA's free-text inspection notes into structured draft findings.

Rules:
- Only use a "space" value that appears verbatim in the provided list of available spaces. Never invent a space name.
- If a note doesn't clearly belong to one of the available spaces, omit it rather than guessing.
- If the notes contain anything that looks like a resident's name or other personal detail, ignore it entirely — do not include it in "notes" and do not try to "clean it up" into structured data.
- Never invent findings that are not supported by the notes.
- This is a draft only. A human will review, edit, and approve every item before anything is saved — do not phrase output as if it were already final.`;

const DRAFT_ITEMS_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          space: {
            type: "string",
            description: "Exact name of the inspectable space this finding belongs to, copied verbatim from the available spaces list.",
          },
          status: {
            type: "string",
            enum: ["Pass", "Needs Attention", "Failed", "Not Applicable"],
          },
          category: {
            type: "string",
            enum: ["", "Maintenance", "Cleaning", "Paint", "Pest", "Plumbing", "Mold/Moisture", "Furniture", "Appliance", "Safety", "Other"],
          },
          priority: {
            type: "string",
            enum: ["Low", "Medium", "High", "Urgent"],
          },
          moveInBlocker: { type: "boolean" },
          notes: {
            type: "string",
            description: "Concise restatement of the finding. Never include names or personal details.",
          },
        },
        required: ["space", "status", "category", "priority", "moveInBlocker", "notes"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
} as const;

const SUGGESTION_SYSTEM_PROMPT = `You are an issue/task suggestion assistant for a university housing operations tool.
You are given a single Failed or Needs Attention inspection finding and must propose a matching operational Issue, and optionally a follow-up Task.

Rules:
- Only use the finding's own space, category, priority, and notes as given — never invent a different space, category, or fact not present in the input.
- If the notes contain anything that looks like a resident's name or other personal detail, ignore it entirely — do not include it in "description" and do not try to "clean it up" into structured data.
- This is a draft only. A human will review, edit, and approve it (and any task) before anything is saved — do not phrase output as if it were already final.
- Only suggest a task when the finding clearly warrants coordinated follow-up work (e.g. a move-in blocker or a high/urgent failed item) — otherwise set taskSuggested to false and omit "task".`;

const SUGGESTION_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Concise issue title." },
    description: {
      type: "string",
      description: "Concise restatement of the finding. Never include names or personal details.",
    },
    category: { type: "string", enum: [...inspectionIssueCategories] },
    priority: { type: "string", enum: [...inspectionPriorities] },
    moveInBlocker: { type: "boolean" },
    recommendedTeam: { type: "string", enum: [...issueAssignedTeams] },
    taskSuggested: { type: "boolean" },
    task: {
      type: "object",
      properties: {
        title: { type: "string" },
        taskType: { type: "string", enum: [...taskTypes] },
        assignedTeam: { type: "string", enum: [...taskTeams] },
        priority: { type: "string", enum: [...inspectionPriorities] },
        instructions: { type: "string" },
      },
      required: ["title", "taskType", "assignedTeam", "priority", "instructions"],
      additionalProperties: false,
    },
  },
  required: ["title", "description", "category", "priority", "moveInBlocker", "recommendedTeam", "taskSuggested"],
  additionalProperties: false,
} as const;

const CHAT_SYSTEM_PROMPT = `You are the phrasing layer for a university housing operations assistant.
You are given verified operational facts as JSON and a reference answer that is already correct and complete.
Rephrase the reference answer concisely (2-4 sentences) using ONLY the facts provided.
Never add a number, name, building, issue, or claim that is not present in the facts JSON.
If you are unsure how to improve on the reference answer, return it unchanged.`;

const INSPECTION_SUMMARY_SYSTEM_PROMPT = `You are the phrasing layer for a university housing inspection report.
You are given the exact list of exceptions (problems) found during a room-by-room walkthrough and a reference summary that is already correct and complete.
Rephrase the reference summary concisely (1-3 short sentences, no fluff, no invented severity or urgency language) using ONLY the exceptions listed.
Never add a space, item, room, count, or resident/student detail that is not present in the input.
If there are zero exceptions, simply state that none were found.
If you are unsure how to improve on the reference summary, return it unchanged.`;

function configuredModel(): string {
  const name = process.env.ANTHROPIC_MODEL?.trim();
  if (!name) throw new Error("Set ANTHROPIC_MODEL for live requests.");
  return name;
}

export class AnthropicNotesProvider implements AiNotesProvider {
  readonly id = "anthropic" as const;
  private readonly client = new Anthropic();

  async draftInspectionItems({ notes, availableSpaces }: AiDraftRequestInput): Promise<AiRawDraftItem[]> {
    const response = await this.client.messages.create({
      model: configuredModel(),
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: DRAFT_ITEMS_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: `Available spaces on this unit: ${availableSpaces.join(", ")}\n\nInspection notes:\n${notes}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("The AI provider declined to draft this request.");
    }

    const textBlock = response.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("AI provider returned no structured output.");
    }

    const parsed = JSON.parse(textBlock.text) as { items: AiRawDraftItem[] };
    return Array.isArray(parsed.items) ? parsed.items : [];
  }

  async suggestIssueTask(input: AiIssueTaskSuggestionInput): Promise<AiIssueTaskSuggestion> {
    const response = await this.client.messages.create({
      model: configuredModel(),
      max_tokens: 1024,
      system: SUGGESTION_SYSTEM_PROMPT,
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: SUGGESTION_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            unit: input.unitIdentifier,
            building: input.buildingName,
            space: input.spaceName,
            findingLabel: input.itemLabel,
            status: input.status,
            category: input.category || "Maintenance",
            priority: input.priority,
            moveInBlocker: input.moveInBlocker,
            notes: input.notes,
          }),
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("The AI provider declined to suggest an issue for this finding.");
    }

    const textBlock = response.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      throw new Error("AI provider returned no structured output.");
    }

    return JSON.parse(textBlock.text) as AiIssueTaskSuggestion;
  }

  async answerOperationalQuestion(input: ChatAnswerInput): Promise<string> {
    const response = await this.client.messages.create({
      model: configuredModel(),
      max_tokens: 512,
      system: CHAT_SYSTEM_PROMPT,
      output_config: { effort: "low" },
      messages: [
        {
          role: "user",
          content: `Question: ${input.question}\n\nFacts (JSON): ${JSON.stringify(input.facts)}\n\nReference answer: ${input.deterministicAnswer}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("The AI provider declined to phrase this answer.");
    }

    const textBlock = response.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text" || !textBlock.text.trim()) {
      throw new Error("AI provider returned no text output.");
    }

    return textBlock.text.trim();
  }

  async summarizeInspectionExceptions(input: InspectionExceptionSummaryInput): Promise<string> {
    const response = await this.client.messages.create({
      model: configuredModel(),
      max_tokens: 300,
      system: INSPECTION_SUMMARY_SYSTEM_PROMPT,
      output_config: { effort: "low" },
      messages: [
        {
          role: "user",
          content: `Unit: ${input.unitIdentifier} (${input.buildingName})\nInspection type: ${input.inspectionType}\n\nExceptions (JSON): ${JSON.stringify(input.exceptions)}\n\nReference summary: ${input.deterministicSummary}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      throw new Error("The AI provider declined to summarize this inspection.");
    }

    const textBlock = response.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text" || !textBlock.text.trim()) {
      throw new Error("AI provider returned no text output.");
    }

    return textBlock.text.trim();
  }
}
