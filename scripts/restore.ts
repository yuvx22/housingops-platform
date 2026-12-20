import fs from "node:fs";
import path from "node:path";

// Batch 17 -- restores a snapshot produced by scripts/backup.ts.
//
// This is a deliberately manual, destructive operation: it overwrites the
// live database file and uploads directory. It never runs automatically
// (not part of start:deploy or any boot path) and requires an explicit
// --force flag before it touches anything, so a bare invocation is always
// safe to run for inspection.
//
// Usage:
//   npm run db:restore -- <backup-slug-or-path>              (dry run, describes only)
//   npm run db:restore -- <backup-slug-or-path> --force       (actually restores)
//
// Env: DATABASE_URL (default ./db/local.db)
//      UPLOADS_DIR  (default ./storage/uploads)
//      BACKUP_DIR   (default ./backups)

const dbPath = process.env.DATABASE_URL ?? "./db/local.db";
const uploadsDir = process.env.UPLOADS_DIR ?? "./storage/uploads";
const backupRoot = process.env.BACKUP_DIR ?? "./backups";

const args = process.argv.slice(2);
const force = args.includes("--force");
const target = args.find((arg) => arg !== "--force");

function resolveBackupDir(input: string | undefined): string {
  if (!input) {
    throw new Error(
      "Usage: npm run db:restore -- <backup-slug-or-path> [--force]\n" +
        `Available backups in ${backupRoot}: ` +
        (fs.existsSync(backupRoot) ? fs.readdirSync(backupRoot).join(", ") || "(none)" : "(none)"),
    );
  }

  const candidate = input.includes("/") ? input : path.join(backupRoot, input);

  if (!fs.existsSync(candidate) || !fs.existsSync(path.join(candidate, "manifest.json"))) {
    throw new Error(`No backup found at ${candidate} (expected a manifest.json inside it).`);
  }

  return candidate;
}

function main() {
  const backupDir = resolveBackupDir(target);
  const manifest = JSON.parse(fs.readFileSync(path.join(backupDir, "manifest.json"), "utf-8"));

  console.log(`db:restore — backup: ${backupDir}`);
  console.log(`  created at:      ${manifest.createdAt}`);
  console.log(`  database bytes:  ${manifest.database?.bytes ?? "unknown"}`);
  console.log(`  upload files:    ${manifest.uploads?.fileCount ?? 0}`);
  console.log(`  will restore to:`);
  console.log(`    database -> ${path.resolve(dbPath)}`);
  console.log(`    uploads  -> ${path.resolve(uploadsDir)}`);

  if (process.env.NODE_ENV === "production" && process.env.CONFIRM_PRODUCTION_RESTORE !== "yes") {
    throw new Error(
      "Refusing to restore: NODE_ENV=production and CONFIRM_PRODUCTION_RESTORE is not set to " +
        '"yes". This guards against an accidental destructive restore against a live production ' +
        "database. Set CONFIRM_PRODUCTION_RESTORE=yes explicitly if this is really what you want.",
    );
  }

  if (!force) {
    console.log(
      "\nDry run only -- no files were touched. Re-run with --force to actually overwrite " +
        "the live database and uploads directory above.",
    );
    return;
  }

  const backupDbPath = path.join(backupDir, "local.db");
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  fs.copyFileSync(backupDbPath, dbPath);
  // WAL/SHM files from the pre-restore database no longer correspond to
  // the restored file's contents -- remove them so SQLite doesn't try to
  // replay stale write-ahead frames against the newly restored snapshot.
  for (const suffix of ["-shm", "-wal"]) {
    const stale = `${dbPath}${suffix}`;
    if (fs.existsSync(stale)) fs.rmSync(stale);
  }
  console.log(`  restored database -> ${dbPath}`);

  const backupUploadsPath = path.join(backupDir, "uploads");
  if (fs.existsSync(backupUploadsPath)) {
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(path.resolve(uploadsDir)), { recursive: true });
    fs.cpSync(backupUploadsPath, uploadsDir, { recursive: true });
    console.log(`  restored uploads -> ${uploadsDir}`);
  } else {
    console.log("  no uploads/ in this backup -- left the live uploads directory untouched.");
  }

  console.log("\ndb:restore — complete.");
}

try {
  main();
} catch (error) {
  console.error("db:restore — failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
