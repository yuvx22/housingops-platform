import type { PillVersionStatus } from "@/db/schema";

import { finding, type Finding } from "./findings";
import { normalizeKey } from "./normalize";
import type {
  BlueprintAnchorDate,
  BlueprintCalendarMilestone,
  BlueprintPolicy,
  BlueprintRoleConfig,
  BlueprintWorkflow,
} from "./types";

// Deterministic validation for the Pill/DNA sections widened in Sprint 25
// (Workflow, Policy, Role, Calendar Template, Anchor Dates, and the
// standalone Pill-version status model). No workbook sheet feeds these yet
// (see build.ts's comment at the call site) -- these functions are wired
// into buildBlueprint() now anyway, over always-empty arrays, so the
// pipeline is genuinely exercised end to end rather than left as floating,
// untested logic for Sprint 26/27 to discover doesn't actually work.
//
// AI never decides whether any of this is structurally valid (Section 14) --
// these are the same kind of plain, deterministic, rule-based checks as
// build.ts's DUPLICATE_KEY/ORPHAN_REFERENCE findings, just over the newer
// DNA sections.

const KNOWN_ROLE_KEYS = ["ra", "operations", "supervisor", "admin", "vendor_coordinator"];

const WORKFLOW_TYPE_VALUES = [
  "checkout",
  "inspection",
  "reinspection",
  "early_move_in",
  "late_move_out",
  "maintenance",
  "readiness",
];

const POLICY_TYPE_VALUES = ["readiness", "evidence", "approval", "escalation", "exception"];

export function validateRoleDNA(roles: BlueprintRoleConfig[]): Finding[] {
  const findings: Finding[] = [];
  const seen = new Set<string>();
  for (const role of roles) {
    const key = normalizeKey(role.roleKey);
    if (!KNOWN_ROLE_KEYS.includes(key)) {
      findings.push(finding("ERROR", "UNKNOWN_ROLE", `Role DNA: "${role.roleKey}" is not a recognized HousingOps role (expected one of: ${KNOWN_ROLE_KEYS.join(", ")}).`));
      continue;
    }
    if (seen.has(key)) {
      findings.push(finding("WARNING", "DUPLICATE_KEY", `Role DNA: duplicate role_key "${role.roleKey}".`));
      continue;
    }
    seen.add(key);
  }
  return findings;
}

export function validateWorkflowDNA(workflows: BlueprintWorkflow[]): Finding[] {
  const findings: Finding[] = [];
  const seen = new Set<string>();
  for (const workflow of workflows) {
    const key = normalizeKey(workflow.key);
    if (seen.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Workflow DNA: duplicate workflow key "${workflow.key}".`));
      continue;
    }
    seen.add(key);
    if (!WORKFLOW_TYPE_VALUES.includes(workflow.workflowType)) {
      findings.push(
        finding(
          "ERROR",
          "UNKNOWN_WORKFLOW_TYPE",
          `Workflow DNA "${workflow.key}": workflow_type "${workflow.workflowType}" must be one of: ${WORKFLOW_TYPE_VALUES.join(", ")}.`,
        ),
      );
    }
  }
  return findings;
}

export function validatePolicyDNA(policies: BlueprintPolicy[], workflows: BlueprintWorkflow[]): Finding[] {
  const findings: Finding[] = [];
  const workflowKeys = new Set(workflows.map((w) => normalizeKey(w.key)));
  const seen = new Set<string>();
  for (const policy of policies) {
    const key = normalizeKey(policy.key);
    if (seen.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Policy DNA: duplicate policy key "${policy.key}".`));
      continue;
    }
    seen.add(key);
    if (!POLICY_TYPE_VALUES.includes(policy.policyType)) {
      findings.push(
        finding(
          "ERROR",
          "UNKNOWN_POLICY_TYPE",
          `Policy DNA "${policy.key}": policy_type "${policy.policyType}" must be one of: ${POLICY_TYPE_VALUES.join(", ")}.`,
        ),
      );
    }
    if (policy.appliesToWorkflowKey && !workflowKeys.has(normalizeKey(policy.appliesToWorkflowKey))) {
      findings.push(
        finding(
          "ERROR",
          "ORPHAN_REFERENCE",
          `Policy DNA "${policy.key}": appliesToWorkflowKey "${policy.appliesToWorkflowKey}" does not match any declared workflow.`,
          undefined,
          "Add a matching Workflow DNA entry, or remove this policy's workflow reference.",
        ),
      );
    }
  }
  return findings;
}

