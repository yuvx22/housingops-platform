import fs from "node:fs";

import { assertNotProtectedDatabasePath } from "../lib/testing/protectedDatabasePaths";
import { E2E_MAIN_DB, E2E_SIMULATION_DB_PATH } from "../playwright.config";

// Runs once after the whole e2e suite finishes, pass or fail (Phase 3B
// closeout fix, 2026-09-07). Deletes ONLY the database file(s) THIS run
// created itself -- never a pre-existing database, and never by
// pattern-matching a filename that merely "looks temporary."
//
// - The simulation e2e database is always generated fresh per run (see
//   playwright.config.ts), so it is always safe -- and correct -- to
//   delete here; leaving it behind would leak a temp file per run forever.
// - The main application database is deleted only if THIS run generated it
//   (`E2E_MAIN_DB.generated`). If it came from an explicit `DATABASE_URL`
//   (CI's job-level env, or a developer's own override), this bootstrap
//   didn't create it and has no business deleting it -- that path belongs
//   to whoever set it.
function deleteDatabaseFile(targetPath: string, context: string): void {
  // Re-validated immediately before deletion, even though both paths were
  // already validated at creation time in playwright.config.ts -- cheap
  // defense-in-depth so a future bug in path generation can never turn this
  // teardown into something that deletes a real database.
  assertNotProtectedDatabasePath(targetPath, context);

  for (const suffix of ["", "-shm", "-wal"]) {
    const file = `${targetPath}${suffix}`;
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

export default function globalTeardown() {
  if (E2E_MAIN_DB.generated) {
    deleteDatabaseFile(E2E_MAIN_DB.path, "the e2e run's main application database (teardown)");
  }
  deleteDatabaseFile(E2E_SIMULATION_DB_PATH, "the e2e run's simulation database (teardown)");
}
