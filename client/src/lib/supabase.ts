import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Fail at startup with a clear message instead of a confusing error later.
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in client/.env",
  );
}

/**
 * Shared Supabase client for the browser.
 *
 * Import this instead of calling createClient() again. One client means one
 * session, one token refresh timer, and one auth listener.
 *
 * @throws If VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing from client/.env.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
