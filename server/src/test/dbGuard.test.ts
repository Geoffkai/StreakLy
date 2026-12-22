import { describe, test, expect } from "vitest";
import { assertSeparateTestDb } from "./dbGuard";

const prod = {
  SUPABASE_URL: "https://prod.supabase.co",
  SUPABASE_ANON_KEY: "prod-anon",
  SUPABASE_SERVICE_ROLE_KEY: "prod-service",
  DATABASE_URL: "postgresql://postgres.prod:pw@pooler.supabase.com:5432/postgres",
};
const testDb = {
  SUPABASE_URL: "https://test.supabase.co",
  SUPABASE_ANON_KEY: "test-anon",
  SUPABASE_SERVICE_ROLE_KEY: "test-service",
  DATABASE_URL: "postgresql://postgres.test:pw@pooler.supabase.com:5432/postgres",
};

describe("assertSeparateTestDb", () => {
  test("throws when the test SUPABASE_URL is missing", () => {
    expect(() =>
      assertSeparateTestDb({ ...testDb, SUPABASE_URL: undefined }, prod),
    ).toThrow(/\.env\.test/);
  });

  //a missing key would be silently filled from the real server/.env by dotenv/config
  test("throws when DATABASE_URL is missing", () => {
    const { DATABASE_URL, ...rest } = testDb;
    expect(() => assertSeparateTestDb(rest, prod)).toThrow(/\.env\.test.*DATABASE_URL/);
  });

  test("throws when SUPABASE_SERVICE_ROLE_KEY is missing", () => {
    const { SUPABASE_SERVICE_ROLE_KEY, ...rest } = testDb;
    expect(() => assertSeparateTestDb(rest, prod)).toThrow(/\.env\.test.*SUPABASE_SERVICE_ROLE_KEY/);
  });

  test("throws when SUPABASE_URL differs only by case or trailing slash", () => {
    expect(() =>
      assertSeparateTestDb({ ...testDb, SUPABASE_URL: "HTTPS://Prod.supabase.co/" }, prod),
    ).toThrow(/\.env\.test/);
  });

  test("throws when a url is malformed", () => {
    expect(() => assertSeparateTestDb({ ...testDb, DATABASE_URL: "not a url" }, prod)).toThrow(/\.env\.test/);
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
