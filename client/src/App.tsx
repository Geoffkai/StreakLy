import { Routes, Route } from "react-router";
import SignUp from "./pages/SignUp";
import Login from "./pages/Login";
import Today from "./pages/Today";
import RequireAuth from "./auth/RequireAuth";
import RedirectIfAuthed from "./auth/RedirectIfAuthed";
import Landing from "./pages/Landing";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Subjects from "./pages/Subjects";
import SubjectTopics from "./pages/SubjectTopics";
import Insights from "./pages/Insights";
import Socials from "./pages/Socials";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";
import AppLayout from "./components/app/AppLayout";
import { AppLoader } from "./components/ui/LogoLoader";

/**
 * App route table.
 *
 * Guards are layout routes: they run first, then render the child page
 * through <Outlet />. AppLayout adds the app nav around the logged-in pages.
 */
function App() {
  return (
    <>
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
      {/* one loader for app-level waits (auth check, subject colours), on top of every route */}
      <AppLoader />
    </>
  );
}

export default App;
