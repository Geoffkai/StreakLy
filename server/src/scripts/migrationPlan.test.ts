import { describe, expect, it } from "vitest";
import { checksum, parseMigrateArgs, planMigrations, withTransactionControl } from "./migrationPlan";

const file = (name: string, sql: string) => ({ name, sql });
const row = (name: string, sql: string) => ({ filename: name, checksum: checksum(sql) });

describe("checksum", () => {
  it("is the sha256 hex of the contents", () => {
    expect(checksum("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("ignores line-ending differences between checkouts", () => {
    expect(checksum("a\r\nb\n")).toBe(checksum("a\nb\n"));
  });
});

describe("planMigrations", () => {
  it("lists unapplied files as pending, in name order", () => {
    const files = [file("002_b.sql", "b"), file("003_c.sql", "c"), file("001_a.sql", "a")];
    const plan = planMigrations(files, [row("001_a.sql", "a")]);
    expect(plan).toEqual({ pending: ["002_b.sql", "003_c.sql"], changed: [] });
  });

  it("flags an applied file whose contents changed", () => {
    const files = [file("001_a.sql", "a edited"), file("002_b.sql", "b")];
    const plan = planMigrations(files, [row("001_a.sql", "a"), row("002_b.sql", "b")]);
    expect(plan).toEqual({ pending: [], changed: ["001_a.sql"] });
  });

  it("ignores ledger rows for files no longer on disk", () => {
    const plan = planMigrations([file("002_b.sql", "b")], [row("001_gone.sql", "x")]);
    expect(plan).toEqual({ pending: ["002_b.sql"], changed: [] });
  });
});

describe("withTransactionControl", () => {
  it("allows the legacy files to keep their own begin/commit", () => {
    const files = [file("001_tables.sql", "begin;\ncreate table t();\ncommit;")];
    expect(withTransactionControl(files)).toEqual([]);
  });

  it("reports a new file with a top-level begin or commit", () => {
    const files = [file("006_x.sql", "begin;\nselect 1;\ncommit;"), file("007_y.sql", "select 1;\n  COMMIT ;")];
    expect(withTransactionControl(files)).toEqual(["006_x.sql", "007_y.sql"]);
  });

  it("allows a new file that only mentions commit in a comment or identifier", () => {
    const files = [file("006_x.sql", "-- commit; later\nalter table t add column commit_sha text;")];
    expect(withTransactionControl(files)).toEqual([]);
  });
});

describe("parseMigrateArgs", () => {
  it("treats a bare run as a dry run against prod", () => {
    expect(parseMigrateArgs([])).toEqual({ ok: true, args: { env: "prod", apply: false, baseline: undefined } });
  });

  it("accepts --env test --apply", () => {
    expect(parseMigrateArgs(["--env", "test", "--apply"])).toMatchObject({ ok: true, args: { env: "test", apply: true } });
  });

  it("accepts a baseline run with an explicit env", () => {
    const r = parseMigrateArgs(["--env", "prod", "--baseline", "004_profile_name_rules.sql", "--apply"]);
    expect(r).toEqual({ ok: true, args: { env: "prod", apply: true, baseline: "004_profile_name_rules.sql" } });
  });

  it("rejects --apply without --env, with or without a baseline", () => {
    expect(parseMigrateArgs(["--apply"]).ok).toBe(false);
    expect(parseMigrateArgs(["--baseline", "004_profile_name_rules.sql", "--apply"]).ok).toBe(false);
  });

  it("rejects the --env=test form, typos and stray words", () => {
    expect(parseMigrateArgs(["--env=test", "--apply"]).ok).toBe(false);
    expect(parseMigrateArgs(["--aply"]).ok).toBe(false);
    expect(parseMigrateArgs(["test"]).ok).toBe(false);
  });

  it("rejects a bad or missing value", () => {
    expect(parseMigrateArgs(["--env", "staging"]).ok).toBe(false);
    expect(parseMigrateArgs(["--env"]).ok).toBe(false);
    expect(parseMigrateArgs(["--baseline", "--apply"]).ok).toBe(false);
  });
});
