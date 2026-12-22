import { createHash } from "node:crypto";

// pure logic for the migration runner: no db or env imports, so it unit-tests without setup

export type MigrationFile = { name: string; sql: string };
export type AppliedMigration = { filename: string; checksum: string };

// line endings are normalized so a CRLF checkout (git autocrlf) and an LF checkout hash the same
export function checksum(sql: string): string {
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n"), "utf8").digest("hex");
}

// pending = files never applied; changed = applied files edited since (ledger rows for deleted files are ignored)
export function planMigrations(files: MigrationFile[], applied: AppliedMigration[]) {
  const sums = new Map(applied.map((a) => [a.filename, a.checksum]));
  const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const pending: string[] = [];
  const changed: string[] = [];
  for (const f of sorted) {
    const sum = sums.get(f.name);
    if (sum === undefined) pending.push(f.name);
    else if (sum !== checksum(f.sql)) changed.push(f.name);
  }
  return { pending, changed };
}

// the runner wraps each file in its own transaction, so new files must not start or end one.
// 001-004 were written before the runner and are immutable, so they are the only exceptions.
const LEGACY = new Set(["001_tables.sql", "002_profile_trigger.sql", "003_proof_photos.sql", "004_profile_name_rules.sql"]);

export function withTransactionControl(files: MigrationFile[]): string[] {
  return files
    .filter((f) => !LEGACY.has(f.name) && /^\s*(begin|commit)\s*;/im.test(f.sql))
    .map((f) => f.name);
}

export const MIGRATE_USAGE =
  "usage: npm run migrate -- [--env <prod|test>] [--baseline <file>] [--apply]\n" +
  "  --apply needs an explicit --env; a bare run is a dry run against prod";

export type MigrateArgs = { env: "prod" | "test"; apply: boolean; baseline?: string };

// strict on purpose: --env=test, typos or stray words must stop the run, not fall back to prod
export function parseMigrateArgs(args: string[]): { ok: true; args: MigrateArgs } | { ok: false; error: string } {
  let env: string | undefined;
  let apply = false;
  let baseline: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--apply") apply = true;
    else if (a === "--env" || a === "--baseline") {
      const v = args[i + 1];
      if (v === undefined || v.startsWith("--")) return { ok: false, error: `${a} needs a value` };
      i++;
      if (a === "--env") env = v;
      else baseline = v;
    } else return { ok: false, error: `unknown argument "${a}"` };
  }
  if (env !== undefined && env !== "prod" && env !== "test") return { ok: false, error: `--env must be prod or test, got "${env}"` };
  if (apply && env === undefined) return { ok: false, error: "--apply needs an explicit --env prod or --env test" };
  return { ok: true, args: { env: env ?? "prod", apply, baseline } };
}
