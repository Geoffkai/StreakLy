import { createClient } from "@supabase/supabase-js";

export async function getTestToken(): Promise<{
  token: string;
  userId: string;
}> {
  //a separate client just for tests, so the app's client stays session-free

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  //Stop the test run right away if the keys are missing
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in server/.env");
  }

  const client = createClient(supabaseUrl, supabaseAnonKey);

  const testEmail = process.env.TEST_USER_EMAIL;
  const testPassword = process.env.TEST_USER_PASSWORD;

  if (!testEmail || !testPassword) {
    throw new Error(
      "Missing TEST_USER_EMAIL or TEST_USER_PASSWORD in server/.env",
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
