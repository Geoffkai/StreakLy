type Env = Record<string, string | undefined>;

//stops integration tests from running against the real Supabase project
export function assertSeparateTestDb(testEnv: Env, prodEnv: Env | null): void {
  if (!testEnv.SUPABASE_URL) {
    throw new Error("server/.env.test must set SUPABASE_URL for a separate test project");
  }
  if (!prodEnv) return;

  if (testEnv.SUPABASE_URL === prodEnv.SUPABASE_URL) {
    throw new Error(
      "server/.env.test SUPABASE_URL is the same as server/.env: tests would write to the real database",
    );
  }

  if (testEnv.DATABASE_URL && prodEnv.DATABASE_URL) {
    const a = new URL(testEnv.DATABASE_URL);
    const b = new URL(prodEnv.DATABASE_URL);
    if (a.host === b.host && a.username === b.username) {
      throw new Error(
        "server/.env.test DATABASE_URL points at the same database as server/.env: use a separate Supabase project",
      );
    }
  }
}
