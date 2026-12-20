import { cookies } from "next/headers";

import { createDemoRepository } from "@/lib/environment/demo/repository";
import { createBayviewRepository } from "@/lib/environment/bayview/repository";
import { BAYVIEW_ENVIRONMENT_ID } from "@/lib/environment/bayview/registry";
import { listAvailableEnvironments } from "@/lib/environment/registry";
import { createSimulationRepository } from "@/lib/environment/simulation/repository";
import type { EnvironmentDescriptor, OperationalRepository } from "@/lib/environment/types";

// The one place the application asks "what housing environment am I
// operating in?" (Sprint 23, Section 1). Every operational page calls this
// (directly or via getActiveRepository below) instead of importing
// data/units.ts or a demo module itself -- centralizing the decision here
// is what keeps `if (demo) {...} else {...}` blocks out of every page.
export const ENVIRONMENT_COOKIE = "housingops_environment";

// Pure selection logic, pulled out of resolveActiveEnvironment below so it
// can be unit-tested without a Next.js request context (`cookies()` throws
// outside one). An invalid, unavailable, or missing environment id always
// resolves to Bayview -- never a crash, never a silent guess at a
// different demo environment (Section 4: "invalid environment identifiers
// fail safely").
export function pickEnvironment(
  available: EnvironmentDescriptor[],
  requestedId: string | undefined,
): EnvironmentDescriptor {
  const bayview = available.find((environment) => environment.id === BAYVIEW_ENVIRONMENT_ID)!;
  if (!requestedId) return bayview;
  return available.find((environment) => environment.id === requestedId) ?? bayview;
}

export async function resolveActiveEnvironment(): Promise<EnvironmentDescriptor> {
  const available = listAvailableEnvironments();
  const cookieStore = await cookies();
  const requestedId = cookieStore.get(ENVIRONMENT_COOKIE)?.value;
  return pickEnvironment(available, requestedId);
}

export async function getActiveRepository(): Promise<OperationalRepository> {
  const descriptor = await resolveActiveEnvironment();
  if (descriptor.type === "blueprint-demo") return createDemoRepository(descriptor);
  if (descriptor.type === "simulation") return createSimulationRepository(descriptor);
  return createBayviewRepository(descriptor);
}
