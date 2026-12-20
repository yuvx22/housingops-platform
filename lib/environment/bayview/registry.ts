import { BAYVIEW_CAPABILITIES } from "@/lib/environment/capabilities";
import type { EnvironmentDescriptor } from "@/lib/environment/types";

export const BAYVIEW_ENVIRONMENT_ID = "bayview";

export const BAYVIEW_ENVIRONMENT: EnvironmentDescriptor = {
  id: BAYVIEW_ENVIRONMENT_ID,
  type: "legacy",
  displayName: "Bayview Housing",
  organizationKey: "bayview",
  readOnly: false,
  capabilities: BAYVIEW_CAPABILITIES,
};
