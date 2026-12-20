import { getDailyReadinessSummary } from "@/lib/reports/daily-summary";

import type { KnowledgeAnswer } from "../types";

// Preserves the exact deterministic answer text/logic of the pre-Sprint-19/20
// "risk" and "today" intents (previously in lib/assistant/groundedAnswers.ts)
// byte-for-byte, so existing behavior (and the e2e/eval scenarios that
// depend on it) is unchanged -- only the surrounding architecture changed.
// "Today" genuinely spans tasks/issues/inspections at once, which is why it
// lives in its own cross-domain module rather than under a single domain.

export function riskSummary(): KnowledgeAnswer {
  const { topRiskBuildings } = getDailyReadinessSummary();
  const atRisk = topRiskBuildings.filter((building) => building.riskScore > 0);

  const deterministicAnswer =
    atRisk.length === 0
      ? "No buildings currently show elevated risk — no blockers or unresolved issues stand out today."
      : `The highest-risk buildings right now are ${atRisk
          .map((building) => `${building.buildingName} (risk ${building.riskScore}, ${building.blockerCount} blocker${building.blockerCount === 1 ? "" : "s"}, ${building.openIssueCount} open issue${building.openIssueCount === 1 ? "" : "s"})`)
          .join("; ")}. Risk is scored as blockers×3 + open issues + not-yet-inspected units.`;

  return {
    intentLabel: "readiness.risk",
    deterministicAnswer,
    facts: { topRiskBuildings: atRisk, provenance: ["readiness", "issues"] },
    citations: atRisk.map((building) => ({
      label: `${building.buildingName} — risk ${building.riskScore}`,
      href: `/units/${building.buildingId}`,
    })),
    suggestedActions: atRisk.slice(0, 1).map((building) => ({
      label: `Review ${building.buildingName}`,
      href: `/units/${building.buildingId}`,
    })),
  };
}

export function todaySummary(date?: string): KnowledgeAnswer {
  const { date: resolvedDate, tasksDueToday, urgentIssues, inspectionsScheduledToday } = getDailyReadinessSummary(date);
  const sampleTasks = tasksDueToday.slice(0, 5);
  const sampleIssues = urgentIssues.slice(0, 5);

  const deterministicAnswer = `Today (${resolvedDate}) there ${tasksDueToday.length === 1 ? "is" : "are"} ${tasksDueToday.length} task${tasksDueToday.length === 1 ? "" : "s"} due, ${urgentIssues.length} urgent open issue${urgentIssues.length === 1 ? "" : "s"}, and ${inspectionsScheduledToday.length} inspection${inspectionsScheduledToday.length === 1 ? "" : "s"} scheduled.`;

  return {
    intentLabel: "daily.today",
    deterministicAnswer,
    facts: {
      date: resolvedDate,
      tasksDueTodayCount: tasksDueToday.length,
      urgentIssueCount: urgentIssues.length,
      inspectionsScheduledTodayCount: inspectionsScheduledToday.length,
      sampleTasks: sampleTasks.map((task) => ({ id: task.id, title: task.title, priority: task.priority })),
      sampleIssues: sampleIssues.map((issue) => ({ id: issue.id, title: issue.title, priority: issue.priority })),
      provenance: ["tasks", "issues", "inspections"],
    },
    citations: [
      ...sampleTasks.map((task) => ({ label: `Task: ${task.title}`, href: `/tasks/${task.id}` })),
      ...sampleIssues.map((issue) => ({ label: `Issue: ${issue.title}`, href: `/issues/${issue.id}` })),
    ],
  };
}

// A more precise sibling of todaySummary for questions that specifically
// ask about tasks (not the full today bundle) -- see the Cycle 18 baseline's
// AI-OPS-015 note about the bundled answer being only a partial match for a
// task-specific question.
export function tasksDueTodayCount(date?: string): KnowledgeAnswer {
  const { date: resolvedDate, tasksDueToday } = getDailyReadinessSummary(date);
  const sample = tasksDueToday.slice(0, 5);

  return {
    intentLabel: "tasks.due_today_count",
    deterministicAnswer: `${tasksDueToday.length} task${tasksDueToday.length === 1 ? " is" : "s are"} due today (${resolvedDate}).`,
    facts: { metric: "tasks_due_today", value: tasksDueToday.length, date: resolvedDate, provenance: ["tasks"] },
    citations: sample.map((task) => ({ label: `Task: ${task.title}`, href: `/tasks/${task.id}` })),
  };
}
