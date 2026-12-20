import { organizations } from "@/db/schema";
import { DEMO_CAPABILITIES } from "@/lib/environment/capabilities";
import { withDemoDb } from "@/lib/environment/demoConnection";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

// The demo environment's identity comes from whatever Blueprint was last
// compiled into db/demo.db (Section 3: "do not assume all future
// environments are named ABC University") -- never hardcoded. Returns null
// when no demo database exists yet, or it exists but nothing has been
// compiled into it (e.g. migrations-only, no organization row).
export function getDemoEnvironmentDescriptor(): EnvironmentDescriptor | null {
  return withDemoDb((db) => {
    const org = db.select().from(organizations).all()[0];
    if (!org) return null;

    return {
      id: `demo-${org.code}`,
      type: "blueprint-demo",
      displayName: org.name,
      organizationKey: org.code,
      readOnly: false,
      capabilities: DEMO_CAPABILITIES,
    } satisfies EnvironmentDescriptor;
  });
}