export function validateCalendarDNA(
  milestones: BlueprintCalendarMilestone[],
  anchors: BlueprintAnchorDate[],
): Finding[] {
  const findings: Finding[] = [];

  const anchorKeys = new Set<string>();
  for (const anchor of anchors) {
    const key = normalizeKey(anchor.key);
    if (anchorKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Anchor Dates: duplicate anchor key "${anchor.key}".`));
      continue;
    }
    anchorKeys.add(key);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor.date)) {
      findings.push(finding("ERROR", "MALFORMED_ANCHOR_DATE", `Anchor Date "${anchor.key}": "${anchor.date}" is not an ISO date (YYYY-MM-DD).`));
    }
  }

  const milestoneKeys = new Set<string>();
  const dependsOn = new Map<string, string>();
  for (const milestone of milestones) {
    const key = normalizeKey(milestone.key);
    if (milestoneKeys.has(key)) {
      findings.push(finding("ERROR", "DUPLICATE_KEY", `Calendar Template: duplicate milestone key "${milestone.key}".`));
      continue;
    }
    milestoneKeys.add(key);

    const trigger = milestone.trigger;
    if (trigger.type === "relative_to_anchor") {
      if (!anchorKeys.has(normalizeKey(trigger.anchorKey))) {
        findings.push(
          finding(
            "ERROR",
            "ORPHAN_REFERENCE",
            `Milestone "${milestone.key}": anchorKey "${trigger.anchorKey}" does not match any declared Anchor Date.`,
            undefined,
            "Add a matching Anchor Date, or fix this milestone's anchorKey.",
          ),
        );
      }
      if (!Number.isInteger(trigger.offsetDays)) {
        findings.push(finding("ERROR", "INVALID_OFFSET", `Milestone "${milestone.key}": offsetDays "${String(trigger.offsetDays)}" must be a whole number of days (may be negative).`));
      }
    } else if (trigger.type === "fixed_recurring") {
      if (!Number.isInteger(trigger.month) || trigger.month < 1 || trigger.month > 12) {
        findings.push(finding("ERROR", "INVALID_RECURRING_RULE", `Milestone "${milestone.key}": month "${String(trigger.month)}" must be 1-12.`));
      }
      if (!Number.isInteger(trigger.day) || trigger.day < 1 || trigger.day > 31) {
        findings.push(finding("ERROR", "INVALID_RECURRING_RULE", `Milestone "${milestone.key}": day "${String(trigger.day)}" must be 1-31.`));
      }
    } else if (trigger.type === "dependency_gated") {
      dependsOn.set(key, normalizeKey(trigger.dependsOnMilestoneKey));
    }
  }

  // Dependency references must point at a real milestone, checked only
  // after every milestone key is known (a milestone may depend on one
  // declared later in the same sheet).
  for (const [key, dependsOnKey] of dependsOn) {
    if (!milestoneKeys.has(dependsOnKey)) {
      findings.push(
        finding(
          "ERROR",
          "ORPHAN_REFERENCE",
          `Milestone "${key}": dependsOnMilestoneKey "${dependsOnKey}" does not match any declared milestone.`,
          undefined,
          "Add the missing milestone, or fix this dependency reference.",
        ),
      );
    }
  }

  // Dependency cycle detection (Section 14: "dependency cycles where
  // detectable") -- plain DFS with a recursion-stack set, standard and
  // sufficient for the tiny graphs a Calendar Template will realistically
  // have; not intended to scale to an arbitrary generic graph algorithm.
  const visited = new Set<string>();
  const inStack = new Set<string>();
  const cyclic = new Set<string>();
  function visit(key: string) {
    if (cyclic.has(key) || !dependsOn.has(key)) return;
    if (inStack.has(key)) {
      cyclic.add(key);
      return;
    }
    if (visited.has(key)) return;
    visited.add(key);
    inStack.add(key);
    const next = dependsOn.get(key);
    if (next) visit(next);
    inStack.delete(key);
  }
  for (const key of dependsOn.keys()) visit(key);
  for (const key of cyclic) {
    findings.push(finding("ERROR", "DEPENDENCY_CYCLE", `Milestone "${key}" is part of a dependency cycle -- milestones cannot depend on themselves, directly or transitively.`));
  }

  return findings;
}

// --- Pill version/status foundation (Section 7/14) --------------------------
// Not part of the Blueprint tree at all (no workbook populates a version
// record) -- this validates the standalone lifecycle state shape
// (db/schema.ts's pillVersions table) so a future version-creation service
// (Sprint 27+) has an already-tested invariant to call, per Section 7's
// "design the schema/domain foundation now."
export type PillVersionRecordForValidation = {
  status: PillVersionStatus;
  approvedAt: string | null;
  activatedAt: string | null;
  supersededAt: string | null;
};

export function validatePillVersionStatus(record: PillVersionRecordForValidation): Finding[] {
  const findings: Finding[] = [];
  const { status, approvedAt, activatedAt, supersededAt } = record;

  const expectByStatus: Record<PillVersionStatus, { approvedAt: boolean; activatedAt: boolean; supersededAt: boolean }> = {
    draft: { approvedAt: false, activatedAt: false, supersededAt: false },
    validating: { approvedAt: false, activatedAt: false, supersededAt: false },
    rejected: { approvedAt: false, activatedAt: false, supersededAt: false },
    approved: { approvedAt: true, activatedAt: false, supersededAt: false },
    active: { approvedAt: true, activatedAt: true, supersededAt: false },
    superseded: { approvedAt: true, activatedAt: true, supersededAt: true },
  };

  const expected = expectByStatus[status];
  const actual = { approvedAt: approvedAt !== null, activatedAt: activatedAt !== null, supersededAt: supersededAt !== null };

  (Object.keys(expected) as (keyof typeof expected)[]).forEach((field) => {
    if (expected[field] && !actual[field]) {
      findings.push(finding("ERROR", "MALFORMED_VERSION_STATUS", `Pill version status "${status}" requires ${field} to be set.`));
    }
    if (!expected[field] && actual[field]) {
      findings.push(finding("ERROR", "MALFORMED_VERSION_STATUS", `Pill version status "${status}" must not have ${field} set.`));
    }
  });

  return findings;
}
