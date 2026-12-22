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
