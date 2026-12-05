import { useLocation, Navigate, Outlet } from "react-router";
import { useAuth } from "./useAuth";
import { useAppLoading } from "../lib/loaderGate";

/**
 * Route guard for pages that need a Logged-in user.
 *
 * Sends Logged-out users to /login and saves where they were going in
 * `state.from`, so RedirectIfAuthed can send them back after login.
 */
export default function RequireAuth() {
  const { session } = useAuth();
  const location = useLocation();
  // a slow session check (token refresh) gets the app loader instead of a blank screen
  useAppLoading(session === undefined);

  // app paper already, so the background doesn't change colour when AppLayout takes over
  if (session === undefined) return <div className="app-theme min-h-dvh bg-paper" />;

  // `replace` so the Back button doesn't return to a page they can't see.
  if (session === null)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return <Outlet />;
}
