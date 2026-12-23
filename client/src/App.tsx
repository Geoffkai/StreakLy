import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router";
import SignUp from "./pages/SignUp";
import Login from "./pages/Login";
import RequireAuth from "./auth/RequireAuth";
import RedirectIfAuthed from "./auth/RedirectIfAuthed";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import { AppLoader } from "./components/ui/LogoLoader";
import { useAppLoading } from "./lib/loaderGate";

// the app shell, logged-in pages and the reset flow load on demand, so landing visitors skip the sound engine, charts and Spotify picker
const AppLayout = lazy(() => import("./components/app/AppLayout"));
const Today = lazy(() => import("./pages/Today"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Subjects = lazy(() => import("./pages/Subjects"));
const SubjectTopics = lazy(() => import("./pages/SubjectTopics"));
const ImportForm5 = lazy(() => import("./pages/ImportForm5"));
const Insights = lazy(() => import("./pages/Insights"));
const Socials = lazy(() => import("./pages/Socials"));
const Profile = lazy(() => import("./pages/Profile"));

// shown while a page chunk downloads: counts as an app-level wait (the wait ends when this unmounts)
function RouteLoading() {
  useAppLoading(true);
  return null;
}

/**
 * App route table.
 *
 * Guards are layout routes: they run first, then render the child page
 * through <Outlet />. AppLayout adds the app nav around the logged-in pages.
 */
function App() {
  return (
    <>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          {/* Logged-out only. Logged-in users get sent to /today. */}
          <Route element={<RedirectIfAuthed />}>
            <Route path="/" element={<Landing />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/login" element={<Login />} />
          </Route>
          {/* Logged-in only. Logged-out users get sent to /login. */}
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/today" element={<Today />} />
              <Route path="/subjects" element={<Subjects />} />
              <Route path="/subjects/import" element={<ImportForm5 />} />
              <Route path="/subjects/:id" element={<SubjectTopics />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/socials" element={<Socials />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Route>
          <Route path="/forgot-password" element={<ForgotPassword />} />
          {/* No guard on purpose: the reset link's temporary session would make RedirectIfAuthed bounce them to /today. */}
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* anything else, signed in or out */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {/* one loader for app-level waits (auth check, subject colours), on top of every route */}
      <AppLoader />
    </>
  );
}

export default App;
