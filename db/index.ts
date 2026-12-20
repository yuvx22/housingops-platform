import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import * as schema from "./schema";

// Lazy-initialized: opening the SQLite file must not happen at module import
// time. Render's build step imports every route module to collect page data,
// but the persistent disk holding DATABASE_URL is only mounted at runtime —
// eagerly opening it here crashed `npm run build` on Render even though the
// same build works locally where db/local.db already exists on disk.
let instance: BetterSQLite3Database<typeof schema> | undefined;

function getDb(): BetterSQLite3Database<typeof schema> {
  if (!instance) {
    const sqlite = new Database(process.env.DATABASE_URL ?? "./db/local.db");
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    instance = drizzle(sqlite, { schema });
  }

  return instance;
}

export const db = new Proxy({} as BetterSQLite3Database<typeof schema>, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});
