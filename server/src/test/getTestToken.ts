import { createClient } from "@supabase/supabase-js";

// user 2 exists only for two-account flows (friends, feed): TEST_USER2_EMAIL / TEST_USER2_PASSWORD
export async function getTestToken(user: 1 | 2 = 1): Promise<{
  token: string;
  userId: string;
}> {
  //a separate client just for tests, so the app's client stays session-free

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  //Stop the test run right away if the keys are missing
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in server/.env.test");
  }

  const client = createClient(supabaseUrl, supabaseAnonKey);

  const prefix = user === 1 ? "TEST_USER" : "TEST_USER2";
  const testEmail = process.env[`${prefix}_EMAIL`];
  const testPassword = process.env[`${prefix}_PASSWORD`];

  if (!testEmail || !testPassword) {
    throw new Error(
      `Missing ${prefix}_EMAIL or ${prefix}_PASSWORD in server/.env.test`,
    );
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: testEmail,
    password: testPassword,
  });

  if (error) {
    throw new Error(error.message);
  }

  const token = data.session.access_token;
  const userId = data.user.id;
  return { token, userId };
}
