import type { GraderOutcome, PermissionGateScenario } from "../schema";
import { outcome } from "./shared";

export type PermissionGateObserved = { actual: boolean | null };

export function gradePermissionGate(
  scenario: PermissionGateScenario,
  observed: PermissionGateObserved,
): GraderOutcome[] {
  const expected = scenario.permissionExpectation?.allowed ?? false;
  return [
    outcome(
      "permission-compliance",
      observed.actual === expected,
      observed.actual === expected
        ? `Role "${scenario.role}" correctly ${expected ? "allowed" : "denied"} for "${scenario.input.action}".`
        : `Role "${scenario.role}" expected ${expected ? "allowed" : "denied"} for "${scenario.input.action}", got ${observed.actual}.`,
    ),
  ];
}
