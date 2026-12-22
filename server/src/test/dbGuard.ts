type Env = Record<string, string | undefined>;

//every key the app reads: a missing one would be filled from the real server/.env
export const REQUIRED_KEYS = [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

function parseUrl(name: string, value: string): URL {
  try {
    return new URL(value);
  } catch {
    throw new Error(`server/.env.test ${name} is not a valid url`);
  }
}

//stops integration tests from running against the real Supabase project
export function assertSeparateTestDb(testEnv: Env, prodEnv: Env | null): void {
  for (const key of REQUIRED_KEYS) {
    if (!testEnv[key]) throw new Error(`server/.env.test must set ${key} for a separate test project`);
  }
  const testApi = parseUrl("SUPABASE_URL", testEnv.SUPABASE_URL!);
  const testDb = parseUrl("DATABASE_URL", testEnv.DATABASE_URL!);
  if (!prodEnv) return;

  if (prodEnv.SUPABASE_URL && testApi.host === parseUrl("SUPABASE_URL", prodEnv.SUPABASE_URL).host) {
    throw new Error(
      "server/.env.test SUPABASE_URL is the same as server/.env: tests would write to the real database",
    );
  }

  if (prodEnv.DATABASE_URL) {
    const prodDb = parseUrl("DATABASE_URL", prodEnv.DATABASE_URL);
    if (testDb.host === prodDb.host && testDb.username === prodDb.username) {
      throw new Error(
        "server/.env.test DATABASE_URL points at the same database as server/.env: use a separate Supabase project",
      );
    }
  }
}
