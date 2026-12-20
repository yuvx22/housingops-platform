import { execFileSync } from "node:child_process";

import { E2E_MAIN_DB, E2E_SIMULATION_DB_PATH } from "../playwright.config";

// Runs once before the whole e2e suite (Phase 3B closeout fix, 2026-09-07 --
// see docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md for why this exists).
//
// 1. Prepares the main application database. If playwright.config.ts
//    generated a brand-new path (the default local case -- nothing set
//    `DATABASE_URL`), that file doesn't exist yet and must be migrated +
//    seeded before the webServer boots against it. If instead an explicit
//    `DATABASE_URL` was already set (CI's job-level env, or a developer's
//    own override), it's assumed already prepared -- CI's own workflow
//    already runs `db:migrate` + `db:seed` against that exact path as an
//    explicit prior step, and redoing it here would just be redundant, not
//    wrong, but skipping keeps this bootstrap's own responsibility limited
//    to exactly the case it exists to fix.
// 2. Resets the isolated e2e-only simulation database to its deterministic
//    baseline (destroy + reseed + reset clock), exactly as before Phase 3B's
//    closeout fix -- just against this run's freshly generated, unique path
//    instead of a fixed shared one, so parallel/repeated local runs can't
//    collide on it either.
//
// Both shell out via `npx` rather than dynamically importing application
// source directly -- Playwright's own config/setup module loader doesn't
// share Next.js's path-alias (`@/...`) resolution, so a direct import of
// application source here fails at the module-loading level, not the logic
// level.
export default function globalSetup() {
  if (E2E_MAIN_DB.generated) {
    const env = { ...process.env, DATABASE_URL: E2E_MAIN_DB.path };

    execFileSync("npx", ["drizzle-kit", "migrate"], {
      cwd: process.cwd(),
      env,
      stdio: "inherit",
    });
    execFileSync("npx", ["tsx", "db/seed/index.ts"], {
      cwd: process.cwd(),
      env,
      stdio: "inherit",
    });
  }

  execFileSync("npx", ["tsx", "scripts/simulation/reset.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, HOUSINGOPS_TEST_SIMULATION_DB_PATH: E2E_SIMULATION_DB_PATH },
    stdio: "inherit",
  });
}
