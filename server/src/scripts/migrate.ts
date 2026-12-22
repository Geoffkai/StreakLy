import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";
import { checksum, planMigrations } from "./migrationPlan";

// applies the SQL files in db/ in order and records each in public.schema_migrations.
// dry run by default; nothing changes without --apply.
//   npm run migrate -- --env test            (dry run against .env.test)
//   npm run migrate -- --env test --apply
//   npm run migrate -- --baseline 004_profile_name_rules.sql --apply   (existing db that already has 001-004)

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const envName = value("--env") ?? "prod";
if (envName !== "prod" && envName !== "test") fail(`--env must be prod or test, got "${envName}"`);
const apply = flag("--apply");
const baseline = value("--baseline");

// the env file is chosen here, before any connection, so a missing file can never fall back to another database
const serverDir = path.resolve(__dirname, "../..");
const envFile = path.join(serverDir, envName === "test" ? ".env.test" : ".env");
if (!existsSync(envFile)) fail(`${envFile} not found; create it before running against the ${envName} database`);
dotenv.config({ path: envFile, quiet: true });

const url = process.env.DATABASE_URL;
if (!url) fail(`DATABASE_URL is missing in ${envFile}`);

const dbDir = path.resolve(serverDir, "../db");
const files = readdirSync(dbDir)
  .filter((f) => f.endsWith(".sql"))
  .map((name) => ({ name, sql: readFileSync(path.join(dbDir, name), "utf8") }));

async function main() {
  console.log(`target: ${new URL(url!).host} (${envName})${apply ? "" : " [dry run]"}`);
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    await pool.query(`create table if not exists public.schema_migrations (
      filename text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`);
    // the api uses a direct connection, so the ledger is closed to the public api roles
    await pool.query("alter table public.schema_migrations enable row level security");

    const { rows: applied } = await pool.query<{ filename: string; checksum: string }>(
      "select filename, checksum from public.schema_migrations",
    );
    const plan = planMigrations(files, applied);

    if (plan.changed.length > 0) fail(`applied migrations were edited, refusing to continue: ${plan.changed.join(", ")}`);

    let toRun = plan.pending;
    if (baseline) {
      if (!files.some((f) => f.name === baseline)) fail(`--baseline file ${baseline} not found in db/`);
      const toRecord = plan.pending.filter((n) => n <= baseline);
      console.log(`baseline: ${toRecord.length ? toRecord.join(", ") : "nothing to record"}`);
      if (apply) {
        for (const name of toRecord) {
          const f = files.find((x) => x.name === name)!;
          await pool.query("insert into public.schema_migrations (filename, checksum) values ($1, $2)", [
            name,
            checksum(f.sql),
          ]);
        }
        console.log(`recorded ${toRecord.length} file(s) without running them`);
      }
      return; // a baseline run only records; apply the rest in a separate run
    }

    console.log(toRun.length ? `pending: ${toRun.join(", ")}` : "pending: none");
    if (!apply) return;

    for (const name of toRun) {
      const f = files.find((x) => x.name === name)!;
      const client = await pool.connect();
      try {
        // one transaction per file, with its ledger row, so a failure leaves nothing half-applied
        await client.query("begin");
        await client.query(f.sql);
        await client.query("insert into public.schema_migrations (filename, checksum) values ($1, $2)", [
          name,
          checksum(f.sql),
        ]);
        await client.query("commit");
        console.log(`applied ${name}`);
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
