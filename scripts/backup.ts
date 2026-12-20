import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

// Batch 17 -- offline backup for the SQLite file + the uploaded-evidence
// directory that sits beside it on the same Render persistent disk (see
// render.yaml: DATABASE_URL and UPLOADS_DIR both live under /var/data in
// staging/production).
//
// Why db.backup() and not `cp db/local.db backup/`: the app runs SQLite in
// WAL mode (see db/index.ts). Under WAL, the on-disk .db file alone is not
// a consistent snapshot -- committed data can still be sitting in the
// -wal file. A raw file copy can silently produce a backup that's missing
// recent writes or, worse, is internally inconsistent. better-sqlite3's
// native `.backup()` uses SQLite's own online backup API, which is safe to
// run against a live database and always produces a single consistent
// snapshot regardless of WAL state.
//
// Usage: npm run db:backup
// Env:   DATABASE_URL   (default ./db/local.db)
//        UPLOADS_DIR    (default ./storage/uploads)
//        BACKUP_DIR     (default ./backups)

const dbPath = process.env.DATABASE_URL ?? "./db/local.db";
const uploadsDir = process.env.UPLOADS_DIR ?? "./storage/uploads";
const backupRoot = process.env.BACKUP_DIR ?? "./backups";

function timestampSlug(): string {
  // Filesystem-safe, sortable: 2026-08-03T14-05-22Z
  return new Date().toISOString().replace(/:/g, "-").replace(/\.\d+Z$/, "Z");
}

async function backupDatabase(destDir: string): Promise<{ bytes: number }> {
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `Refusing to back up: no database file found at ${dbPath}. ` +
        "Check DATABASE_URL before running this script.",
    );
  }

  const source = new Database(dbPath, { readonly: true });
  const destPath = path.join(destDir, "local.db");

  try {
    await source.backup(destPath);
  } finally {
    source.close();
  }

  return { bytes: fs.statSync(destPath).size };
}

function backupUploads(destDir: string): { fileCount: number; bytes: number } {
  const destUploads = path.join(destDir, "uploads");

  if (!fs.existsSync(uploadsDir)) {
    // Not an error -- a fresh environment may not have any evidence
    // attachments uploaded yet. Record the absence explicitly instead of
    // silently producing an empty directory that looks like data loss.
    return { fileCount: 0, bytes: 0 };
  }

  fs.cpSync(uploadsDir, destUploads, { recursive: true });

  let fileCount = 0;
  let bytes = 0;
  for (const file of fs.readdirSync(destUploads, { recursive: true, withFileTypes: true })) {
    if (file.isFile()) {
      fileCount += 1;
      bytes += fs.statSync(path.join(file.parentPath, file.name)).size;
    }
  }

  return { fileCount, bytes };
}

async function main() {
  const slug = timestampSlug();
  const destDir = path.join(backupRoot, slug);
  fs.mkdirSync(destDir, { recursive: true });

  console.log(`db:backup — writing snapshot to ${destDir}`);

  const dbResult = await backupDatabase(destDir);
  console.log(`  database: ${dbPath} -> local.db (${dbResult.bytes} bytes)`);

  const uploadsResult = backupUploads(destDir);
  console.log(
    uploadsResult.fileCount > 0
      ? `  uploads: ${uploadsDir} -> uploads/ (${uploadsResult.fileCount} files, ${uploadsResult.bytes} bytes)`
      : `  uploads: ${uploadsDir} not found -- skipped (no attachments to back up yet)`,
  );

  const manifest = {
    createdAt: new Date().toISOString(),
    sourceDbPath: path.resolve(dbPath),
    sourceUploadsDir: path.resolve(uploadsDir),
    database: dbResult,
    uploads: uploadsResult,
  };
  fs.writeFileSync(path.join(destDir, "manifest.json"), JSON.stringify(manifest, null, 2));

  console.log(`db:backup — complete. Restore with: npm run db:restore -- ${slug}`);
}

main().catch((error) => {
  console.error("db:backup — failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
