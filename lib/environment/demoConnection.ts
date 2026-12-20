import fs from "node:fs";

import { openDemoDb, resolveDefaultDemoDbPath, type DemoDb } from "@/lib/blueprint/demoDb";

// Demo database connections must NEVER be cached across requests (Sprint
// 23, Section 15). Blueprint Lite's Reset action deletes db/demo.db and its
// WAL/SHM sidecars outright (lib/blueprint/demoDb.ts's resetDemoDb); a
// long-lived cached better-sqlite3 handle from before that delete would
// keep reading/writing the orphaned old file descriptor instead of the
// freshly-regenerated one once Generate runs again -- exactly the kind of
// stale-caching bug Section 15 requires eliminating rather than documenting
// as acceptable. So every call here opens a fresh connection and the caller
// closes it when done (see withDemoDb below). Opening a small SQLite file
// is inexpensive; this trades a little connection churn for correctness,
// which is the right tradeoff Section 22 explicitly allows ("avoid
// UNNECESSARY churn," not "never open a connection").

export function demoDatabaseExists(): boolean {
  return fs.existsSync(resolveDefaultDemoDbPath());
}

// Opens a fresh demo connection and guarantees it's closed afterward, even
// if `fn` throws. Returns null (rather than throwing) when no demo database
// file exists yet -- "no demo environment available, generate one through
// Blueprint locally" (Section 5), never a fallback to any other database.
export function withDemoDb<T>(fn: (db: DemoDb) => T): T | null {
  if (!demoDatabaseExists()) return null;

  const db = openDemoDb();
  try {
    return fn(db);
  } finally {
    db.$client.close();
  }
}
