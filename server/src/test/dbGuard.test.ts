import { describe, test, expect } from "vitest";
import { assertSeparateTestDb } from "./dbGuard";

const prod = {
  SUPABASE_URL: "https://prod.supabase.co",
  DATABASE_URL: "postgresql://postgres.prod:pw@pooler.supabase.com:5432/postgres",
};
const testDb = {
  SUPABASE_URL: "https://test.supabase.co",
  DATABASE_URL: "postgresql://postgres.test:pw@pooler.supabase.com:5432/postgres",
};

describe("assertSeparateTestDb", () => {
  test("throws when the test SUPABASE_URL is missing", () => {
    expect(() =>
      assertSeparateTestDb({ DATABASE_URL: testDb.DATABASE_URL }, prod),
    ).toThrow(/\.env\.test/);
  });

  test("throws when the test SUPABASE_URL equals the real one", () => {
    expect(() =>
      assertSeparateTestDb({ ...testDb, SUPABASE_URL: prod.SUPABASE_URL }, prod),
    ).toThrow(/\.env\.test/);
  });

  //same pooler host is normal on Supabase, so the user part (project ref) must differ too
  test("throws when DATABASE_URL host and user match the real one", () => {
    expect(() =>
      assertSeparateTestDb({ ...testDb, DATABASE_URL: prod.DATABASE_URL }, prod),
    ).toThrow(/\.env\.test/);
  });

  test("passes when both urls differ", () => {
    expect(() => assertSeparateTestDb(testDb, prod)).not.toThrow();
  });

  //no server/.env, e.g. in CI
  test("passes when there is no real env to compare against", () => {
    expect(() => assertSeparateTestDb(testDb, null)).not.toThrow();
  });
});
