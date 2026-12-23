# StreakLy Code Guide

How the StreakLy code fits together, plus detailed notes on the files that make up its core.

Use this guide three ways:

1. **To read the codebase.** Start with [Project map](#1-project-map) and [How the pieces connect](#2-how-the-pieces-connect). The map names the folders that matter and says what each holds.
2. **To look up a core file.** [File reference](#4-file-reference) covers the app entry, routing, sign-in, the landing page, and the server's setup, auth and subjects code. Each entry has a *Suggested comments* block. Most of those comments were added to the code on 2026-12-06 (commit `940e4a5`). A few differ in wording or sit in another file; where a block and the code differ, the code is right. They are not left to paste.
3. **To submit the activity.** [Section 6](#6-function-and-comment-list-lms-submission) is the list of functions and their comments for the LMS.

**What the file reference does not cover.** Section 4 was written for the first features (auth, landing page, subjects). The later features have no per-file entry: the app screens (Today, Subjects, Insights, Socials, Profile), the sound engine, the installable app, and the topics, sessions, progress, reports, plans, friends, feed and profile APIs. The [Project map](#1-project-map) and its two tables say where each one lives and what it does. For the API routes see [API.md](API.md), and for the reasons behind design choices see [STREAKLY-DEVLOG.md](STREAKLY-DEVLOG.md).

Section 5, [Maintainability notes](#5-maintainability-notes), lists comments that were wrong, leftover template code, and repeated code. These are the "legacy code" issues. Most are fixed, and each note says which.

---

## 0. Commenting conventions

These follow common practice in professional TypeScript/React teams.

### The rule: comment the *why*, not the *what*

The code already says *what* it   does. A comment should say what the code **can't**: the reason, the rule it follows, or what breaks if someone changes it.

```ts
// Bad: repeats the code
setLoading(true); // set loading to true

// Good: explains a decision a reader would question
// No navigate() here: RedirectIfAuthed sees the new session and redirects for us.
```

### Three kinds of comments

| Kind | Syntax | Where | Purpose |
| --- | --- | --- | --- |
| **Doc comment** (TSDoc) | `/** ... */` | Directly above an exported function, component, type, or constant | Shows up when you hover the name in VS Code. Say what it is, what it needs, and what it returns. |
| **Inline comment** | `//` | Above or beside one tricky line | Says why that line exists. |
| **File header** | `/** ... */` at the top | Only in files whose purpose isn't clear from the name | One or two sentences on the file's job. Most files don't need one. |

In JSX, use `{/* ... */}` inside the markup. In SQL, use `--`. In CSS, use `/* ... */`.

### TSDoc tags (use only when they add something)

| Tag | Meaning | Example |
| --- | --- | --- |
| `@param name` | What an argument is | `@param token - The Supabase access token` |
| `@returns` | What comes back | `@returns The profile row, or 404` |
| `@throws` | When it throws | `@throws If VITE_SUPABASE_URL is missing` |
| `@remarks` | Extra detail or a gotcha | `@remarks Runs before every protected route` |
| `@example` | Short usage | `@example <AuthShell title="Log in">...</AuthShell>` |

For React components, describe the props in the type, not with `@param`:

```tsx
type AuthShellProps = {
  /** Heading shown above the form. */
  title: string;
  /** The form or message for this page. */
  children: ReactNode;
};
```

### Marker tags

| Tag | Use for |
| --- | --- |
| `// TODO:` | Planned work that isn't done yet |
| `// FIXME:` | Known bug or wrong behavior |
| `// NOTE:` | Important context a future reader must not miss |

### Don't comment

- Obvious lines (`const navigate = useNavigate();`)
- Every Tailwind class
- Code that's commented out (delete it; Git keeps the history)
- Your name or the date (Git records both)

### Comment or commit message?

| Put it in a code comment when | Put it in the commit message when |
| --- | --- |
| A reader needs it while looking at that line | A reader needs it to understand the change |
| It explains a rule, reason, or gotcha that still applies | It explains why the code changed at that time |
| Example: why `user_id` is in a `WHERE` clause | Example: why subjects were split into routes, controller, and model |

---

## 1. Project map

```text
StreakLy/
├── client/                 React app (what the user sees). Deployed to Vercel.
│   ├── public/             Static files served as-is: logos, PWA icons, manifest.webmanifest, launch video.
│   ├── index.html          HTML shell; loads fonts, the manifest and main.tsx.
│   ├── vite.config.ts      Build tool config (React + Tailwind plugins).
│   ├── vercel.json         Sends every URL to index.html; adds anti-framing and other security headers.
│   └── src/
│       ├── main.tsx        Entry point: mounts React with router + auth.
│       ├── App.tsx         The route table: which URL shows which page.
│       ├── index.css       Design tokens, animations, custom Tailwind utilities, the laptop breakpoint.
│       ├── lib/            Shared code: API helper and cache, Supabase client, install prompt, loader gate, dates.
│       │   └── sound/      Web Audio engine, focus sound layers, chimes, save sounds, Spotify link parsing.
│       ├── auth/           Login state + route guards.
│       ├── pages/          One file per URL (Landing, Login, Today, Subjects, ...).
│       └── components/     Pieces of pages, one folder per page or feature (see the table below).
├── server/                 Express API. Deployed to Render.
│   └── src/
│       ├── index.ts        Starts the app on a port.
│       ├── app.ts          Builds the app: CORS, JSON body, routers, health checks, error handler.
│       ├── config/db.ts    PostgreSQL connection pool.
│       ├── lib/            supabase.ts (token checks), storage.ts (proof photos), validation.ts, dbErrors.ts.
│       ├── middleware/     Code that runs before routes (requireAuth).
│       ├── <feature>/      One folder per API area: routes, controller, model and tests (see the table below).
│       ├── scripts/        seed.ts (demo data) and streak.ts (give the demo user a long streak).
│       └── test/           Helper that signs in the test accounts.
├── db/                     SQL scripts, run in order in the Supabase SQL Editor (001 to 004).
├── docs/                   Product docs, requirements, dev log, this guide.
│   └── submission/         Test specification, test datasets, demo script, data handling and sample logins.
├── design/                 Design files and mockups. Kept on the author's machine only (git-ignored).
├── .husky/ + commitlint    Checks commit messages follow "type(scope): summary".
└── .gitmessage             Commit message template.
```

**Server features.** Each folder holds `<name>.routes.ts` (URLs), `<name>.controller.ts` (HTTP and status codes) and `<name>.model.ts` (SQL), plus a test file. Every route in them goes through `requireAuth`.

| Folder | Mounted at | One-liner |
| --- | --- | --- |
| `profile/` | `/me` | Read the profile and all-time stats, rename, delete the account. |
| `subjects/` | `/subjects` | List, add, rename and archive subjects. |
| `topics/` | `/topics` | List, add, edit and archive topics with estimated hours. |
| `sessions/` | `/sessions` | Log, list and delete sessions; sharing; proof photo upload, attach and removal. |
| `progress/` | `/progress` | Current and longest streak, study calendar, estimate against actual per topic. |
| `reports/` | `/reports` | Weekly report and estimation trend. |
| `plans/` | `/plans` | A day's plan: read it, add or remove topics. |
| `friends/` | `/friends` | Search users, send and answer requests, list and remove friends. |
| `feed/` | `/feed` | Friends' shared sessions, and adding or removing a reaction. |

**Client components.** `src/components/` has one folder per page or feature.

| Folder | One-liner |
| --- | --- |
| `app/` | `AppLayout`: the shell around logged-in pages (bottom tab bar or laptop sidebar, running-session bar). |
| `auth/` | `AuthShell`: layout shared by the auth pages. |
| `landing/` | Sections of the public landing page. |
| `today/` | Today page parts: plan list, week strip, timers, focus view, sound mixer, Spotify picker, streak badge and milestones sheet. |
| `topics/` | Estimate fields and progress bars for the topics page. |
| `insights/` | This week, estimate against actual, weekly report, estimation trend, session history, study calendar, CSV export. |
| `socials/` | Friends list, requests, search, feed and reactions. |
| `profile/` | Profile header, streak card, all-time stats, account settings, install row. |
| `proof/` | `ProofButton`: pick, shrink and upload a proof photo. |
| `install/` | "Add to home screen" button and card. |
| `ui/` | Shared pieces: loader, skeletons, empty state, shared class strings, subject colours. |

**Suggested README line per folder** (if your instructor wants folder-level docs, put a short `README.md` in each, or paste these into the root README):

| Folder | One-liner |
| --- | --- |
| `client/src/auth/` | Holds the current login session and the route guards that use it. |
| `client/src/pages/` | Top-level screens. Each file matches one route in `App.tsx`. |
| `client/src/components/` | Reusable pieces of pages, grouped by the page that uses them. |
| `client/src/lib/` | Shared helpers: API calls and cache, Supabase setup, install prompt, sound engine. |
| `server/src/middleware/` | Express middleware that runs before route handlers. |
| `server/src/subjects/` | Subjects API, split into routes (URLs), controller (HTTP), and model (SQL). The other feature folders follow the same split. |
| `db/` | Database schema. Files are numbered and must run in order. |

---

## 2. How the pieces connect

### Signing up

```
SignUp.tsx ─ supabase.auth.signUp({ email, password, options.data.name })
      │
      ▼
Supabase Auth inserts a row into auth.users (name saved in raw_user_meta_data)
      │
      ▼
db/002 trigger on_auth_user_created ─ inserts matching row into public.profiles
```

### Logging in and route guards

```
Login.tsx ─ signInWithPassword() ─▶ Supabase
                                        │ fires onAuthStateChange
                                        ▼
AuthProvider.tsx stores the session ─▶ useAuth() gives it to any component
                                        │
       ┌────────────────────────────────┴───────────────────────────┐
RedirectIfAuthed (/, /login, /signup)                RequireAuth (/today, /subjects, ...)
  logged in  → go to /today (or where they were)       logged out → go to /login
```

### Calling the API

```
client ─ GET /me  (header: Authorization: Bearer <token>)
            │
server  requireAuth ─ supabase.auth.getUser(token) ─ sets res.locals.userId (app.ts mounts the routers)
            │
        /me route ─ profile controller reads this user's row from profiles
```

### Handling a subjects request

```
client ─ PATCH /subjects/:id  (header: Authorization: Bearer <token>)
            │
subjects.routes.ts      requireAuth runs first for every /subjects route
            │
subjects.controller.ts  validates input and chooses the HTTP status
            │
subjects.model.ts       runs SQL limited to this user's rows
```

### The session has three states

Used across `auth/` and `ResetPassword.tsx`. Worth knowing before reading any of them.

| Value | Meaning | What guards do |
| --- | --- | --- |
| `undefined` | Supabase hasn't answered yet | Render nothing (avoids a flash of the wrong page) |
| `null` | Logged out | Redirect or show logged-out UI |
| `Session` | Logged in | Show the page |

---

## 3. Environment variables

Copy `client/.env.example` and `server/.env.example` to `.env` in the same folder and fill in the values. Both apps stop at startup with an error if a required Supabase or database value is missing. For the server that includes `SUPABASE_SERVICE_ROLE_KEY`.

| App | Variable | Used in | Purpose |
| --- | --- | --- | --- |
| client | `VITE_SUPABASE_URL` | `lib/supabase.ts` | Supabase project URL |
| client | `VITE_SUPABASE_ANON_KEY` | `lib/supabase.ts` | Public key. Safe in the browser; the database's rules decide access. |
| client | `VITE_API_URL` | `lib/api.ts` | Base URL of the Express API |
| server | `DATABASE_URL` | `config/db.ts` | PostgreSQL connection string |
| server | `SUPABASE_URL` | `lib/supabase.ts`, `lib/storage.ts`, tests | Same project URL, for token checks and photo storage |
| server | `SUPABASE_ANON_KEY` | `lib/supabase.ts`, `test/getTestToken.ts` | Same public key |
| server | `CLIENT_ORIGIN` | `app.ts` | Which site may call the API (CORS). Defaults to `http://localhost:5173`. |
| server | `PORT` | `index.ts` | Port to listen on. Defaults to 3000. |
| server | `SUPABASE_SERVICE_ROLE_KEY` | `lib/storage.ts`, `scripts/seed.ts`, `sessions/proof.test.ts` | Proof photo storage and the Auth admin API. Server only. |
| server | `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` (and `TEST_USER2_*`, `TEST_USER3_*`) | `test/getTestToken.ts`, `scripts/seed.ts`, `scripts/streak.ts` | Demo accounts for `npm run test:integration` (read from `server/.env.test`), `npm run seed` and `npm run streak` (the streak script reads only `TEST_USER3_EMAIL` and the other two emails, to refuse a clash) |

---

## 4. File reference

Format for each file: **Purpose**, then **Functions/exports**, then **Suggested comments** (already in the code since 2026-12-06).

Files with an entry here: `main.tsx`, `App.tsx`, `vercel.json`, `lib/supabase.ts`, the four files in `auth/`, the auth pages and `Today.tsx`, `AuthShell.tsx`, the landing components, `index.css`, the server's `index.ts`, `config/db.ts`, `lib/supabase.ts`, `middleware/requireAuth.ts` and the `subjects/` files, and the first two SQL files. Everything else is described in the [Project map](#1-project-map) only.

Where code has changed since an entry was written, the entry says so in an **Update** note.

### 4.1 Client: entry and routing

#### `client/src/main.tsx`

**Purpose:** Starts the React app inside `<div id="root">` in `index.html`.

The wrapper order matters. `BrowserRouter` is outermost so every component can use router hooks. `AuthProvider` sits inside it so the guards inside `App` can read the session. Before rendering, `listenForInstall()` starts listening for the browser's install offer (see `lib/install.ts`).

**Suggested comments**

```tsx
// Order matters: AuthProvider must be inside BrowserRouter and around App,
// so every route and guard can read both the URL and the session.
createRoot(document.getElementById("root")!).render(
```

---

#### `client/src/App.tsx`

**Purpose:** The route table. Maps each URL to a page and groups pages under the guard that protects them.

| Function | What it does |
|---|---|
| `App()` | Returns the `<Routes>` tree. Layout routes (`<Route element={<Guard />}>` with no `path`) wrap child routes so the guard runs first. The logged-in pages sit inside `AppLayout` (navigation), and a `*` route shows `NotFound`. |

**Suggested comments**

```tsx
/**
 * App route table.
 *
 * Guards are layout routes: they run first, then render the child page
 * through <Outlet />.
 */
function App() {
```

```tsx
      {/* Logged-out only. Logged-in users get sent to /today. */}
      <Route element={<RedirectIfAuthed />}>
```

```tsx
      {/* Logged-in only. Logged-out users get sent to /login. */}
      <Route element={<RequireAuth />}>
```

```tsx
      {/* No guard on purpose: the email reset link logs the user in with a
          temporary session, so RedirectIfAuthed would bounce them to /today. */}
      <Route path="/reset-password" element={<ResetPassword />} />
```

---

#### `client/vercel.json`

**Purpose:** Tells Vercel to serve `index.html` for every URL. Without it, refreshing `/today` gives a 404 because no `today` file exists on the server. React Router then reads the URL and shows the right page.

JSON doesn't allow comments, so document this in the README or here. It also sends response headers: `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'` (no embedding in other sites), `X-Content-Type-Options: nosniff` and `Referrer-Policy`.

---

### 4.2 Client: `lib/`

#### `client/src/lib/supabase.ts`

**Purpose:** Creates the one Supabase client the whole frontend shares. It handles login, sessions, and token refresh.

| Export | What it is |
|---|---|
| `supabase` | The shared client. Import it; don't create another one. |

**Suggested comments** (already in the code; the STEP notes are gone, see [5.3](#53-leftover-tutorial-comments-in-libsupabasets))

```ts
/**
 * Shared Supabase client for the browser.
 *
 * Import this instead of calling createClient() again. One client means one
 * session, one token refresh timer, and one auth listener.
 *
 * @throws If VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing from client/.env.
 */
```

```ts
// Fail at startup with a clear message instead of a confusing error later.
if (!supabaseUrl || !supabaseAnonKey) {
```

---

### 4.3 Client: `auth/`

#### `client/src/auth/useAuth.ts`

**Purpose:** Defines the auth context and the hook components use to read the session.

| Export | What it does |
| --- | --- |
| `AuthContext` | React context holding `{ session }`. Default is `null` so the hook can tell if the provider is missing. |
| `useAuth()` | Returns `{ session }`. Throws if used outside `<AuthProvider>`. |

**Suggested comments**

```ts
/**
 * Current Supabase session.
 * undefined = still loading, null = logged out, Session = logged in.
 */
type AuthValue = { session: Session | null | undefined };
```

```ts
/**
 * Reads the current session from AuthProvider.
 *
 * @returns The auth value: `{ session }`.
 * @throws If called outside <AuthProvider>, so a missing provider fails loudly
 *         instead of acting like a logged-out user.
 */
export function useAuth() {
```

---

#### `client/src/auth/AuthProvider.tsx`

**Purpose:** Keeps the login session in React state and shares it with the whole app.

| Function | What it does |
|---|---|
| `AuthProvider({ children })` | Subscribes to Supabase auth changes once on mount, saves each new session to state, and unsubscribes on unmount. |

**Suggested comments**

```tsx
/**
 * Holds the Supabase session and shares it through AuthContext.
 *
 * Wrap the app with this once (see main.tsx). Read it with useAuth().
 */
export default function AuthProvider({ children }: { children: ReactNode }) {
```

```tsx
    // Supabase calls this right away with the saved session (if any),
    // then again on every login, logout, and token refresh.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
```

```tsx
    // Stop listening when the provider unmounts, so we don't leak listeners.
    return () => data.subscription.unsubscribe();
```

---

#### `client/src/auth/RequireAuth.tsx`

**Purpose:** Route guard for logged-in pages.

| Function | What it does |
|---|---|
| `RequireAuth()` | Loading: renders nothing. Logged out: redirects to `/login` and saves the current path in `state.from`. Logged in: renders the child route. |

**Suggested comments** (the doc comment is already in the code, so only the inline comment needs adding)

```tsx
/**
 * Route guard for pages that need a logged-in user.
 *
 * Sends logged-out users to /login and saves where they were going in
 * `state.from`, so RedirectIfAuthed can send them back after login.
 */
export default function RequireAuth() {
```

```tsx
  // `replace` so the Back button doesn't return to a page they can't see.
  if (session === null)
```

---

#### `client/src/auth/RedirectIfAuthed.tsx`

**Purpose:** The opposite guard. Keeps logged-in users off the landing, login, and signup pages.

| Function | What it does |
|---|---|
| `RedirectIfAuthed()` | Loading: renders nothing. Logged in: redirects to `state.from`, or `/today` if there is none. Logged out: renders the child route. |

**Suggested comments**

```tsx
/**
 * Route guard for logged-out pages (/, /login, /signup).
 *
 * Sends logged-in users to the page they were trying to reach before login
 * (set by RequireAuth), or to /today.
 */
export default function RedirectIfAuthed() {
```

---

### 4.4 Client: `pages/`

All the auth pages share one pattern. Document it once at the top of a page, or in this guide, rather than in every file:

```
handleSubmit:
  1. e.preventDefault()           stop the browser reloading the page
  2. setLoading(true), clear msg  disable the button, hide the old error
  3. await supabase.auth.xxx()    do the work
  4. show error.message or success text
  5. finally setLoading(false)    re-enable the button whatever happened
```

#### `client/src/pages/Landing.tsx`

**Purpose:** The public home page at `/`. Only puts the landing sections in order.

**Suggested comments**

```tsx
/** Public landing page at "/". Arranges the sections in components/landing/. */
export default function Landing() {
```

---

#### `client/src/pages/SignUp.tsx`

**Purpose:** Create-account form at `/signup`.

| Item | What it does |
| --- | --- |
| `preEmail` | Email typed into the Hero form on the landing page, passed through router state. |
| `handleSubmit(e)` | Calls `supabase.auth.signUp` with email, password, and `name` in `options.data`. Shows the error, or tells the user to check their email. |
| `isPasswordShown` | Toggles the password field between hidden and visible. |

**Suggested comments**

```tsx
/**
 * Sign-up page at /signup.
 *
 * Creates a Supabase user. The database trigger in db/002_profile_trigger.sql
 * then creates the matching row in `profiles`.
 */
export default function SignUp() {
```

```tsx
  // Prefilled when the user typed their email in the landing page Hero form.
  const preEmail = location.state?.email ?? "";
```

```tsx
        // `name` goes into user metadata; the profile trigger reads it from there.
        options: { data: { name: cleanName } },
```

Replace the existing comment on line 39 with:

```tsx
        // Email confirmation is on, so there is no session until they click the link.
        setMessage("Check your email to confirm");
```

---

#### `client/src/pages/Login.tsx`

**Purpose:** Log-in form at `/login`.

| Item | What it does |
| --- | --- |
| `resetMessage` | Success notice sent from `ResetPassword` after a password change. |
| `handleSubmit(e)` | Calls `signInWithPassword`. Only handles errors; success is handled by the guard. |
| `isPasswordShown` | Show/hide password toggle. |

**Suggested comments**

```tsx
/**
 * Log-in page at /login.
 *
 * On success this page does nothing else: the new session reaches
 * RedirectIfAuthed, which sends the user to /today.
 */
export default function Login() {
```

```tsx
  // Set by ResetPassword after a successful password change.
  const resetMessage = location.state?.resetMessage ?? "";
```

```tsx
      // No navigate() on success: RedirectIfAuthed redirects once the session updates.
      if (error) {
```

---

#### `client/src/pages/ForgotPassword.tsx`

**Purpose:** Asks for an email and sends a password reset link.

| Item | What it does |
|---|---|
| `handleSubmit(e)` | Calls `resetPasswordForEmail` with `redirectTo` set to this site's `/reset-password`. |

**Suggested comments**

```tsx
/**
 * Forgot-password page. Emails a reset link that opens /reset-password.
 */
export default function ForgotPassword() {
```

```tsx
        // Uses the current origin so the link works on localhost and on Vercel.
        redirectTo: `${window.location.origin}/reset-password`,
```

```tsx
        // Worded so this form doesn't reveal whether an email has an account.
        setMessage(
```

---

#### `client/src/pages/ResetPassword.tsx`

**Purpose:** Where the reset email link lands. Lets the user choose a new password.

| Item | What it does |
| --- | --- |
| `session` check | The reset link logs the user in with a temporary session. No session means the link is invalid, expired, or already used. |
| `handleSubmit(e)` | Calls `updateUser({ password })`, then signs out and goes to `/login` with a success message. |

**Suggested comments**

```tsx
/**
 * Reset-password page, opened from the link in the reset email.
 *
 * The link signs the user in with a temporary session. With no session the
 * link is invalid or used, so we show "Link expired" instead of the form.
 */
export default function ResetPassword() {
```

```tsx
        // Sign out so the user logs in again with the new password.
        const { error } = await supabase.auth.signOut();
```

```tsx
  // undefined = still checking the link; render nothing to avoid a flash.
  if (session === undefined) return null;
```

---

#### `client/src/pages/Today.tsx`

> **Update (2026-12-14):** Today is no longer a placeholder, and the log-out button moved to Profile (`components/profile/LogoutConfirm.tsx`), which still calls `supabase.auth.signOut()` and relies on `RequireAuth` to redirect to `/login`.

**Purpose:** The home screen after login. It shows the streak badge and week strip, today's plan, the session timer and Pomodoro (with the focus view, sounds and Spotify), and manual entry. Its parts live in `components/today/`.

It loads the streak, week, plan, topics and sessions through `lib/api.ts`. If all five are in the GET cache from an earlier visit, it draws them straight away and refreshes behind them. `Today()` has no doc comment in the code yet.

---

### 4.5 Client: `components/auth/`

#### `client/src/components/auth/AuthShell.tsx`

**Purpose:** The shared layout for Login, SignUp, ForgotPassword, and ResetPassword: logo, tagline, page title, and footer note.

| Export | What it does |
|---|---|
| `AuthShell({ title, children })` | Renders the frame and puts `children` (the form) below the title. |

**Suggested comments**

```tsx
type AuthShellProps = {
  /** Page heading, e.g. "Log in". */
  title: string;
  /** The form or message shown under the heading. */
  children: ReactNode;
};

/**
 * Shared layout for the auth pages: logo, tagline, title, and privacy note.
 *
 * @example
 * <AuthShell title="Log in"><form>...</form></AuthShell>
 */
export default function AuthShell({ title, children }: AuthShellProps) {
```

---

### 4.6 Client: `components/landing/`

These are mostly markup. Give each component one doc comment, and only comment the logic.

#### `sampleWeek.ts`

**Purpose:** Fake week of study data shared by `Hero` and `Footer`, so both show the same streak.

```ts
/** One day in the demo week. `isToday` marks the day still in progress. */
type Day = { name: string; duration: string; isToday?: boolean };

/** Demo data for the landing page only. Not real user data. */
export const week: Day[] = [
```

#### `Header.tsx`

**Purpose:** Sticky top bar with logo, links to page sections, and Log in / Sign up.

```tsx
/** Landing page top bar. Sticks to the top while scrolling. */
export default function Header() {
```

#### `Hero.tsx`

**Purpose:** First section: headline, email form, and animated week of streak squares.

| Item | What it does |
| --- | --- |
| `daySquares` | Positions and delays for the twinkling squares in the background grid. |
| `streak` | Number of finished days in `week`, shown as the streak count. |
| `handleSubmit(e)` | Reads the email from the form and opens `/signup` with it in router state. |

```tsx
/** Background squares that twinkle. Positions line up with the 36px grid. */
const daySquares: DaySquare[] = [
```

```tsx
/**
 * Landing hero: headline, email signup, and the demo streak week.
 */
export default function Hero() {
  // Days done so far; today doesn't count until it's finished.
  const streak = week.filter((d) => !d.isToday).length;
```

```tsx
  // Send the email to SignUp so the user doesn't type it twice.
  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
```

#### `EstimateBand.tsx`

**Purpose:** Section showing a topic's estimated hours next to the actual time spent.

```tsx
/** Landing section: estimated vs. actual study time, with a sample bar. */
export default function EstimateBand() {
```

#### `HowItWorks.tsx`

**Purpose:** Steps explaining how the app is used. Linked from the header as `#how`.

```tsx
/** Landing "How it works" steps. Anchor target for the header link #how. */
export default function HowItWorks() {
```

#### `Friends.tsx`

**Purpose:** Section showing a sample friends feed. Linked from the header as `#friends`.

```tsx
/** Demo posts for the landing feed. Not real users. */
const posts: Post[] = [
```

```tsx
/** Landing section: friends-only feed with sample posts. */
export default function Friends() {
```

#### `FeedPost.tsx`

**Purpose:** One post in the feed: avatar, name, streak, what they studied, optional photo slot, reactions.

```tsx
/** Data for one feed post. */
export type Post = {
  /** Tailwind classes for the avatar's background and text color. */
  avatarTint: string;
  ...
  /** Hours since the post, shown as "2h ago". */
  recentActiveInHours: number;
  /** Shows the "Proof photo slot" placeholder when true. */
  hasPhoto: boolean;
  ...
};

/** One post in the landing page friends feed. */
export default function FeedPost({ post }: { post: Post }) {
```

#### `ReactionButton.tsx`

**Purpose:** A toggle button for one reaction (fire, clap, heart) with a count.

| Item | What it does |
| --- | --- |
| `isPressed` | Local on/off state, starting from the `pressed` prop. |
| `shownCount` | Adjusts `count` by one when the user's click differs from the starting state. |
| `ariaLabel` | Reads "Fire, 3 reactions" for screen readers. |

```tsx
/**
 * Reaction toggle with a live count.
 *
 * @remarks Demo only: the state lives in this component and is never saved.
 */
export default function ReactionButton({
```

```tsx
  // `count` already includes the starting press. Add or remove 1 only when
  // the user changed it: pressed → unpressed = -1, unpressed → pressed = +1.
  const shownCount = count + (pressed === isPressed ? 0 : pressed ? -1 : 1);
```

```tsx
export type ReactionButtonProps = {
  /** Phosphor icon component to draw. */
  icon: Icon;
  /** Reaction name, read aloud by screen readers. */
  name: string;
  /** Count before the user clicks, including the user's own reaction. */
  count: number;
  /** Whether the user had already reacted. */
  pressed: boolean;
};
```

#### `Footer.tsx`

**Purpose:** Dark "night" footer with a twinkling grid and the demo week.

```tsx
/** Twinkling squares in the footer grid, positioned from the right edge. */
const squares: NightSquare[] = [
```

```tsx
/**
 * Landing footer in the night theme.
 *
 * @remarks The `night` class swaps the streak square colors (see index.css).
 */
export default function Footer() {
```

---

### 4.7 Client: styles

#### `client/src/index.css`

**Purpose:** All global styling. Tailwind is loaded here, and this file adds the design tokens and custom utilities.

| Block | What it does |
| --- | --- |
| `@theme { --color-* }` | Design tokens. Each becomes Tailwind classes (`--color-ember` → `bg-ember`, `text-ember`). |
| `@theme { --font-* }` | Font families (`font-display`, `font-ui`). Fonts load in `index.html`. |
| `@theme { --animate-* }` + `@keyframes` | Named animations, used as `animate-twinkle` etc. |
| `@property --streak` + `streak-count` | Counts the streak number up by animating a CSS integer. |
| `@layer base` | Focus ring and the `--mk-*` square colors. `.night` swaps them for the dark footer. |
| `scroll-fill`, `scroll-draw`, `scroll-reveal` | Animations driven by scrolling. Off for reduced motion and in browsers without `animation-timeline`. |
| `bg-streak-grid`, `bg-streak-grid-day` | Repeating square grid background (inline SVG). |

**Suggested comments** (section headers make long CSS easy to scan)

```css
/* ==========================================================================
   Design tokens: colors and fonts. Each one becomes Tailwind classes.
   ========================================================================== */
@theme {
```

```css
/* Night theme (footer). Applied with the `.night` class. */
  --color-night: #16142a;
```

```css
/* ==========================================================================
   Scroll-driven animations. Skipped for reduced motion and in browsers
   without animation-timeline, so content is always visible.
   ========================================================================== */
```

```css
/* Square grid background drawn with an inline SVG. 36px tile, 28px square. */
@utility bg-streak-grid {
```

---

### 4.8 Server

#### `server/src/index.ts`

> **Update (2026-12-06):** the app, middleware and `/health` routes now live in `server/src/app.ts`, and `index.ts` only starts it (tests import `app` directly). `/me` moved to `server/src/profile/` (GET, PATCH, DELETE). The comments below are in those files now.

**Purpose:** Starts the API. It imports `app` from `app.ts` and listens on `PORT` (default 3000). `listen()` lives here so tests can import the app without opening a port.

**`server/src/app.ts`** builds the app:

| Step or route | Auth | What it does |
| --- | --- | --- |
| `app.disable("x-powered-by")` | n/a | Stops the API announcing it is Express. |
| `cors({ origin: CLIENT_ORIGIN })` | n/a | Only the frontend may call the API from a browser (default `http://localhost:5173`). |
| `express.json()` | n/a | Reads JSON bodies. Bodies over 100 kB get a 413 from the error handler. |
| `/me`, `/subjects`, `/topics`, `/sessions`, `/progress`, `/reports`, `/plans`, `/friends`, `/feed` | Yes | Mount one router per feature (see the table in the [Project map](#1-project-map)). Each router applies `requireAuth` itself. |
| `GET /health` | No | Returns `{ ok: true }` if the server is up. |
| `GET /health/db` | No | Runs `select 1` to check the database connection. |
| Error handler | n/a | Bad JSON gives 422, an oversized body 413, anything else a plain 500 without a stack trace. |

The doc comments that this section used to suggest are now in `app.ts`, `index.ts` and `profile/profile.controller.ts`.

---

#### `server/src/config/db.ts`

**Purpose:** Creates one PostgreSQL connection pool shared by all routes.

```ts
/**
 * Shared PostgreSQL pool. A pool reuses open connections instead of
 * opening a new one for every query.
 *
 * @throws If DATABASE_URL is missing from server/.env.
 */
export const pool = new Pool({
```

```ts
// NOTE: This connects directly, not through the Supabase API, so Row Level
// Security does not protect these queries. Always filter by res.locals.userId.
```

(Check that the `NOTE` is true for your setup: it holds when `DATABASE_URL` uses the default `postgres` user, which owns the tables.)

---

#### `server/src/lib/supabase.ts`

**Purpose:** Supabase client for the server. Only used to check tokens in `requireAuth`. Already has good comments; add a doc comment on the export.

```ts
/**
 * Server-side Supabase client, used only to verify access tokens.
 * Sessions are off because each request brings its own token.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
```

---

#### `server/src/middleware/requireAuth.ts`

**Purpose:** Express middleware that rejects requests without a valid Supabase token.

| Step | What happens |
| --- | --- |
| 1 | Reads `Authorization: Bearer <token>`. |
| 2 | Missing or malformed header: 401. |
| 3 | `supabase.auth.getUser(token)` asks Supabase if the token is valid. |
| 4 | Invalid or expired: 401. Valid: saves the user's id in `res.locals.userId` and calls `next()`. |
| 5 | Unexpected error: `next(err)` hands it to Express's error handler. |

**Suggested comments**

```ts
/**
 * Express middleware: only lets requests with a valid Supabase token through.
 *
 * Expects `Authorization: Bearer <access_token>`. On success, sets
 * `res.locals.userId` for the route handler.
 *
 * @returns 401 if the header is missing or the token is invalid or expired.
 */
export async function requireAuth(
```

```ts
    // Asks Supabase instead of only checking the signature locally, so a
    // deleted user or ended session is rejected before the token expires.
    const { data, error } = await supabase.auth.getUser(token);
```

---

#### `server/src/subjects/subjects.routes.ts`

**Purpose:** Maps each `/subjects` URL to its controller function and protects all of them with `requireAuth`.

| Route | Handler | Success | Errors |
| --- | --- | --- | --- |
| `GET /subjects` | `listSubjects` | 200 `{ subjects }` | 401, 500 |
| `POST /subjects` | `addSubject` | 201 `{ subject }` | 401, 409, 422, 500 |
| `PATCH /subjects/:id` | `renameSubject` | 200 `{ subject }` | 401, 404, 409, 422, 500 |
| `PATCH /subjects/:id/archived` | `setSubjectArchived` | 200 `{ subject }` | 401, 404, 422, 500 |
| `POST /subjects/import` | `importSubjectList` | 200 `{ created, updated }` | 401, 409, 422, 500 |
| `PATCH /subjects/:id/exam-date` | `setSubjectExamDate` | 200 `{ subject }` | 401, 404, 422, 500 |

**Suggested comments**

```ts
// Runs before every route below and sets res.locals.userId for the controllers.
router.use(requireAuth);
```

---

#### `server/src/subjects/subjects.controller.ts`

**Purpose:** Handles the HTTP side of subjects: reads the request, validates input, calls the model, and maps results and database errors to status codes.

| Function | What it does |
| --- | --- |
| `listSubjects(req, res)` | Returns all of the user's subjects. |
| `addSubject(req, res)` | Trims and validates `name`, then creates the subject. |
| `renameSubject(req, res)` | Trims and validates `name`, then renames the user's subject. |
| `setSubjectArchived(req, res)` | Validates `is_archived`, then archives or restores the user's subject. |
| `importSubjectList(req, res)` | Validates the list of courses read off a Form 5, then adds them. |
| `setSubjectExamDate(req, res)` | Validates `exam_date` (a real day, or `null`), then sets or clears it. |

**Suggested comments**

```ts
/**
 * GET /subjects — all of the logged-in user's subjects, newest first.
 *
 * @returns 200 `{ subjects }`, or 500 on a database error.
 */
export async function listSubjects(_req: Request, res: Response) {
```

```ts
/**
 * POST /subjects — creates a subject for the logged-in user.
 *
 * @returns 201 `{ subject }`, 422 if the name is missing or blank, 409 if the
 *          user already has that name, or 500 on a database error.
 */
export async function addSubject(req: Request, res: Response) {
```

```ts
/**
 * PATCH /subjects/:id — renames one of the user's subjects.
 *
 * @returns 200 `{ subject }`, 422 if the name is missing or blank, 404 if the id
 *          is malformed or not theirs, 409 if the name is taken, or 500.
 */
export async function renameSubject(
```

```ts
/**
 * PATCH /subjects/:id/archived — archives or restores one of the user's subjects.
 *
 * @returns 200 `{ subject }`, 422 unless `is_archived` is a boolean, 404 if the
 *          id is malformed or not theirs, or 500.
 */
export async function setSubjectArchived(
```

```ts
    // Non-strings become null and blank names become "", so one check rejects both.
    const subjectCleanName =
```

```ts
    // null marks invalid input, so `false` (restore) still passes the check below.
    const isArchived =
```

```ts
    // 23505 = unique violation: this user already has a subject with this name.
    if (err instanceof DatabaseError && err.code === "23505") {
```

```ts
    // 22P02 = invalid UUID text (/subjects/abc). Treated like an id that doesn't exist.
    if (err instanceof DatabaseError && err.code === "22P02") {
```

---

#### `server/src/subjects/subjects.model.ts`

**Purpose:** Holds the SQL for subjects. Every query is limited to one user's rows.

| Export | What it does |
| --- | --- |
| `Subject` | The subject fields returned by the API. |
| `findSubjectsByUser(userId)` | Selects the user's subjects, newest first. |
| `createSubject(name, userId)` | Inserts a subject and returns it, or `"taken"` if the user has that name (ignoring case). |
| `updateSubjectName(name, subjectId, userId)` | Renames a subject the user owns, or returns `"taken"` like `createSubject`. |
| `updateSubjectArchived(isArchived, subjectId, userId)` | Sets the archived flag on a subject the user owns. |
| `updateSubjectExamDate(examDate, subjectId, userId)` | Sets or clears the exam date on a subject the user owns. |
| `importSubjects(subjects, userId)` | Restores and updates the courses the user already has, and inserts the rest, in one transaction. Returns `"changed"` and saves nothing if a course is no longer as the user saw it (`seen`). |

**Suggested comments**

```ts
/** A subject as returned by the API. `user_id` is deliberately left out. */
export type Subject = {
```

```ts
/** Returns all of a user's subjects, including archived ones, newest first. */
export async function findSubjectsByUser(userId: string): Promise<Subject[]> {
```

```ts
/**
 * Inserts a subject for a user.
 *
 * @returns The new row, or "taken" if the user already has this name (ignoring case).
 */
export async function createSubject(
```

```ts
/**
 * Renames a subject only if it belongs to the user.
 *
 * @returns The updated subject, "taken" if another one has this name (ignoring case),
 *          or undefined if no row matched.
 * @throws DatabaseError 22P02 if the id isn't a UUID.
 */
export async function updateSubjectName(
```

```ts
/**
 * Sets a subject's archived flag only if it belongs to the user.
 *
 * @returns The updated subject, or undefined if no row matched.
 * @throws DatabaseError 22P02 if the id isn't a UUID.
 */
export async function updateSubjectArchived(
```

```ts
  // `AND user_id` stops one user from changing another user's subject.
  const result = await pool.query<Subject>(
```

---

### 4.9 Database: `db/`

#### `db/001_tables.sql`

**Purpose:** Creates every table, relationship, and rule. Runs in one transaction, so it all succeeds or nothing is created.

| Table | Stores | Key rules |
| --- | --- | --- |
| `profiles` | Public info per user (name) | `id` = `auth.users.id`. Deleted with the user. |
| `subjects` | A user's subjects (e.g. "Linear Algebra") | Name unique per user. |
| `topics` | Topics in a subject, with estimated hours | Name unique per subject. Hours > 0. |
| `study_sessions` | One timed study block | End after start. Duration > 0. `local_date` is the user's own calendar day, used for streaks. |
| `daily_plans` | A user's plan for one date | One plan per user per day. |
| `daily_plan_items` | Topics in a daily plan | A topic appears once per plan. |
| `friendships` | Friend requests and accepted friends | Can't friend yourself. One row per pair in either direction. |
| `reactions` | A reaction on a study session | Type is fire, clap, or heart. One reaction per user per session. |

**Suggested comments** (put one `--` line above each `create table`, and above the less obvious rules)

```sql
-- One row per user. Created automatically by the trigger in 002.
create table profiles (
```

```sql
-- One timed study block. Shown to friends only when is_shared is true.
create table study_sessions (
```

```sql
    -- The user's calendar day when they studied. Stored separately from
    -- started_at so streaks follow the user's timezone, not UTC.
    local_date date not null,
    -- Path in Supabase Storage, not the image itself. Null = no photo.
    proof_image_path text,
```

```sql
-- least/greatest sorts the two ids, so A→B and B→A count as the same pair.
-- This blocks duplicate or crossed friend requests.
create unique index friendships_one_per_pair on friendships (
```

```sql
-- RLS is on with no policies yet: the Supabase API can't read or write this
-- table. Add policies before the client queries it directly.
alter table profiles enable row level security;
```

---

#### `db/002_profile_trigger.sql`

**Purpose:** When Supabase Auth creates a user, this trigger creates their `profiles` row.

| Item | What it does |
| --- | --- |
| `handle_new_user()` | Inserts `(id, name)` into `public.profiles`. Name comes from sign-up metadata, or the part of the email before `@`. |
| `on_auth_user_created` | Runs `handle_new_user()` after each insert into `auth.users`. |

**Suggested comments**

```sql
-- Creates a profile row for every new sign-up.
-- security definer: runs with the owner's rights, because the auth system
-- that inserts the user can't write to public.profiles itself.
-- search_path = '': blocks search_path tricks; that's why every name is
-- written in full (public.profiles).
create function public.handle_new_user() returns trigger language plpgsql security definer
```

```sql
            -- Name from SignUp.tsx (options.data.name), else the email prefix.
            coalesce (
```

---

## 5. Maintainability notes

Issues found while writing this guide. These are the "legacy code" smells: misleading comments, template leftovers, and repetition. Fix them, or list them in the deliverable as identified issues.

**Status (rechecked against the code on 2026-12-14):** 5.1 to 5.5, 5.7 and 5.8 are resolved. 5.6, three of the four items in 5.9, and 5.10 still apply.

### 5.1 Inaccurate comment in `requireAuth.ts`

**Fixed (2026-12-06).** The comment now reads `Expected format: "Bearer <token>"`.

[server/src/middleware/requireAuth.ts:9](../server/src/middleware/requireAuth.ts#L9) says the header is split "once into two parts". `split(" ")` splits at every space and the code keeps the first two parts. A wrong comment is worse than none. Replace it with `// Expected format: "Bearer <token>".`

### 5.2 Incomplete comment in `RedirectIfAuthed.tsx`

**Fixed (2026-12-06).** The comment lists `/` and says users go to `state.from` first.

[client/src/auth/RedirectIfAuthed.tsx:4](../client/src/auth/RedirectIfAuthed.tsx#L4) lists `/login, /signup`, but `/` (Landing) is also wrapped. It also says users go to `/today`, but they go to `state.from` first if it's set.

### 5.3 Leftover tutorial comments in `lib/supabase.ts`

**Fixed (2026-12-06).** The STEP notes are gone.

[client/src/lib/supabase.ts](../client/src/lib/supabase.ts) still has "STEP 1… Fill the blank with the function's name". These were learning notes. The blanks are filled, so the notes now confuse readers.

### 5.4 Comments that do nothing

**Fixed (2026-12-06).** The four blocks are removed and each section has a `/** */` doc comment.

[EstimateBand.tsx:2-4](../client/src/components/landing/EstimateBand.tsx#L2-L4), [Hero.tsx:34-36](../client/src/components/landing/Hero.tsx#L34-L36), [Friends.tsx:40-42](../client/src/components/landing/Friends.tsx#L40-L42), and [HowItWorks.tsx:2-4](../client/src/components/landing/HowItWorks.tsx#L2-L4) contain:

```tsx
  {
    /* Hero section */
  }
```

Outside JSX this is an empty code block holding a comment, which Prettier formatted this way. Replace it with a `/** */` doc comment above the function.

### 5.5 Unclear comment in `SignUp.tsx`

**Fixed (2026-12-06).** Replaced with the comment from 4.4.

[SignUp.tsx:39](../client/src/pages/SignUp.tsx#L39): "This is set because in the production this should be the message" doesn't say why. Suggested replacement is in [4.4](#clientsrcpagessignuptsx).

### 5.6 Repeated code

**Still open (2026-12-14):** the password input is still written out in each of `Login.tsx`, `SignUp.tsx` and `ResetPassword.tsx`, and `components/auth/` holds only `AuthShell.tsx`.

- The show/hide password input (input + eye button, about 25 lines) is copied in `Login.tsx`, `SignUp.tsx`, and `ResetPassword.tsx`. A `PasswordInput` component in `components/auth/` would put it in one place.
- The same long input `className` appears in all four auth pages. A shared component or constant would mean one edit changes all of them.
- All four auth pages repeat the same `loading` / `message` / `try-catch-finally` flow (see the pattern in [4.4](#44-client-pages)).
- The name check and the 404 and 409 handling are still repeated in each subjects handler, though `parseName` and `dbErrors.ts` now hold the shared parts.

### 5.7 Possibly unused files (Vite template leftovers)

**Fixed (2026-12-06).** Deleted after a repo-wide search found no references, together with `client/public/favicon.svg` (the favicon is `/logo.svg`) and the unused `@supabase/server` server dependency.

No file imports these:

- `client/src/App.css`
- `client/src/assets/hero.png`, `react.svg`, `vite.svg`
- `client/public/icons.svg`
- `client/README.md` is the default Vite template text.

Search the project once more before deleting.

### 5.8 No `.env.example` files

**Fixed (2026-12-02).** `client/.env.example` and `server/.env.example` list every variable with a placeholder value (see [Section 3](#3-environment-variables)).

### 5.9 Small cleanups

- ~~[Login.tsx:3-4](../client/src/pages/Login.tsx#L3-L4) imports from `react-router` twice.~~ Fixed (2026-12-06): one import.
- The root `package.json` lists `@supabase/supabase-js`, but the root has no code that uses it. Probably installed in the wrong folder.
- `"main": "index.js"` in the root and `server/package.json` points to a file that doesn't exist. The real entry is `dist/index.js`.
- Error messages name the env file differently: `config/db.ts` says ".env", `lib/supabase.ts` says "server/.env".

### 5.10 `/reset-password` accepts any session

**Still open (2026-12-14).** [ResetPassword.tsx](../client/src/pages/ResetPassword.tsx) only checks that a session exists (`session === null` shows "Link expired"). A user who is already logged in can open `/reset-password` directly and get the new-password form without using an email link. Fix this by allowing the form only after Supabase fires the `PASSWORD_RECOVERY` auth event.

---

## 6. Function and comment list (LMS submission)

This is the list the activity asks for. The comments in it were added to the code on 2026-12-06 (commit `940e4a5`), so the code and this list should match. Before submitting:

1. Check that each comment still matches the function. If you reword a comment in the code, make the same change here.
2. Check the line-level comments from [Section 4](#4-file-reference) are still in the code.

### Client: app and auth

| Function | File | Comment |
| --- | --- | --- |
| `App` | `client/src/App.tsx` | App route table. Guards are layout routes: they run first, then render the child page through `<Outlet />`. |
| `AuthProvider` | `client/src/auth/AuthProvider.tsx` | Holds the Supabase session and shares it through AuthContext. Wrap the app with this once (see main.tsx). Read it with useAuth(). |
| `useAuth` | `client/src/auth/useAuth.ts` | Reads the current session from AuthProvider. `@returns` The auth value: `{ session }`. `@throws` If called outside `<AuthProvider>`, so a missing provider fails loudly instead of acting like a logged-out user. |
| `RequireAuth` | `client/src/auth/RequireAuth.tsx` | Route guard for pages that need a logged-in user. Sends logged-out users to /login and saves where they were going in `state.from`, so RedirectIfAuthed can send them back after login. |
| `RedirectIfAuthed` | `client/src/auth/RedirectIfAuthed.tsx` | Route guard for logged-out pages (/, /login, /signup). Sends logged-in users to the page they were trying to reach before login (set by RequireAuth), or to /today. |
| `AuthShell` | `client/src/components/auth/AuthShell.tsx` | Shared layout for the auth pages: logo, tagline, title, and privacy note. |

### Client: pages

| Function | File | Comment |
| --- | --- | --- |
| `Landing` | `client/src/pages/Landing.tsx` | Public landing page at "/". Arranges the sections in components/landing/. |
| `SignUp` | `client/src/pages/SignUp.tsx` | Sign-up page at /signup. Creates a Supabase user. The database trigger in db/002_profile_trigger.sql then creates the matching row in `profiles`. |
| `SignUp.handleSubmit` | `client/src/pages/SignUp.tsx` | Rejects a blank name, then creates the account and asks the user to confirm their email. |
| `Login` | `client/src/pages/Login.tsx` | Log-in page at /login. On success this page does nothing else: the new session reaches RedirectIfAuthed, which sends the user to /today. |
| `Login.handleSubmit` | `client/src/pages/Login.tsx` | Logs in with email and password. Only errors are handled here because RedirectIfAuthed handles success. |
| `ForgotPassword` | `client/src/pages/ForgotPassword.tsx` | Forgot-password page. Emails a reset link that opens /reset-password. |
| `ForgotPassword.handleSubmit` | `client/src/pages/ForgotPassword.tsx` | Requests a reset email whose link returns to this site's /reset-password page. |
| `ResetPassword` | `client/src/pages/ResetPassword.tsx` | Reset-password page, opened from the link in the reset email. The link signs the user in with a temporary session. With no session the link is invalid or used, so we show "Link expired" instead of the form. |
| `ResetPassword.handleSubmit` | `client/src/pages/ResetPassword.tsx` | Saves the new password, then signs out so the user logs in again with it. |
| `Today` | `client/src/pages/Today.tsx` | No comment in the code yet. Suggested: Today page: the user's home after login. Shows the streak, week, today's plan and the session timers. |
| `LogoutConfirm.handleLogout` | `client/src/components/profile/LogoutConfirm.tsx` | No navigate() here: the route guard sends logged-out users away by itself. (This replaces `Today.handleLogout`, which moved to Profile.) |

### Client: landing components

| Function | File | Comment |
| --- | --- | --- |
| `Header` | `client/src/components/landing/Header.tsx` | Landing page top bar. Sticks to the top while scrolling. |
| `Hero` | `client/src/components/landing/Hero.tsx` | Landing hero: headline, email signup, and the demo streak week. |
| `Hero.handleSubmit` | `client/src/components/landing/Hero.tsx` | Send the email to SignUp so the user doesn't type it twice. |
| `EstimateBand` | `client/src/components/landing/EstimateBand.tsx` | Landing section: estimated vs. actual study time, with a sample bar. |
| `HowItWorks` | `client/src/components/landing/HowItWorks.tsx` | Landing "How it works" steps. Anchor target for the header link #how. |
| `Friends` | `client/src/components/landing/Friends.tsx` | Landing section: friends-only feed with sample posts. |
| `FeedPost` | `client/src/components/landing/FeedPost.tsx` | One post in the landing page friends feed. |
| `ReactionButton` | `client/src/components/landing/ReactionButton.tsx` | Reaction toggle with a live count. `@remarks` Demo only: the state lives in this component and is never saved. |
| `Footer` | `client/src/components/landing/Footer.tsx` | Landing footer in the night theme. `@remarks` The `night` class swaps the streak square colors (see index.css). |

### Server

| Function | File | Comment |
| --- | --- | --- |
| `getProfile` (GET /me) | `server/src/profile/profile.controller.ts` | GET /me — the logged-in user's profile and study totals. `@returns` 200 `{ profile }`, 404 if no profile, 500 on DB error. |
| `GET /health` handler | `server/src/app.ts` | GET /health — confirms the server is running. |
| `GET /health/db` handler | `server/src/app.ts` | GET /health/db — server can reach the database. |
| `requireAuth` | `server/src/middleware/requireAuth.ts` | Express middleware: only lets requests with a valid Supabase token through. Expects `Authorization: Bearer <access_token>`. On success, sets `res.locals.userId` for the route handler. `@returns` 401 if the header is missing or the token is invalid or expired. |
| `listSubjects` | `server/src/subjects/subjects.controller.ts` | GET /subjects — all of the logged-in user's subjects, newest first. `@returns` 200 `{ subjects }`, or 500 on a database error. |
| `addSubject` | `server/src/subjects/subjects.controller.ts` | POST /subjects — creates a subject for the logged-in user. `@returns` 201 `{ subject }`, 422 if the name is missing or blank, 409 if the user already has that name, or 500 on a database error. |
| `renameSubject` | `server/src/subjects/subjects.controller.ts` | PATCH /subjects/:id — renames one of the user's subjects. `@returns` 200 `{ subject }`, 422 if the name is missing or blank, 404 if the id is malformed or not theirs, 409 if the name is taken, or 500. |
| `setSubjectArchived` | `server/src/subjects/subjects.controller.ts` | PATCH /subjects/:id/archived — archives or restores one of the user's subjects. `@returns` 200 `{ subject }`, 422 unless `is_archived` is a boolean, 404 if the id is malformed or not theirs, or 500. |
| `findSubjectsByUser` | `server/src/subjects/subjects.model.ts` | Returns all of a user's subjects, including archived ones, newest first. |
| `createSubject` | `server/src/subjects/subjects.model.ts` | Inserts a subject for a user. `@returns` The new row, or "taken" if the user already has this name (ignoring case). |
| `updateSubjectName` | `server/src/subjects/subjects.model.ts` | Renames a subject only if it belongs to the user. `@returns` The updated subject, "taken" if another one has this name (ignoring case), or undefined if no row matched. `@throws` DatabaseError 22P02 if the id isn't a UUID. |
| `updateSubjectArchived` | `server/src/subjects/subjects.model.ts` | Sets a subject's archived flag only if it belongs to the user. `@returns` The updated subject, or undefined if no row matched. `@throws` DatabaseError 22P02 if the id isn't a UUID. |

### Database

| Function | File | Comment |
| --- | --- | --- |
| `handle_new_user` | `db/002_profile_trigger.sql` | Creates a profile row for every new sign-up. security definer: runs with the owner's rights, because the auth system that inserts the user can't write to public.profiles itself. search_path = '': blocks search_path tricks; that's why every name is written in full (public.profiles). |
