import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { setCacheUser } from "../lib/api";
import { AuthContext } from "./useAuth";

/**
 * Holds the Supabase session and shares it through AuthContext.
 *
 * Wrap the app with this once (see main.tsx). Read it with useAuth().
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined); //storage of session, undefined = Supabase hasn't answered yet, null=logged out, Session = logged in

  useEffect(() => {
    // Supabase calls this right away with the saved session (if any),
    // then again on every login, logout, and token refresh.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setCacheUser(newSession?.user.id); // logged out or another account: start from nothing
      setSession(newSession);
    });

    // Stop listening when the provider unmounts, so we don't leak listeners.
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext value={{ session }}>{children}</AuthContext>;
}
