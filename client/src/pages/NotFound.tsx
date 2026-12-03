import { Link } from "react-router";
import { useAuth } from "../auth/useAuth";
import AuthShell from "../components/auth/AuthShell";
import { BTN_PRIMARY } from "../components/ui/classes";

// Any address no route matches. Same shell as the auth pages, so it works signed in or out.
export default function NotFound() {
  const { session } = useAuth();
  // signed in: straight back to Today. Otherwise the home page (which also sends a signed-in user to Today,
  // so it's right even while the session is still being checked)
  const home = session ? { to: "/today", label: "Back to Today" } : { to: "/", label: "Go to the home page" };

  return (
    <AuthShell title="Page not found">
      <title>Page not found · StreakLy</title>
      <p className="-mt-3 mb-6 text-center text-[14.5px] text-ink-2">
        The link may be old, or the address may have a typo.
      </p>
      {/* the streak row from the brand panel, with a gap: the one day that isn't here */}
      <div aria-hidden className="mb-8 flex justify-center gap-2 desk:hidden">
        {Array.from({ length: 3 }, (_, i) => (
          <span key={i} className="size-8 rounded-[24%] bg-ember" />
        ))}
        <span className="size-8 rounded-[24%] border-2 border-dashed border-ink-3" />
        {Array.from({ length: 3 }, (_, i) => (
          <span key={i} className="size-8 rounded-[24%] bg-ember" />
        ))}
      </div>
      <Link to={home.to} className={`${BTN_PRIMARY} w-full`}>
        {home.label}
      </Link>
    </AuthShell>
  );
}
