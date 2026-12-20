import { defineConfig, devices } from "@playwright/test";

import { resolveE2EDatabasePath } from "./lib/testing/protectedDatabasePaths";

// Main application database for the e2e run (Phase 3B closeout fix,
// 2026-09-07). See lib/testing/protectedDatabasePaths.ts and
// docs/testing/E2E_LOCAL_DB_POLLUTION_INVENTORY.md for the full history:
// this used to be nothing at all -- `npm run test:e2e` run locally with no
// `DATABASE_URL` set silently fell back to db/index.ts's own default
// (./db/local.db), which is how real checkout/issue rows ended up in the
// founder's actual database from ordinary local e2e runs over several
// weeks. Now:
// - CI (and any caller that already sets DATABASE_URL) is honored as-is --
//   CI already migrates/seeds that exact path itself as an explicit prior
//   step ("Prepare local app state" in .github/workflows/ci.yml), so
//   nothing about CI's behavior changes.
// - The default local case -- `npm run test:e2e` with nothing set, exactly
//   the case that caused the historical pollution -- generates a brand-new,
//   unique, guarded temp path automatically. A developer never has to
//   remember to set anything, and repeated/parallel local runs can never
//   collide on the same file.
// Either way, resolveE2EDatabasePath validates the result against every
// known founder/production database path before returning it, so even an
// explicit-but-wrong override (e.g. a developer accidentally exporting
// DATABASE_URL=db/local.db) fails closed instead of silently running.
export const E2E_MAIN_DB = resolveE2EDatabasePath({
  envValue: process.env.DATABASE_URL,
  label: "main",
  context: "the e2e run's main application database",
});

// Isolated simulation database for the e2e suite ONLY -- never the
// founder's real db/simulation.db. Always freshly generated per run (never
// taken from an env var, unlike the main database above), so parallel or
// repeated local runs can never collide on it the way a single fixed shared
// path could before this fix. Seeded to its deterministic baseline by
// e2e/global-setup.ts before any test runs, and read by the running app via
// HOUSINGOPS_TEST_SIMULATION_DB_PATH below (the same override mechanism
// lib/simulation/db.ts already honors for lib/simulation/__tests__/run.ts).
// SIMULATION_MODE_ENABLED=true is test-only config for this webServer
// process -- `npm run start` sets NODE_ENV=production, which
// lib/simulation/authorization.ts's production-safety gate would otherwise
// correctly refuse (see lib/simulation/__tests__/run.ts's
// "accidental-production-enablement guard" tests) -- this does not change,
// and is unrelated to, any real Render environment variable.
export const E2E_SIMULATION_DB = resolveE2EDatabasePath({
  envValue: undefined,
  label: "simulation",
  context: "the e2e run's simulation database",
});
export const E2E_SIMULATION_DB_PATH = E2E_SIMULATION_DB.path;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://127.0.0.1:3000",
    // Always spawn a fresh server bound to the isolated databases above,
    // in CI and locally alike -- reusing an already-running server (e.g. a
    // developer's own `npm run dev` or a stale `npm run start`, left
    // running for manual QA) would silently point the e2e suite at
    // whatever database THAT process happens to be using, bypassing every
    // guarantee above. This was the second half of the historical
    // pollution mechanism, not just the missing DATABASE_URL: even a
    // correctly-isolated DATABASE_URL here would never have reached an
    // already-running server. If port 3000 is already occupied, this now
    // fails the run loudly (EADDRINUSE) instead of silently testing against
    // the wrong database -- the "fail closed" behavior this fix requires.
    reuseExistingServer: false,
    timeout: 180 * 1000,
    env: {
      DATABASE_URL: E2E_MAIN_DB.path,
      HOUSINGOPS_TEST_SIMULATION_DB_PATH: E2E_SIMULATION_DB_PATH,
      SIMULATION_MODE_ENABLED: "true",
    },
  },
});
