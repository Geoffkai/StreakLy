import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";

/**
 * Current Supabase session.
 * undefined = still loading, null = logged out, Session = logged in.
 */
type AuthValue = { session: Session | null | undefined };

export const AuthContext = createContext<AuthValue | null>(null);

/**
 * Reads the current session from AuthProvider.
 *
 * @returns The auth value: `{ session }`.
 * @throws If called outside <AuthProvider>, so a missing provider fails loudly
 *         instead of acting like a logged-out user.
 */
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return value;
}
