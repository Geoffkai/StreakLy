import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

//Stop the server right away if the keys are missing
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in server/.env");
}

/**
 * Server-side Supabase client, used only to verify access tokens.
 * Sessions are off because each request brings its own token.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false, //Don't save a session, each request sends its own token
    autoRefreshToken: false, //Nothing saved, so nothing to refresh
  },
});
