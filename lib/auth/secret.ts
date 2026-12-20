import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Auto-generated, gitignored dev secret so session cookies survive server
// restarts without requiring any manual .env setup. Set AUTH_SECRET in the
// environment to override (required for any real deployment).
const LOCAL_SECRET_PATH = join(process.cwd(), "db", "auth-secret.local");

let cachedSecret: string | null = null;

export function getAuthSecret() {
  if (process.env.AUTH_SECRET) {
    return process.env.AUTH_SECRET;
  }

  if (cachedSecret) {
    return cachedSecret;
  }

  if (existsSync(LOCAL_SECRET_PATH)) {
    cachedSecret = readFileSync(LOCAL_SECRET_PATH, "utf8").trim();
    return cachedSecret;
  }

  const generated = randomBytes(32).toString("hex");

  try {
    writeFileSync(LOCAL_SECRET_PATH, generated, "utf8");
  } catch (cause) {
    // Most commonly hit on a read-only or ephemeral filesystem (typical of
    // serverless/staging/production hosts) — turn a confusing fs error into
    // an actionable one instead of leaving it to surface on first login.
    throw new Error(
      "AUTH_SECRET is not set, and HousingOps could not auto-generate a local " +
        `dev secret at ${LOCAL_SECRET_PATH} (the filesystem is likely read-only ` +
        "or ephemeral, which is normal for a staging/production host). Set the " +
        "AUTH_SECRET environment variable explicitly for this deployment — see " +
        ".env.example and docs/DEPLOYMENT_READINESS.md.",
      { cause },
    );
  }

  cachedSecret = generated;
  return generated;
}
