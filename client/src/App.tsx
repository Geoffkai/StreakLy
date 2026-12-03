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

function App() {
  return (
    <>
      <Routes>
        <Route element={<RedirectIfAuthed />}>
          <Route path="/" element={<Landing />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/login" element={<Login />} />
        </Route>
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
