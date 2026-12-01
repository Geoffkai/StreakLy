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
import AppLayout from "./components/app/AppLayout";

function App() {
  return (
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
    </Routes>
  );
}

export default App;
