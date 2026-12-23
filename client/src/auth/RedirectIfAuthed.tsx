import { useEffect } from "react";
import { useLocation, Navigate, Outlet } from "react-router";
import { useAuth } from "./useAuth";
import { useAppLoading } from "../lib/loaderGate";
import { wakeApi } from "../lib/wakeApi";

/**
 * Route guard for logged-out pages (/, /login, /signup).
 *
 * Sends logged-in users to the page they were trying to reach before login
 * (set by RequireAuth), or to /today.
 */
export default function RedirectIfAuthed() {
  const { session } = useAuth();
  const location = useLocation();
  const path = location.state?.from ?? "/today";
  useAppLoading(session === undefined);

  // the API sleeps when idle: start it now, so it is up by the time they log in
  useEffect(() => {
    if (session === null) wakeApi();
  }, [session]);

  if (session === undefined) return null; //Supabase hasn't answered yet

  if (session) return <Navigate to={path} replace />;

  return <Outlet />;
}
