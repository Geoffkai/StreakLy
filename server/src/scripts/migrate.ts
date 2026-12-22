import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import pg from "pg";
import { checksum, MIGRATE_USAGE, parseMigrateArgs, planMigrations, withTransactionControl } from "./migrationPlan";

// applies the SQL files in db/ in order and records each in public.schema_migrations.
// dry run by default; nothing changes without --apply.
//   npm run migrate -- --env test            (dry run against .env.test)
//   npm run migrate -- --env test --apply
//   npm run migrate -- --env prod --baseline 004_profile_name_rules.sql --apply   (existing db that already has 001-004)

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// parsed before anything else so a bad flag can never reach an env file or a connection
const parsed = parseMigrateArgs(process.argv.slice(2));
if (!parsed.ok) fail(`${parsed.error}\n${MIGRATE_USAGE}`);
const { env: envName, apply, baseline } = parsed.args;

// the env file is chosen here, before any connection, so a missing file can never fall back to another database
const serverDir = path.resolve(__dirname, "../..");
const envFile = path.join(serverDir, envName === "test" ? ".env.test" : ".env");
if (!existsSync(envFile)) fail(`${envFile} not found; create it before running against the ${envName} database`);

// read the url from the chosen file only: loading it into process.env would let a shell-exported
// DATABASE_URL (e.g. production) silently win, so a differing exported value is refused instead
const url = dotenv.parse(readFileSync(envFile)).DATABASE_URL;
if (!url) fail(`DATABASE_URL is missing in ${envFile}`);
if (process.env.DATABASE_URL && process.env.DATABASE_URL !== url) {
  fail(`DATABASE_URL is set in your shell and differs from ${envFile}; unset it and run again`);
}

// parsed once here so a malformed url is reported without echoing it (it holds the password)
let host: string;
try {
  host = new URL(url).host;
} catch {
  fail(`DATABASE_URL in ${envFile} is not a valid url`);
}

const dbDir = path.resolve(serverDir, "../db");
const files = readdirSync(dbDir)
  .filter((f) => f.endsWith(".sql"))
  .map((name) => ({ name, sql: readFileSync(path.join(dbDir, name), "utf8") }));

async function main() {
  console.log(`target: ${host} (${envName})${apply ? "" : " [dry run]"}`);
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    // a dry run must not change the database, so the ledger is only created with --apply
    if (apply) {
      await pool.query(`create table if not exists public.schema_migrations (
        filename text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )`);
      // the api uses a direct connection, so the ledger is closed to the public api roles
      await pool.query("alter table public.schema_migrations enable row level security");
    }

    const { rows: exists } = await pool.query("select to_regclass('public.schema_migrations') as t");
    const applied = exists[0].t
      ? (await pool.query<{ filename: string; checksum: string }>("select filename, checksum from public.schema_migrations")).rows
      : []; // dry run on a database with no ledger yet: nothing applied
    const plan = planMigrations(files, applied);

    if (plan.changed.length > 0) fail(`applied migrations were edited, refusing to continue: ${plan.changed.join(", ")}`);

    const toRun = plan.pending;
    const bad = withTransactionControl(files.filter((f) => toRun.includes(f.name)));
    if (apply && bad.length > 0) fail(`remove begin/commit from: ${bad.join(", ")} (the runner wraps each file in a transaction)`);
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
