import { getOperationalClock } from "@/lib/clock";
import { getHousingTasks } from "@/lib/queries/tasks";

import type { KnowledgeAnswer } from "../types";

export function overdueTasks(): KnowledgeAnswer {
  const today = getOperationalClock("legacy").today();
  const overdue = getHousingTasks().filter((task) => task.status !== "Completed" && (task.status === "Overdue" || task.dueDate < today));
  const sample = overdue.slice(0, 6);

  return {
    intentLabel: "tasks.overdue",
    deterministicAnswer:
      overdue.length === 0
        ? "No tasks are currently overdue."
        : `${overdue.length} task${overdue.length === 1 ? " is" : "s are"} currently overdue${sample.length ? `, including ${sample.map((task) => task.title).join("; ")}` : ""}.`,
    facts: { metric: "overdue_tasks", value: overdue.length, sample: sample.map((task) => ({ id: task.id, title: task.title })), provenance: ["tasks"] },
    citations: sample.map((task) => ({ label: task.title, href: `/tasks/${task.id}` })),
  };
}
