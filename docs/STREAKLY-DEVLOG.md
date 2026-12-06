# StreakLy — Dev Log & Build Roadmap

> Your daily tracker for building StreakLy.
> **Rule:** every coding day, tick boxes + add one entry to the Daily Log at the bottom.
> Started: **Tue, 2026-10-13**

---

## 1. The Big Picture (read this first)

### How the pieces talk to each other

```
 [ React app ]  ── 1. log in ──────────────▶  [ Supabase Auth ]
  (Vercel)      ◀─ 2. gets a token (JWT) ───   (handles passwords)
      │
      │ 3. calls API + sends token
      ▼
 [ Express API ]  ── 4. checks token ──────▶  [ Supabase Auth ]
  (Render)
      │
      │ 5. runs SQL
      ▼
 [ PostgreSQL ]  (hosted by Supabase)
```

- **Supabase is NOT a new kind of database.**
  - It's just **PostgreSQL** (like your Neon DB) plus extras.
  - Extras you'll use: **Auth** (login) and **Storage** (proof photos).
- **What changes vs. SkolarTrack:**
  - You **don't** store passwords yourself.
  - Supabase keeps users in its own table: `auth.users`.
  - Your `profiles` table just points to it.
- **Your Express server still does the real work.**
  - Routes, validation, business rules (streaks, friends-only feed).

### Why we start with the database (same as SkolarTrack)

- Your old instinct was **correct** — keep it.
- Every feature reads/writes tables. No tables = nothing to build on.
- Your schema is already designed (v0.2) — we just finish and run it.
- Bugs in the data design are the **most expensive** to fix later.

### Why we deploy early (new habit)

- A "hello world" deployed in week 1 is better than a full app that breaks on deploy in week 10.
- Matches **Agile** (working software early) and **NFR_4** (available all semester).
- This is called a **walking skeleton**: thin, end-to-end, deployed, then you add muscle.

---

## 2. Roadmap

Legend: `[ ]` todo · `[x]` done · `(UC / FT)` = RTM link

### Phase 0 — Setup (Day 1–2)

- [x] Create GitHub repo `streakly` (empty, with README)
- [x] Add `.gitignore` **first** (must include `node_modules/` and `.env`)
- [x] Create a Supabase account + new project
  - [x] Region: **Singapore** (closest to PH = faster)
  - [x] Save the DB password in a password manager (not in the repo)
- [x] Explore the Supabase dashboard for 15 mins: Table Editor, SQL Editor, Authentication, Storage
- [x] Create folders: `db/` and `docs/` only (nothing else yet)
- [x] Put this file in `docs/`
- [x] First commit: `chore: initial repo setup`

### Phase 1 — Database (Day 3–6)

- [x] Finish schema **v0.3** — add relationships (foreign keys)
  - [x] `profiles.id` → `auth.users(id)` (on delete cascade)
  - [x] `subjects.user_id` → `profiles.id`
  - [x] `topics.subject_id` → `subjects.id`
  - [x] `study_sessions.topic_id` / `user_id`
  - [x] `daily_plans`, `daily_plan_items`, `friendships`, `reactions`
- [x] Add rules (CHECK constraints) → NFR_3
  - [x] `ended_at > started_at`
  - [x] `estimated_hours > 0`
  - [x] `requester_id <> addressee_id` (no friending yourself)
  - [x] unique: subject name per user, topic name per subject
- [x] Write it as numbered files: `db/001_tables.sql`, `db/002_constraints.sql` (constraints ended up inside 001; 002 became the profile trigger, 003 the photo bucket)
- [x] Run each file in the Supabase **SQL Editor**
- [x] Add a trigger: auto-create a `profiles` row when someone signs up
- [x] **Turn on RLS for every table** (see Gotchas below)
- [x] Test by hand: insert fake rows in Table Editor, try breaking a rule → should fail
- [x] Commit: `feat(db): schema v0.3`

### Phase 2 — Server skeleton (Day 7–10)

- [x] Create `server/` → `npm init`, install Expres s + TypeScript
- [x] `GET /health` → returns `{ ok: true }`
- [x] Connect to Supabase Postgres (connection string in `server/.env`)
- [x] `GET /health/db` → runs `SELECT 1` to prove the DB connection works
- [x] Deploy to **Render** (env vars set in Render dashboard)
- [x] Commit: `feat(server): walking skeleton`

### Phase 3 — Client skeleton (Day 11–13)

- [x] Create `client/` with Vite (React + TypeScript template)
- [x] Add Tailwind
- [x] Page calls the API `/health/db` and shows "Server: connected"
- [x] Deploy to **Vercel** (API URL in env var)
- [x] ✅ **Milestone: full skeleton live on the internet** (2026-10-23)

### Phase 4 — Auth (Day 14–20) → UC01–UC04 / FT_1–FT_4

- [x] Client: Sign up + Log in with `supabase-js` (UC01, UC02)
- [x] Client: React Router — `/signup`, `/login`, `/today` (`/` → `/today` for now, until the landing page)
- [x] Client: Vercel SPA rewrite (`client/vercel.json`) so refreshing `/login` doesn't 404
- [x] Client: `AuthProvider` + `useAuth` — one shared session (`undefined` loading / `null` logged out / `Session`)
- [x] Client: Route guards — `RequireAuth` (logged-out → `/login`, remembers where they were going) and `RedirectIfAuthed` (logged-in → back to that page, else `/today`)
- [x] Client: Log out (UC03)
- [x] Client: Reset password (UC04)
- [x] Server: `requireAuth` middleware — reads token, asks Supabase "who is this?" _(written, not yet tested)_
- [x] Server: `GET /me` → returns `{ profile: { name } }` (no more raw `pg` result)
- [x] Test: no token → `401`

### Phase 4.5 — Landing page

- [x] Design calls: grey `paper` background (one token, easy to swap), Streak Grid logo, flame only as the in-app streak icon, product visuals instead of photos
- [x] Design tokens (`@theme` in `index.css`) + Google Fonts (Bricolage Grotesque, Plus Jakarta Sans)
- [x] Route `/` → `Landing` under `RedirectIfAuthed`; removed the debug header, health check and links from `App.tsx`
- [x] Logo: `public/logo.svg` (Streak Grid)
- [x] Nav: logo + How it works · Friends · Log in
- [x] Hero: headline + description, page capped at 1280px (`max-w-7xl`)
- [x] Week strip: 7 squares from a `week` array (`.map`), today outlined
- [x] Streak count (derived from `week`) + email form → `/signup` with `{ email }` in state, SignUp pre-fills it _(written; test the pre-fill)_
- [x] Estimate card: "Plan in hours, then see the real time beside it." (two bars + legend)
- [x] Sticky header with an outlined Sign up (the hero's "Start your streak" is the one filled button)
- [x] Animations: squares fill one by one, durations and caption fade in, off under reduced motion
- [x] Sections below the hero: How it works (`#how`), Friends (`#friends`, sample feed), night footer. Dropped the FAQ and closing CTA.
- [x] Phone layout: responsive classes (`clamp()` headline, `minmax` grids, stacked form) _(check on a real phone)_
- [x] Split into components: `ReactionButton`, `FeedPost`, `Footer`, `sampleWeek.ts` in `components/landing/`; icons from `@phosphor-icons/react`
- [ ] Motion pass (designed in `design/landing.html`): scroll-driven bars / step squares / feed / footer week, footer night grid, plus pick hero options (A–E)
- [ ] Accessibility pass (landmarks, focus, contrast)

### Phase 5 — First real feature: Manage Subjects → UC05 / FT_5

- [x] API: list, create, edit, archive, unarchive (`GET /subjects`, `POST /subjects`, `PATCH /subjects/:id`, `PATCH /subjects/:id/archived`)
- [x] Every query filters by `user_id` (privacy, NFR_1)
- [x] Split into `subjects/` routes, controller, model (D8, D15)
- [x] Remove repeated code in the controller (name check, `22P02` / `23505` handling)
- [x] Automated tests: Vitest + Supertest, dedicated test user, cleanup in `afterAll` (D20, D21)
- [x] UI: Subjects page (list, add, rename, archive / unarchive, styled; D27, D28)
- [ ] ✅ **Milestone: first feature works end-to-end, deployed**

### Phase 6+ — Cycle 1 features (in dependency order)

- [x] Manage Topics (UC06 / FT_6) — needs subjects
  - [x] API: `GET /topics?subjectId=`, `POST /topics`, `PATCH /topics/:id`, `PATCH /topics/:id/archived` (D18, D19); 23 manual checks pass
  - [x] Automated tests (`topics.test.ts`, 11 tests; D26)
  - [x] UI: `/subjects/:id` topics page with estimate vs actual (D38)
- [x] Log a Study Session — timer + manual (UC08 / FT_8)
  - [x] `parseTimeStamp`, `parseLocalDate` + tests; sessions model (create, list, share, delete) checked against the DB (D22–D24)
  - [x] Controller + routes: `POST /sessions`, `PATCH /sessions/:id/shared`, `DELETE /sessions/:id`; 37 manual checks pass
  - [x] Automated tests (`sessions.test.ts`, 24 tests)
  - [x] UI: timer (focus view), manual entry with duration chips, overnight guard (D37)
- [x] View Session History (UC10 / FT_10)
  - [x] API: `GET /sessions?subjectId=&from=&to=`
  - [x] UI: Insights → History tab (filters, share toggle, delete)
- [x] Track Streak + calendar (UC11 / FT_11)
  - [x] API: `GET /progress/streak?today=`, `GET /progress/calendar?from=&to=` + tests (D30)
  - [x] UI: streak badge + week strip on Today, streak cards + month calendar on Profile (D39)
- [x] Plan the Day (UC07 / FT_7)
  - [x] API: `GET /plans/:date`, `POST /plans/:date/items`, `DELETE /plans/:date/items/:topicId` + tests (D32)
  - [x] UI: plan list on Today
- [x] Study Analytics (UC12 / FT_12)
  - [x] API: `GET /progress/topics` (estimated vs actual), `GET /reports/weekly?from=` (subject balance) + tests
  - [x] UI: Insights → Analytics tab
- [x] Pomodoro (UC09 / FT_9) — client only, no API needed
- [ ] Focus Audio — stretch (FT_20) — client only

### Cycle 2 — Peer accountability

- [x] Send / Respond / Remove friend (UC14–UC16 / FT_14–FT_16)
  - [x] API: `GET /friends/search`, `GET /friends`, `POST /friends/requests`, `PATCH /friends/requests/:id`, `DELETE /friends/:id` + two-user tests (D33)
  - [x] UI: Socials page (search, requests, friend list)
- [x] Friends' feed + reactions (UC17 / FT_17)
  - [x] API: `GET /feed`, `PUT` / `DELETE /feed/:sessionId/reaction` + privacy tests (D31)
  - [x] UI: Socials feed with Spark · Clap · Heart reactions
- [x] Share toggle (FT_19)
- [x] Proof photo via Supabase Storage (SID_22 / FT_17): brought back after D34 (D41, D42)

### Cycle 3 — Reports

- [x] Weekly report, estimation trend (SID_27, D43), export (UC13 / FT_13)
  - [x] API: weekly report (`GET /reports/weekly`); export is client-side from `GET /sessions` (D34)
  - [x] UI: Insights → Reports tab + CSV export
- [x] Demo data: `npm run seed` (D40), third account Ari Cruz
- [x] Submission drafts in `docs/submission/`: test specification (B.4), sample logins (C), datasets (D), data management (E)
- [ ] Fixes from user acceptance testing with Yvonne

---

## 3. Decisions Log

| #   | Date       | Decision                                                                                                               | Why                                                                                                                                                                                  |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | 2026-10-13 | Start database-first, then walking skeleton                                                                            | Everything depends on tables; deploy early to avoid end-of-sem surprises                                                                                                             |
| D2  | 2026-10-13 | One repo, folders `client/`, `server/`, `db/`, `docs/`                                                                 | Simple for a solo dev; one place for code + SQL + docs                                                                                                                               |
| D3  | 2026-10-13 | Create folders/files **only when needed**                                                                              | Your SkolarTrack habit — avoids empty, confusing structure                                                                                                                           |
| D4  | 2026-10-13 | Supabase Auth for login; Express verifies the token                                                                    | Don't build password handling yourself (security risk)                                                                                                                               |
| D5  | 2026-10-17 | Express queries the DB with the `pg` driver (`Pool` in `server/src/config/db.ts`) + own TS interfaces                  | Good TS practice, no ORM magic. Drizzle can come later if needed                                                                                                                     |
| D6  | 2026-10-17 | Enforce commit style with commitlint + husky (+ `.gitmessage` template)                                                | Consistent history (`feat(scope): ...`) from day one                                                                                                                                 |
| D7  | 2026-10-25 | "Confirm email" is OFF in Supabase while developing; decide before launch                                              | Lets me test sign-up without real inboxes. Must revisit: with it off, anyone can register an email they don't own                                                                    |
| D8  | 2026-11-08 | Keep SQL inline in `server/src/index.ts` until Phase 5, then split into routes/models                                  | Follows D3: only one real route so far, so a models folder would be empty structure                                                                                                  |
| D9  | 2026-11-08 | Server Supabase client is stateless (`persistSession: false`, `autoRefreshToken: false`); verify with `getUser(token)` | Every request brings its own token, so the server must never hold a session. `getUser` asks Supabase, so it also rejects tokens from users who signed out (a local JWT decode can't) |
| D10 | 2026-11-10 | Client session comes only from `onAuthStateChange` (no separate `getSession()`), shared through `AuthProvider`         | Subscribing fires `INITIAL_SESSION` right away, then login, logout, token refresh and other tabs. One source means no race between two calls                                         |
| D11 | 2026-11-11 | Redirects live in the route guards only; pages (Login, Today) never `navigate` after auth changes                      | One place decides where the user goes. Logout in another tab or a "go back to where you were" redirect then works without extra code in each page                                    |
| D12 | 2026-11-11 | Landing page on `/` combines the Ember Evolved exploration with StreakLy Brand & UI                                    | The direction the user chose                                                                                                                                                         |
| D13 | 2026-11-11 | Grey `paper` background for now; Streak Grid logo; flame only as the in-app streak icon; no stock photos               | Background is one token, easy to swap. The flame is generic across streak apps; the grid is unique. Photos say nothing about the product                                             |
| D14 | 2026-11-11 | Landing email form sends the visitor to `/signup` with `{ email }` in router state; browser does the validation        | No mailing list exists, so "check your inbox" would be false. `type="email"` + `required` avoids writing a regex                                                                     |
| D15 | 2026-11-20 | Server code grouped by feature (`subjects/` holds routes, controller, model), not by layer. Only the model runs SQL; only the controller knows HTTP | Cohesion: files that change together live together. Matches the modules in PD_1 (NFR_5). By layer would spread one feature over three folders |
| D16 | 2026-11-20 | Archive and unarchive share one route, `PATCH /subjects/:id/archived` with `{ "is_archived": true/false }` | One route instead of two near-identical ones. Named after the value it sets, so `false` reads correctly; the key matches the column and the GET response |
| D17 | 2026-11-20 | Duplicates are caught by the DB `unique` constraint (`23505` → 409), not a `SELECT` before the `INSERT` | A pre-check has a race (double-click: both requests see "no", both insert). The constraint checks and inserts in one step |
| D18 | 2026-11-26 | Topics use a flat `/topics` route (`?subjectId=` to list, `subject_id` in the POST body), not `/subjects/:id/topics` | Simpler routing (no nested router or `mergeParams`), and every topic route lives in one router |
| D19 | 2026-11-26 | `topics` has no `user_id`, so every topic query joins `subjects` and checks `s.user_id`. Create uses `INSERT ... SELECT ... WHERE id = $1 AND user_id = $4` | Ownership comes through the subject. `INSERT ... SELECT` checks ownership and inserts in one query: 0 rows means "not yours" → 404, with no race (same idea as D17) |
| D20 | 2026-11-26 | API tests use Vitest + Supertest against `app` (exported from `app.ts`; `index.ts` only calls `listen`), with a dedicated test user that logs in through `getTestToken` | Tests run in seconds with no server, no Postman and no pasted tokens. Test login uses its own Supabase client so the app's client stays session-free (D9) |
| D21 | 2026-11-26 | Tests share the real Supabase database but only touch the test user's rows, deleted in `afterAll` | A separate test database is the professional setup but too much for now. `afterAll` runs even when a test fails, so leftover rows can't break the next run |
| D22 | 2026-11-27 | A session counts on the day it **started**, in the user's own time zone. The browser sends that day as `local_date` (`YYYY-MM-DD`); the server only checks it's a real date | The server runs in UTC and doesn't know the user's time zone (7 AM Nov 27 in Manila is Nov 26 in UTC). Storing the day also freezes it, so travelling doesn't move past streak days. Alternative was a time zone column in `profiles` |
| D23 | 2026-11-27 | The server computes `duration_seconds` from `started_at` / `ended_at`; the client never sends it. A duration under 1 second or an end in the future gets 422 (NFR_3) | Don't trust the client with a value you can calculate (same idea as taking the user id from the token). The under-1-second check also covers "end before start" and the DB's `duration_seconds > 0` |
| D24 | 2026-11-27 | Sessions: `PATCH /sessions/:id/shared` (`{ is_shared }`) and `DELETE /sessions/:id` (204). Timer and manual entry share `POST /sessions` | `/shared` matches `/archived` (D16). Delete isn't in the requirements, but it's the only way to fix a mistyped manual entry. To the server, a timer session and a manual one look the same |
| D25 | 2026-11-27 | Keep `local_date` as a `date` column, and cast it `::text` in queries | `pg` turns a `date` into a JS `Date` at local midnight, which shows as the day before in UTC. The `date` type still validates input and allows date maths for streaks, which `text` wouldn't |
| D26 | 2026-11-28 | `npm test` runs `vitest run --no-file-parallelism --testTimeout=20000 --hookTimeout=30000`. Each test file deletes only the rows it created; ownership is tested with a uuid that matches nothing (`NIL_ID`), not another real account | All test files share one test user, so files running at the same time could delete each other's data (flaky tests). Every request makes real Supabase calls (0.9–4.5 s), so the 5 s / 10 s defaults timed out. `NIL_ID` goes through the same "0 rows → 404" path as someone else's data without touching real users |
| D27 | 2026-11-28 | The client calls the server only through `apiFetch` (`client/src/lib/api.ts`): it gets the token from `supabase.auth.getSession()` on every call, adds `Authorization: Bearer`, returns `null` for 204 and throws `body.message` for any non-2xx | One place adds the token, so no page can forget it. Asking Supabase each time means an expired token is refreshed for you. Throwing lets pages use the same `try/catch` as auth |
| D28 | 2026-11-30 | Subjects page differs from GS_2 on purpose: add is an inline row (not a pop-up), rename / archive are icon buttons (not a "⋮" menu), archived subjects are a `<details>` section (not a separate screen) | One tap fewer for each action (NFR_2) and less code (no modal focus handling, no menu state). The page still covers everything in SID_5 |
| D29 | 2026-12-01 | Deadline switch: the remaining APIs (progress, reports, plans, friends, feed) were written by Claude agents against one written API contract, then tested and reviewed by separate agents (security, validation) before I review them. Same folder pattern and house rules as my own modules | ~6 days left with ~70% of the stories unbuilt. The contract kept parallel work consistent; separate reviewers caught 4 bugs the authors missed. Explained in `docs/API-WALKTHROUGH.md` |
| D30 | 2026-12-01 | Streak = "gaps and islands" over distinct `local_date`s; the client sends `today`. A run ending today **or yesterday** is the current streak | Same time zone reason as D22. A streak isn't broken until the day is over, so a run that ended yesterday is still alive |
| D31 | 2026-12-01 | Feed visibility is one SQL fragment (`VISIBLE_TO_CALLER`: shared, not mine, accepted friend either direction) used by both `GET /feed` and the reaction upsert | NFR_1. One rule in one place, so what you can see and what you can react to can never drift apart |
| D32 | 2026-12-01 | Adding a plan item is one CTE statement: check the topic is mine → create or reuse the day's plan (`ON CONFLICT ... DO UPDATE` so it returns the id) → insert the item | All or nothing: a 404 or 409 leaves no empty plan behind. `DO NOTHING` returns no row when the plan exists, so it can't hand over the id |
| D33 | 2026-12-01 | One `friendships` row per pair (unique on `least`/`greatest`). Only the addressee of a pending request can accept or decline; either side can delete. Declining deletes the row | The DB blocks duplicates in both directions (same idea as D17). Known limit: a declined person can ask again; blocking that needs a `declined` status |
| D34 | 2026-12-01 | Cut for the deadline: proof photo (SID_22) and estimation trend (SID_27). Export (SID_28) is built in the browser from `GET /sessions` | Storage uploads are a time sink. Export needs no new endpoint because the client already has every session |
| D35 | 2026-12-01 | `app.ts` ends with a JSON error handler: broken JSON → 422 `{ message }`, anything else → 500 JSON | Express's default error page is HTML and shows the stack trace with file paths outside production |
| D36 | 2026-12-02 | Client screens (Today, Topics, Insights, Socials, Profile) written by Claude agents against a UI contract and the "App screens" section of `design/explorations/01-ember-evolved.html`, then checked by four reviewer agents (accessibility, UX, brand, GS storyboards). Shared look lives in `components/ui/classes.ts` + `EmptyState` | Same reason as D29. Shared classes keep five screens written in parallel identical. The reviewers caught contrast fails, `window.confirm`, a fake modal, bold/fill icons and a flame outside the streak badge. Explained in `docs/CLIENT-WALKTHROUGH.md` |
| D37 | 2026-12-02 | Logged-in pages sit under one layout route (`RequireAuth` → `AppLayout` → page) with a 5-tab bar. A running timer is saved in localStorage as its **start time**, not a counter; a "Session running" bar shows on every tab. A stopwatch older than 4 h asks "Were you studying the whole time?" before saving | The tab bar is written once. Elapsed = now − start, so the timer survives reloads, tab switches and a sleeping phone. The 4 h check stops a forgotten timer from logging a 9-hour night |
| D38 | 2026-12-02 | One estimate rule for the whole app (`estimateStatus` in `components/topics/TopicProgress.tsx`): Not started · On target (within ±10%, at least ±5 min) · Over by X · In progress | Topics and Insights showed different labels for the same numbers. One function means one answer |
| D39 | 2026-12-02 | Month calendar moved to Profile (GS_6); Insights is three tabs: Analytics · History · Reports (GS_4). Flame icon only on Today's streak badge | Matches the storyboards. The flame rule is D13 |
| D40 | 2026-12-02 | `npm run seed` fills the two test accounts with demo data (5 subjects, 14 topics, ~5 weeks of sessions, a plan, a friendship, reactions). It runs in one transaction on one `PoolClient`, deletes only what it creates, and dates are relative to today. Test files no longer delete all of the test user's subjects; `npm test` skips `dist/` | Every screen needs data to demo and test by hand, and the submission asks for test data + sample logins. `BEGIN`/`COMMIT` only work on one connection (`pool.query` may pick another). Relative dates keep the streak alive whenever it runs. Old compiled tests in `dist/` showed as 10 fake failures |
| D41 | 2026-12-02 | Proof photos live in a private Supabase Storage bucket (`proofs`, 5 MB, jpeg/png/webp, no storage policies). The server holds the service role key (`lib/storage.ts` only) and hands out signed links: a one-file upload ticket, then 1-hour view links | The feed's privacy rule (D31) already decides who sees a session, so signing links only for rows those queries return reuses it. Storage policies would have copied the rule into SQL, two places that can drift. Cost: one more secret, on the server and on Render |
| D42 | 2026-12-02 | Photo upload is 3 steps: `POST /sessions/:id/proof-upload` → browser uploads with the ticket → `PUT /sessions/:id/proof { path }`. The path must be `<me>/<this session>/<uuid>.jpg/png/webp` and the file must exist. Every attach/replace/remove/delete sweeps the session's folder; 3+ files → 429. The browser shrinks photos to 1600 px JPEG first | The file never passes through Express. The path check blocks other users' folders and `../`. The sweep and cap stop orphans and storage-filling (security review). Shrinking fits phone photos under 5 MB and drops GPS data |
| D43 | 2026-12-02 | Estimation trend = per subject, studied topics in creation order with actual ÷ estimate. The summary compares the average distance from 1× of the older vs newer half of **finished** topics (archived, or past the estimate band) | Creation order is the "over time" axis. Distance, not the raw ratio, so 0.5× and 1.5× don't cancel. Unfinished topics would look 'far off' and flip the summary |
| D44 | 2026-12-02 | Logged-in app uses Brand & UI's "Ember Paper" colours (warm paper, white cards) through one `.app-theme` class on `AppLayout`; the landing keeps Ember Evolved's grey. Each colour has one meaning: ember = you / time studied / the main action, indigo = estimate, sage = done, danger red = errors only, gray stripes = over the estimate. Subjects get a dot (indigo, teal, berry, gold) by their position in your list | The app looked pale. Scoping the palette to the app leaves the finished landing untouched. Colours by list position, because a hash of the id gave 3 of 4 subjects the same colour; never ember or sage for subjects, so a dot can't be read as "actual time" or "done" |
| D45 | 2026-12-02 | Phone-first rules: no sideways scroll from 320 to 430 px (`scrollWidth = clientWidth`, checked in a browser), one `PAGE_TITLE`, button pairs as 2-column grids that may wrap, rename/archive icons only after tapping Edit, Today's "Next up" card right under the week strip, study days graded by time (under 1h / 1–2h / 2h+) with a legend | One `whitespace-nowrap` label made the whole page wider than the phone, which also cut off the tab bar and the focus timer. Ember Evolved puts the next action first. A legend keeps "how much" from being colour only (WCAG 1.4.1) |
| D46 | 2026-12-02 | New `profile/` module on `/me`: `GET` adds all-time totals, `PATCH` renames (1–50 characters, no control or invisible/bidi characters), `DELETE` deletes the account with Supabase's admin `deleteUser` (cascades every row), then removes the user's photos in chunks of 1000. Migration 004 puts the name rules in the database too | The name rules must hold for every way a name gets in, including a direct Supabase sign-up. Deleting the auth user first means a storage hiccup can never leave a half-deleted account; leftover private files only cost space |
| D47 | 2026-12-02 | Friends see each other's current streak (feed: only on the newest post; friends list). Only accepted friends, and the server accepts `today` only within ±1 day of its UTC date | The security review found a friend could ask for your streak on every past day and rebuild your study history. The streak counts unshared sessions too, which Socials now says out loud |
| D48 | 2026-12-02 | Changing the password signs out other devices; Supabase dashboard: "Secure password change" on, minimum password length 8 | Someone on an unlocked laptop shouldn't be able to take the account over; the forms already require 8, and the server should agree |
| D49 | 2026-12-02 | Root README in the layout of high-star repos (centered logo, tagline, link row, badges, landing screenshot, phone gallery), about 1,500 words. Detail lives in docs: route table in `docs/API.md`, hosting steps in `docs/DEPLOYMENT.md`, security model in `docs/submission/DATA-MANAGEMENT.md`. Live URLs are placeholders until filled in | A survey of 12 popular app READMEs (supabase, cal.com, twenty, documenso, excalidraw, immich, formbricks, hoppscotch, outline, plausible, maybe, AppFlowy): 12/12 show screenshots, 0/12 a file tree or API list, median ~1,050 words. A README is the front door; graders still need setup steps to run the zip |
| D50 | 2026-12-02 | Publish the design, never the values: architecture, folder names, route names and env var NAMES are fine in a public repo; secret values, real emails, the project URL/ref and test passwords are not. `.env.example` files hold placeholders only. `design/` stays gitignored (it holds my personal email) | The repo is already public, so the README only summarizes code anyone can read. OWASP: security through obscurity fails when it's the only control; the real protection is the token check, RLS and the service role key staying on the server. The history check found no secrets (the only committed .env was empty) |
| D51 | 2026-12-02 | Source zip (checklist B) is built from `git ls-files --cached --others --exclude-standard`, saved outside the repo in `MP/submission/StreakLy-source.zip` | That list follows .gitignore, so .env, node_modules, dist, design/ and the walkthroughs can never slip in. Zipping the folder by hand would include `server/.env` with the service role key |
| D52 | 2026-12-03 | Laptop-only styles sit behind a custom Tailwind variant `desk` = `(min-width: 64rem) and (hover: hover) and (pointer: fine)`. Only `desk:` classes are appended (or `hidden desk:*` elements / `contents desk:*` wrappers); phone, tablet and iPad classes are never edited | iPad Pro landscape is 1366px, wider than many laptops, so width alone can't tell them apart; touch screens report `pointer: coarse`. The phone and tablet layouts were already approved, and 52 before/after screenshots were pixel-diffed to prove they didn't change |
| D53 | 2026-12-03 | On laptops a 240px left sidebar replaces the bottom tab bar. Pages use a 12-column grid up to 80rem with one dominant element each (Today: week strip; Subjects: per-subject estimate bars; Subject page: Estimated vs Actual numerals; Insights: tabs kept per GS_4, but Reports shows both reports side by side; Socials: feed with a rail for search, requests and friends; Profile: big calendar; auth pages: split layout with a streak row). The Subject page rail shows from 80rem | The audit found every page was a 528px column using 37% of a 1440px screen. Research (Linear, Sunsama, Duolingo web, GitHub/GitLab profiles) favors a sidebar, a main column with a rail, and one hero element over a set of equal cards |
| D54 | 2026-12-03 | Laptop review fixes: `desk:w-full` on every `<main>` (`mx-auto` inside the grid made pages shrink and jump), the active nav item marked with a 3px bar and not only colour (WCAG 1.4.1), sticky rails get a max height and scroll (2.4.11), Analytics split 5fr/7fr instead of equal halves, all-time stats as a ruled list, "2h 10m left" instead of a repeated "In progress" | Found by the validator and three reviewers (accessibility, UX, brand/storyboards). Left out on purpose: the "Over by" tag colour, the red Delete button and the landing page tweaks, because they would change the phone or iPad screens |
| D55 | 2026-12-03 | Three kinds of waiting. App-level waits (the auth check, subject colours) show the brand logo with its staircase lighting up in order. It appears only after 300ms, stays at least 500ms, and after 6s adds "Waking up the server…". Page data shows skeletons copied from the real layout classes (same heights, line boxes of `1lh`, list lengths remembered per tab). A refresh behind data already on screen dims it to 75% after 300ms instead of blanking it | Containers grew when data arrived, and Profile moved by a CLS of 0.207 on phones. Copying the loaded classes into the skeleton means nothing can move when the real content swaps in. The delays stop fast loads from flashing. The Render free plan sleeps, so a long wait needs a reason on screen |
| D56 | 2026-12-03 | GET replies are cached per tab, per user, per exact path (`cachedGet`), so a page you come back to draws at once and refreshes behind. Any POST/PUT/PATCH/DELETE empties the cache before and after it runs. A generation counter stops a GET that started before a clear from refilling it. A failed refresh deletes its entry. A different user (or logout) clears the cache and the remembered list sizes | The reviewer found that an old reply landing after a logout could show user A's data to user B. Emptying on every write is cruder than updating entries, but one write can move many totals (streak, progress, reports), so it's the safe choice |
| D57 | 2026-12-03 | Optimistic UI for changes whose result the client already knows (plan add/remove, archive/unarchive, rename, reactions, share toggle, session delete, photo remove, friend accept/decline/remove, profile rename): snapshot, update on screen, send, and on failure put the snapshot back and show the existing alert. One request per item at a time (`aria-disabled`, handler returns early). A list reply that was read while a change was in flight is thrown away and fetched again. Not optimistic: creates that need the server's id, sign-in and sign-up, uploads, account delete | Most of these taps can't fail in normal use, so waiting a round trip for them just felt slow. A rollback must be exact and must keep keyboard focus somewhere sensible (WCAG 2.4.3). An older reply landing after the tap would quietly undo it |
| D58 | 2026-12-03 | Proof that loading changed nothing once loaded: 65 screenshots (5 devices × 13 pages) pixel-diffed against the committed build. The only differences are a new friend request in the demo data and anti-aliasing that also differs between two captures of the same build. Layout shift with 800ms added to every API call: about 0.001 or less on every page, phone and laptop, first and second visit | The rule from D52 still holds: phone, tablet and iPad screens don't change. CLS under 0.1 counts as "good"; the target was under 0.02 |
| D59 | 2026-12-03 | The app loader shows the wordmark under the logo: the letters of "streakly" rise one after another (300ms each, 40ms apart) and an ember line draws under it on the staircase's 1.6s cycle. Unknown addresses get a 404 page (`path="*"`, outside both guards) in the auth shell, with "Back to Today" when signed in and "Go to the home page" otherwise | A loader with the name reads as the brand, not as a stall. Before, a mistyped address showed a blank page. Sending a signed-out (or still-loading) visitor to `/` is always right, because `/` already forwards a signed-in user to Today |
| D60 | 2026-12-03 | Laptop depth: a sand frame (`--color-frame` #ece3d5) behind the sidebar, the page as a raised, rounded sheet inset 8px from the frame, a still ember light in its top corner (`canvas-wash`, two radial gradients), and card shadows tinted warm brown instead of grey. The sidebar's border was removed because the change of tone separates it. No white tile behind the logo. Nothing moves in the background | The laptop layout looked flat and pale. One tonal step plus warm shadows gives depth with only the brand colours. A moving background would compete with the study timer. Every rule sits behind `desk:`, so phones, tablets and iPads don't change (D52) |
| D61 | 2026-12-03 | Motion follows one standard (Emil Kowalski's): a shared strong ease-out `cubic-bezier(0.23, 1, 0.32, 1)` in `@theme` (which also upgrades Tailwind's `ease-out` class), UI motion under 300ms, buttons press to `scale(0.97)` in 160ms and animate only transform and colours, sidebar hovers animate colour only, and the subject-card chevron nudges on laptops only. Kept on purpose: the landing headline's 0.6s rise and the week strip's 500ms fill | An animation review found weak built-in curves, a bare `transition` animating about 15 properties, a quiet button with no press feedback, and a hover nudge that could fire on touch. The two slower animations are seen once (landing) or once a day (a counted day), so they can afford to be slower |
| D62 | 2026-12-06 | A session must last at most 24 hours and its `local_date` must be within one day of its start (time zones can move the local day by one). Hours are rounded to 2 decimals before the range check. Oversized request bodies get 413, and Express no longer names itself in a header. The client sends `X-Frame-Options: DENY` and `frame-ancestors 'none'` | A final security and correctness review found that a session dated 2099 was accepted, a start in 1900 crashed with 500 (integer overflow), and 0.001 hours crashed with 500 (numeric(5,2) rounds it to 0). Framing protection stops another site from tricking a click on Delete account. Left out on purpose: rate limiting (a new dependency) and name length limits (the client and server messages would both change) |
| D63 | 2026-12-06 | Socials review fixes: one error box when the API is down, Keep (not Remove/Decline) gets focus and Escape cancels, a pressed reaction has a filled icon, Accept and Decline are announced to screen readers, a one-letter search says "Type at least 2 letters", stale search results are hidden, the refreshing feed dims to 85%, every pressable gets the 0.97 press, new rows fade in with `@starting-style`. Reactions are compact pills on every screen. The landing sample feed copies the real feed's streak pill, reaction buttons and friend tints, and shows a third post clipped with a fade (`inert`). The landing email box stays as it was (only a pointer cursor on its button) | Three reviews (UI/UX with screenshots, motion, accessibility) found the landing preview had drifted from the app and a few focus, colour-only and contrast issues. Stacked icon-over-label reaction buttons made phone posts bulky. A clipped post says "the feed keeps going" without making the section taller. Live email validation was tried and removed: the browser's message repeats the whole typed text and grew longer than the form. Left out: compact request cards and grouping posts, because both redesign the phone the day before the deadline |
| D64 | 2026-12-06 | Streak milestones at 1, 3, 7, 14, 30, 100, 200 and 365 days, drawn as the logo's Streak Grid filling up (3x3, then 4x4 on night colours past a month). The Today badge changes look by stage and opens a "Your streak" sheet (native `<dialog>`) listing every milestone. Statuses follow the current streak, and a milestone reached in an earlier streak stays lit as "Reached before". The badge's squares light up only when a new tier is reached (`localStorage`). Profile names the current tier. No server change | The streak number had no next step to aim for. TikTok, Snapchat and Duolingo all mark milestones, and Duolingo reports higher retention from them. Research on broken streaks shows threatening designs make people quit, so milestones are never taken back and the copy stays calm. The grid is StreakLy's own mark; the flame is every streak app's. Left out: celebrations on crossing a tier, streak freezes and sharing |

---

## 4. Gotchas (things that trip up Supabase beginners)

- **RLS (Row Level Security) — turn it ON for every table.**
  - Supabase auto-creates a public API for your tables.
  - Without RLS, anyone with your public key could read them.
  - RLS on + no policies = public API blocked. Your Express server still works (it connects directly).
- **Two kinds of keys.**
  - `anon` key → safe for the React app.
  - `service_role` key → **server only. Never** put it in `client/` or GitHub.
- **`.env` never goes in Git.** Add it to `.gitignore` before your first commit.
- **Time zones.** Store timestamps in UTC; streaks use `local_date` (the student's own day).
- **Free tier pauses** after ~1 week with no activity. Opening the dashboard wakes it up.
  - Symptom: `pg` error `tenant/user postgres.<project> not found` from the pooler.
- **Never trust a user id from the URL or body.** The server takes it from the verified token only (`res.locals.userId`).
- **Empty token = danger.** `getUser("")` falls back to the client's saved session, so `requireAuth` must reject a missing token before calling it.
- **`npm audit fix --force` can downgrade packages** across major versions. Read what it changes; revert with `git checkout -- package.json package-lock.json`.
- **Single-page apps 404 on refresh in production.** Vercel looks for a real `/login` file. `vercel.json` rewrites every path to `index.html` so React Router can handle it.
- **Hooks go before any early `return`.** React needs hooks called in the same order every render; a `return null` above `useLocation()` would skip it on some renders.
- **Don't redirect while the session is still `undefined`.** Supabase hasn't answered yet; guessing "logged out" sends logged-in users to `/login` on every refresh.
- **Commit new files together with the files that import them.** Untracked files don't show in `git diff`; committing only `App.tsx` would break the build at that commit.
- **`index.html` is plain HTML, not JSX.** Use `class`, not `className`. The browser ignores attributes it doesn't know.
- **Tailwind ignores unknown classes without warning.** Typos like `sr-on`, `px3.5` or `hover:shadow-sheet` just do nothing. Check with DevTools → Inspect → Styles.
- **Tailwind v4: a plain number in `leading-*` is a spacing unit.** `leading-1` = 4px line-height. Line-height 1 is `leading-none`.
- **An SVG in `<img>` can't see the page's CSS.** No CSS variables, no `currentColor`. Hard-code colors in `public/` files; put icons that follow the text color inline.
- **`<Navigate>` vs `navigate()`.** The component only works when rendered (guards). In event handlers, use the `useNavigate()` function.
- **Label router state:** send `{ email }`, not a bare string, and read `location.state?.email ?? ""`. `location.state` is `any`, so TypeScript won't catch a wrong shape.
- **`<ol>` / `<ul>` may only contain `<li>`.** Anything else confuses screen readers and the grid.
- **`React.FormEvent` is deprecated** in the current React types. Use `React.SubmitEvent<HTMLFormElement>` for form submits.
- **`overflow-hidden` freezes scroll-driven animations.** It turns the element into a scroll container, so `view()` follows it instead of the page. Use `overflow-clip`.
- **A keyframe that ends at `clip-path: none` snaps instead of animating.** Give it an explicit `to { clip-path: inset(0); }`. Opacity and transform don't need this.
- **Scroll animations at the bottom of the page need pixel ranges.** The page can't scroll past the footer, so a percentage end point might never be reached.
- **A CSS duration or delay needs a unit.** `"2400"` is thrown away; `"2400ms"` works.
- **`motion-reduce:animate-none` freezes; `motion-reduce:hidden` removes.** Remove anything that would read as data when frozen (like the half-filled session tide).
- **Check which module auto-import picked.** `Fragment` comes from `"react"`, not `"react/jsx-runtime"`.
- **`result.rows` is always an array, even with no match.** `[]` is truthy, so `if (!result.rows)` never fires. Check `rows[0]`.
- **An `UPDATE` that matches nothing is not an error.** It changes 0 rows and returns `[]`. An `INSERT` either returns the row or throws.
- **Postgres error codes to translate:** `23505` duplicate → 409, `22P02` not a valid uuid (`/subjects/abc`) → 404. Check them with `err instanceof DatabaseError` (from `pg`) so TypeScript allows `err.code`.
- **`if (!value)` rejects `false`.** For a boolean input, check `=== null`, or unarchiving (`false`) gets a 422.
- **Postman's raw body defaults to Text.** Pick **JSON**, or `express.json()` skips the body and `req.body` is `undefined`. In Express 5, use `req.body?.name`.
- **`req.params` in a separate controller is `string | string[]`.** Type it with `Request<{ id: string }>`. `req.params.id[0]` silences the error but gives the first character.
- **`req.body` is `any`.** TypeScript won't warn when you pass it to a typed function, so validate it yourself.
- **A handler that neither sends a response nor calls `next()` hangs the request.** An empty `catch {}` does exactly that.

---

## 5. Mini Glossary

- **Supabase** — hosted Postgres + login + file storage.
- **JWT / token** — a signed "ID card" the client gets after login and sends with each API call.
- **Middleware** — a function that runs before your route (e.g. "is this user logged in?").
- **Migration** — a numbered SQL file that changes the database. Run in order.
- **Walking skeleton** — the thinnest version of the whole app, deployed, end to end.
- **RLS** — Postgres rules that control which rows each user can see.
- **Context / Provider** — a "bulletin board" in React: the Provider pins a value up, any component below reads it (`useAuth()`) without passing props down.
- **Route guard** — a layout route that checks something (logged in?) and either redirects with `<Navigate>` or shows the page with `<Outlet />`.
- **Navigate `state`** — a note attached to a redirect; the next page reads it with `useLocation().state`.
- **Design token** — a named design value (color, font) defined once. In Tailwind v4, `--color-paper` inside `@theme` creates `bg-paper`, `text-paper`, etc.
- **Props** — the inputs a component receives, like function arguments. `{...r}` (spread) passes every field of an object as props.
- **`key`** — a unique id React needs on each element a `.map()` returns, so it can tell list items apart between renders.
- **Scroll-driven animation** — CSS `animation-timeline: view()`: the animation's progress follows the element's position on screen instead of a clock, so it plays as you scroll and reverses when you scroll back.
- **`@property`** — registers a CSS variable with a type (like `<integer>`), so the browser can animate it instead of jumping between values.
- **Fragment** — `<Fragment>` / `<>` groups several elements without adding a wrapper to the page. Use the long form when it needs a `key`.
- **Derived state** — a value computed from state you already have (like the shown reaction count from `isPressed`), instead of a second piece of state to keep in sync.
- **Landmark** — a region screen readers can jump to: `<header>`, `<nav>`, `<main>`, `<footer>`. One `<main>` per page.

---

## 6. Daily Log

> Format: date · what I did · what I learned · next step. Keep it 3–5 lines.

### Day 1 — Tue, 2026-10-13

- **Did:** Planned the build order with my mentor. Created this dev log.
- **Learned:** Supabase = Postgres + Auth + Storage. Same DB-first approach as SkolarTrack still works.
- **Next:** Phase 0 — GitHub repo, `.gitignore`, Supabase project (Singapore).

### Day 2 - Friday, 2026-10-16

- **Did:** Finished Phase 0 and Phase 1. Created the initial Setup in my local directory and the initial Setup for the Supabase. Finished creating the sql file and the database tables and I already queried it to the supabase.
- **Learned** Supabase user authentication, table editors, sql editors, storage.
- **Next:** Phase 3 - Server skeleton and /health check

### Day 3 — Sat–Sun, 2026-10-17 to 2026-10-18

- **Did:** Set up commitlint + husky + a commit message template. Scaffolded `server/` (Express 5, TypeScript, `tsx` dev script, `pg`, `dotenv`). Moved the entry point to `server/src/index.ts`, added the `pg` pool in `server/src/config/db.ts`, and wrote `GET /health` and `GET /health/db` (`select 1`).
- **Learned:** Express setup (`express.json()`, routes, `app.listen`), how a `pg` `Pool` takes the connection string from `.env`, and that the app should fail fast if `DATABASE_URL` is missing.
- **Stuck on:** Nothing recorded yet. `/health/db` still needs a real run against Supabase.
- **Next:** Run `npm run dev`, hit `/health` and `/health/db`, then commit the `src/` restructure and deploy to Render.

### Day 4 — Fri, 2026-10-23

- **Did:** Added CORS to the Express server (origin from `CLIENT_ORIGIN`), built the client health-check page with Vite + React + Tailwind, and deployed it to Vercel with `VITE_API_URL` pointing at the Render API. Set `CLIENT_ORIGIN` on Render to the Vercel production URL. The live page shows "Server: connected".
- **Learned:** The browser blocks cross-origin API calls unless the server sends CORS headers. `VITE_` env vars are baked into the client bundle, so they must be public values. Client and server each need the other's URL, so deploy order matters. Vercel has a production domain, a branch alias and per-deploy URLs; only the production one goes in CORS.
- **Stuck on:** `/health/db` hung on mobile data. Postgres connections stalled while HTTPS worked, and the same setup worked on school Wi-Fi, so the likely cause is my carrier filtering Postgres traffic. Fix for now: develop on Wi-Fi.
- **Next:** Phase 4 — Supabase Auth: sign up / log in with `supabase-js`, then `requireAuth` middleware and `GET /me`.

### Day 5 — Sun, 2026-10-25

- **Did:** Added `@supabase/supabase-js` and a shared client in `client/src/lib/supabase.ts` (fail-fast guard on the two env vars). Built the `SignUp` page (controlled inputs, `signUp`, loading state, error/success message) and tested short password, duplicate email and empty fields. Added the Supabase env vars on Vercel and redeployed; sign-up works on the live site and the `profiles` trigger creates the row.
- **Learned:** The client talks to Supabase **Auth** (anon key, gets a JWT) while the server talks to the **Postgres** database; the token links them. A JWT carries `sub` (user id), `exp`, `email` and a DB `role`, and is signed so it can't be edited. `VITE_` vars are public by design (anon key and URL are safe; `service_role` never is). Vercel warns about `VITE_` + key names; I had to use "Change to Config" to save them.
- **Stuck on:** Vercel blocked saving the `VITE_` variables until I switched them to Config. With confirmation off, `signUp` logs the user in, so the "Check your email" message is wrong for now.
- **Next:** Log-in page (UC02, `signInWithPassword`), then a design pass on the shared auth screen, then `requireAuth` and `GET /me`.

### Day 6 — Fri–Sun, 2026-11-06 to 2026-11-08

- **Did:** Built the `Login` page (`signInWithPassword`, `autoComplete="current-password"`). Added React Router: `BrowserRouter` in `main.tsx`, routes for `/signup` and `/login`, `/` redirects to `/login`. Reverted an `npm audit fix --force` that downgraded eslint 10 → 9. On the server: added `@supabase/supabase-js`, a stateless client in `server/src/lib/supabase.ts`, the `requireAuth` middleware (checks header, `Bearer` format, empty token, then `getUser(token)`, stores `res.locals.userId`), and a first version of `GET /me` (parameterized `SELECT` on `profiles`, 404 if missing).
- **Learned:** `BrowserRouter` must wrap everything that uses router hooks or `<Link>`. `<Link>` uses `history.pushState` instead of reloading the page. StrictMode is dev-only and runs effects twice. `VITE_` vars are for the browser; the server reads plain `process.env`. Browser client keeps the session in localStorage and refreshes it; the server client must keep nothing, because each request carries its own identity. Middleware either rejects or calls `next()`, never both. `res.locals` is per-request storage, not localStorage. Same error for wrong email and wrong password prevents user enumeration. Parameterized SQL (`$1`) stops SQL injection.
- **Stuck on:** Supabase project was paused, so the pooler said "tenant/user not found" (restored it). `--force` broke eslint. Took a while to understand why the server must not save a session.
- **Next:** Make `GET /me` send only the profile row (not the whole `pg` result) and list columns instead of `SELECT *`. Set `engines.node` to `>=22` in `server/package.json` (supabase-js needs it). Curl-test `/me`: no header, `Basic`, garbage token → 401; real token → 200. Commit, add `SUPABASE_URL` + `SUPABASE_ANON_KEY` on Render, test live. Later: Vercel refresh 404 on `/login` (SPA rewrite), Log out (UC03), Reset password (UC04).

### Day 7 — Mon–Wed, 2026-11-09 to 2026-11-11

- **Did:** Fixed `GET /me` to return only `{ profile: { name } }`. Added the `Today` page and Log out (UC03). Added the Vercel SPA rewrite. Wrote `PRODUCT.md`. Built `AuthProvider` + `useAuth` and the `RequireAuth` / `RedirectIfAuthed` route guards, then removed the manual `navigate` calls from Today and Login. Got a code review (no critical issues) and fixed its main point: after logging in, users go back to the page they were trying to open.
- **Learned:** Context shares one session with the whole app; `createContext(null)` + a `throw` in `useAuth` makes a missing provider fail loudly. Three session states (`undefined` / `null` / `Session`) let the guards wait instead of guessing. `onAuthStateChange` fires `INITIAL_SESSION` on subscribe, so it alone covers refresh, login, logout, token refresh and other tabs; unsubscribe in the effect cleanup. Guards are layout routes with `<Outlet />`. `<Navigate state={...}>` carries a note to the next page; `?.` reads it safely and `??` gives a fallback. Hooks must run before any early `return`.
- **Stuck on:** Why the redirect "forgot" the intended page. It looked fine because `/today` is the only protected route, so the bug was hidden.
- **Next:** Landing page on `/` (Ember Evolved + Brand & UI). Then Reset password (UC04; keep its page outside `RedirectIfAuthed`). Remove the "Session:" debug line and the Sign Up / Log In links from `App.tsx`. Set `engines.node` to `>=22` in `server/package.json` (still `>=20`).

### Day 8 — Wed, 2026-11-11

- **Did:** Started the landing page. Picked the design calls (grey background, Streak Grid logo, flame only in-app, no stock photos). Added design tokens and fonts, routed `/` to `Landing` under `RedirectIfAuthed`, and cleaned the debug UI out of `App.tsx`. Built the logo SVG, nav, hero, week strip, streak count and the email form that sends the email to `/signup`. A code review caught that `RequireAuth` was redirecting to `/` (losing the "where were they going" note) and that the state was an unlabeled string; fixed both.
- **Learned:** Vite turns `import "./index.css"` into a `<style>` in `<head>`, so CSS imported in `main.tsx` styles the whole page, not just `#root`. `index.html` is plain HTML (`class`, not `className`). Tailwind v4 `@theme` tokens become classes; arbitrary values use `[...]` and `_` for spaces. `max-w-7xl mx-auto` caps and centers a page. `items-baseline`, `tabular-nums`, `min-w-0` on flex inputs, `sr-only` labels. `<Navigate>` is for rendering, `useNavigate()` for events. Router state should be a labeled object.
- **Stuck on:** Why the page looked stretched on a wide screen (no width cap). Several Tailwind typos that failed without any error.
- **Next:** Commit the form + fixes. Estimate card. Then animations, the How it works / Friends sections, the phone layout, and an accessibility pass. Reset password (UC04) after the landing page.

### Day 9 — Thu–Sat, 2026-11-12 to 2026-11-14

- **Did:** Finished the landing page build (steps 0–7): night tokens and base rules, sticky header, responsive hero, estimate band with a second bar and legend, How it works with step markers and a video slot, Friends with a sample feed, night footer, and the squares filling one by one on load. Refactored the feed into `ReactionButton` and `FeedPost` driven by a `posts` array, swapped pasted SVGs for `@phosphor-icons/react`, and split the components into `components/landing/` with a shared `sampleWeek.ts`. Then designed a motion pass in `design/landing.html` (scroll-driven sections, a twinkling night grid in the footer, five hero options to choose from).
- **Learned:** Phone-first Tailwind (unprefixed = phone, `lg:` adds desktop), `clamp()`, `minmax(0, …)`, `aspect-square`, `rounded-[24%]`. `absolute` positions against the nearest `relative` ancestor (a missing `relative` gave a full-screen orange block). `{cond && <X/>}` renders only when true; `{0 && …}` prints "0". `aria-label` takes text, `aria-labelledby` takes an id, and `aria-hidden` must never go on something people interact with. Components and props, `key` on whatever `.map()` returns, spreading props, default vs named exports, `../` import paths. A page file that exports a constant breaks Vite's Fast Refresh, so shared data gets its own `.ts` file (which also removed a circular import). Inline `style` for per-item values like animation delays. `git commit --amend` is only safe before pushing.
- **Stuck on:** Many silent Tailwind typos (`gap3.5`, `shrink 0`, `order-line-2`) and misspelled ARIA attributes, which fail without any error. A missing `https://` on the LinkedIn link. Scroll animations froze under `overflow-hidden` (it turns the element into a scroll container); `overflow-clip` fixes it.
- **Next:** Pick the hero motion options and build the motion pass from `design/landing.html`. Fix the estimate legend (the "Estimate" label slipped into the second `<li>`) and the stray "/" in the video badge. Then the accessibility pass, then Reset password (UC04).

### Day 10 — Sat–Sun, 2026-11-14 to 2026-11-15

- **Did:** Fixed the estimate legend and the video badge. Built the motion pass: estimate bars draw on scroll, feed posts rise in, the footer week fills square by square with today pulsing under a twinkling night grid, and all five hero options (headline words rise, the "6" counts up, today's pulse ring and session tide, a daytime grid behind the headline). Kept the How it works markers static because the video already explains that section. Split `Landing.tsx` (~540 lines) into `Header`, `Hero`, `EstimateBand`, `HowItWorks` and `Friends`, so it's now 21 lines. Ran an accessibility audit and fixed the nested `<main>`, the "client" page title, the low-contrast email border and the reaction buttons, which now actually toggle.
- **Learned:** `@keyframes` is the script; `--animate-*` in `@theme` and `@utility` turn it into a class. `animation-timeline: view()` runs an animation on the scroll instead of a clock, and `animation-range` sets where it starts and ends. Guard motion with `@media (prefers-reduced-motion)` and `@supports` so everyone still sees the finished state. The browser can only blend between values of the same kind: `inset()` to `none` snaps halfway, so `draw-x` needed an explicit `to`. Pixel ranges finish in one or two wheel notches; `cover` percentages scale with the screen. `@property` makes a CSS variable a real integer so it can count, and a CSS counter prints it. A `.map()` that returns two siblings needs a `<Fragment key>` (the `<>` shorthand can't take a key). Spaces between inline-blocks go outside them as `{" "}`. Data moves into the component that uses it, so the sections need no props. Each page owns its own `<main>`. Derive state instead of duplicating it: store only `isPressed` and compute the count. The label says what a button is; `aria-pressed` says whether it's on.
- **Stuck on:** Scroll fills that jumped from empty to full: the range was too short, and then the keyframe ended at `none`. Thinking the footer wasn't animating when it was, because it all happens at the very bottom of the page. A `.map()` returning a span plus a space (`')' expected`). Auto-import picking `react/jsx-runtime` instead of `react` for `Fragment`. A count formula that showed 4 on load for reactions that started pressed.
- **Next:** Reset password (UC04), with its page outside `RedirectIfAuthed`. Hook up the How it works video when it's ready (the play button is a placeholder until then). I decided not to add a WCAG 2.2.2 pause control: the loops are small and decorative, and reduced motion already stops them. Still open from Day 7: set `engines.node` to `>=22` in `server/package.json`.

### Day 11 — Tue–Thu, 2026-11-17 to 2026-11-19

- **Did:** Built Reset password (UC04). `ForgotPassword` calls `resetPasswordForEmail` and shows the same message whether or not the email has an account. `ResetPassword` calls `updateUser`, signs out, and sends the user to `/login` with a note, so they log in once with the new password to help it stick. With no session it shows "invalid or expired" and a "Request a new link" link. Both routes sit outside `RedirectIfAuthed`. Added the "Forgot Password?" link to Login, and Login now shows the reset note. Added the reset URLs to the Supabase Redirect URLs allow list. Then styled all four auth pages from the Ember Evolved Log in screen: a shared `AuthShell` (logo, tagline, page title, and the lock line pinned to the bottom), a show/hide eye on every password field, and a password hint under the input. Sign up now asks for a name and sends it through `options.data` so the profile trigger stores it. The expired-link state got its own "Link expired" screen with "Request a new link" as the main button. **Decisions:** no confirm password field on Sign up or Reset, which differs from GS_1, because the eye toggle shows typos directly and the reset flow covers the rest. The auth pages are one centered column at every screen size; no split layout on laptop.
- **Learned:** Clicking a reset link _is_ a login: Supabase checks the one-time token, makes a normal session and redirects with the tokens after `#` (the hash never reaches a server). supabase-js reads them on startup (`detectSessionInUrl`) and fires `PASSWORD_RECOVERY`. That's why the reset page can't sit inside `RedirectIfAuthed`. `redirectTo` must be a full URL: `window.location.origin` is the site, and `pathname` is only the path. JSX inside an event handler does nothing; only a returned element renders, so events use `navigate()`. `onChange` needs a function, not a call. Router state should be a labeled object because `/login` gets notes from more than one page. `signOut()` logs out every device, which is what you want after a reset. `CLIENT_ORIGIN` comes from `server/.env` locally and from the Render dashboard in production, and it lists the client (Vercel), not the server itself. "Declared but never read" usually points at the bug. `children` lets one shell wrap any page content. Spacing groups things: small gaps inside a group and big gaps between groups, so a title sits close to the form it names. `my-auto` in a flex column centers the content and pushes the next item to the bottom. A placeholder disappears as you type, so rules go in a hint linked with `aria-describedby`, and placeholders only show a format. Sign-up research: ask for the fewest fields. A name is worth it here because friends see it, and the email-prefix fallback would leak part of the email.
- **Stuck on:** `redirectTo` as a bare path, then `pathname` instead of `origin`. An error message overwritten by the success message (missing `else`). `onChange={setPassword(password)}`, then an arrow function that still saved the old value. A `<Navigate>` inside the submit handler that never navigated. A link with no text. On the restyle: a hardcoded `type="password"` that made the eye do nothing (twice), silent Tailwind typos again (`outline-hiden`, `underliine`, `text--[14.5px]`, `mt-3` for `-mt-3`), and a hint placed inside the input's `relative` wrapper.
- **Next:** From the code review, before pushing: remove the stray `c` after `{message}` in `SignUp.tsx`, and trim the name before sending it (a name of only spaces passes `required`). Fix the last commit's message with `git commit --amend` (it only touched Forgot/Reset). Then push the 3 local commits. Soon: give success messages their own non-error style (not orange `role="alert"`), and extract a shared `PasswordInput` (input + eye + hint) so Log in, Sign up and Reset stop drifting. Test the full email flow (link → new password → `/login` → old password fails, new one works) and a real sign-up with a name (check the `profiles` row). Check that the Supabase minimum password length is 8 to match the forms. Low priority: the reset form also shows for normal sessions; the "Password changed" note survives a reload; submitting with the eye on can skip the browser's save-password prompt. Still open from Day 7: set `engines.node` to `>=22` in `server/package.json`.

### Day 12 — Fri, 2026-11-20

- **Did:** Wrote `docs/CODE-GUIDE.md`, a guide to every file and function with suggested comments and a list of legacy-code issues for the maintainability deliverable. Fixed the wrong `RequireAuth` comment (it said users go to `/`). Sign up now trims the name, rejects a blank one, and sends it under the `name` key the profile trigger reads. Built the whole Subjects API (Phase 5): `GET /subjects` (own subjects, newest first), `POST /subjects` (201, 422 for a bad name, 409 for a duplicate), `PATCH /subjects/:id` (rename, 404 when not found or not yours), and `PATCH /subjects/:id/archived` (one route for archive and unarchive, D16). Every query filters by `id AND user_id`, so a valid token can't touch someone else's subject. Tested every route in Postman, including another user's id. Then refactored into `server/src/subjects/` with `subjects.routes.ts` (Express `Router`, `router.use(requireAuth)` once), `subjects.controller.ts` (validation, status codes, DB error codes) and `subjects.model.ts` (SQL only, typed with a `Subject` type). `index.ts` went from about 150 lines to 55. Same Postman results after the refactor.
- **Learned:** The server gets the user id from the **verified token**, never from the URL or body; the token proves who you are, and `AND user_id` proves the row is yours. Send 404 for both "doesn't exist" and "isn't yours" so ids can't be probed. `res.locals` is a per-request box for passing data from middleware to the route, and it's never sent to the client. Status codes: 2xx ok (201 created), 4xx the client's fault (401, 404, 409, 422), 5xx the server's fault. POST returns the created item in the same shape as GET, so the client can add it to its list. Tables have no built-in order, so use `ORDER BY`. `trim()` returns a new string; `{ x }` sends the key `x`. A bare `return` is an early exit, and `finally` still runs. TypeScript basics: `: Type`, `type X = {...}`, `Type[]`, `A | B`, and `<Type>` to fill in a container (`Promise<Subject[]>`, `pool.query<Subject>`). A return type should say what can really happen: `INSERT` gives `Promise<Subject>`, `UPDATE` gives `Promise<Subject | undefined>`. MVC in an API: routes map paths, the controller handles HTTP, the model runs SQL; React is the view. Middleware calls `next()` or responds; the controller is the last stop, so it always responds. Grouping by feature vs by layer (D15). Why a `SELECT` before `INSERT` isn't enough (race condition, D17).
- **Stuck on:** A ternary missing its `:` part. `if (cleanName)` instead of `if (!cleanName)`. `{ cleanName }` sending the wrong key. `result.rows<...>` (type arguments only go on functions and types). `res.json(201)` instead of `res.status(201)`. `if (!result.rows)` that never fired. Postman sending Text instead of JSON. `req.params.id[0]` to silence a TypeScript error. A missing `await` and `if (!findSubjectsByUser)` in the controller.
- **Code review (2026-11-20, `d346c16..97e82b5`):** No real bugs. Ownership checks, validation and error handling all hold up. Small notes for later:
  - **No profile row:** if a user somehow has no `profiles` row, `POST /subjects` fails with `23503` (foreign key) and returns a generic 500. Handle `23503`, or make sure the profile exists.
  - **Case:** "Math" and "math" both get in, because `unique (user_id, name)` is case-sensitive. If they should count as the same, use a unique index on `(user_id, lower(name))`.
  - **No max length** on subject names. Reject long names (for example over 100 characters) with 422 in both handlers.
  - **HTML error page (older code):** if Supabase is unreachable, `requireAuth` calls `next(err)`, and with no error handler Express sends an HTML 500 instead of JSON. Return JSON in that `catch`, or add a JSON error handler in `index.ts`.
  - **Redirect detail:** `RequireAuth` saves only `location.pathname`, so a query string like `?tab=x` is lost after login. Only matters once a page uses query strings.
- **Next:** Commit `docs/CODE-GUIDE.md` (still untracked). Push. Remove the repeated code in the subjects controller (name check, `22P02`, `23505`). Decide on the case-insensitive and max-length rules from the review. Then the Subjects page in React (Phase 5 milestone: end to end, deployed). Later: move `GET /me` into its own module so `index.ts` has no SQL left. Still open from Day 7: set `engines.node` to `>=22` in `server/package.json`.

### Day 13 — Wed–Thu, 2026-11-25 to 2026-11-26

- **Did:** Removed the repeated code in the subjects controller: `parseName` in `lib/validation.ts`, and `isDuplicate` / `isInvalidId` in `lib/dbErrors.ts`. Set up automated tests with Vitest: 4 `parseName` unit tests first, then Supertest API tests. Split `app.ts` (builds the app) from `index.ts` (only `listen`) so tests can import the app without starting a server. Added a dedicated test user and `getTestToken`, which logs in on its own Supabase client and returns `{ token, userId }`. Tests now cover `GET /health` and `GET /subjects` (401 without a token, 200 with an array), and `afterAll` deletes the test user's subjects. Wrote `docs/VITEST-CHEATSHEET.md`. Started Topics: `topics.model.ts` (list, create, update, archive; every query joins `subjects` for ownership) and `parseHours` with boundary tests. 13 tests pass. Fixed two commit messages with `git rebase -i` (reword) before pushing.
- **Learned:** A helper answers a question; the handler decides the response, so helpers never touch `res` (a `return res...` inside a helper only exits the helper). Pass a helper only the value it needs (`req.body?.name`, not `req`), typed `unknown`. `catch` gets `unknown` because JS can throw anything. `!""` is `true`, so the handler's falsy check was hiding that `parseName("   ")` returned `""`; the test caught it. Vitest: `describe` / `test` names are what gets printed, so name the behavior; `toBe` vs `toEqual`; `expect(Array.isArray(x)).toBe(true)`, not `expect(x).toBe(...)`. A test with no function becomes a "todo", and a `describe` with no function makes the file "skipped" (both from a misplaced `)`; Prettier's extra `( ... )` is the clue). Supertest sends requests straight into `app` on a temporary port. `const` inside `beforeAll` shadows the outer `let`; a line starting with `{` is a block, so destructuring assignment needs `({ a, b } = obj)`. TypeScript narrows supabase-js's result after `if (error) throw`, so `session` is known to exist. `afterAll` runs even when a test fails. `pg` returns `numeric` as a string to avoid silently losing precision; `::float` makes it a number. `INSERT ... SELECT` inserts only the rows the `SELECT` finds. `$1`…`$4` match the array order, not the SQL order. `numeric(5,2)` holds at most 999.99, and boundary tests catch off-by-one limits. TypeScript can't see inside SQL strings. Colocated tests (`x.test.ts` next to `x.ts`) are a normal layout. Commit subject and body need a blank line between them.
- **Stuck on:** Renaming a parameter but not its uses (use F2). Misplaced `)` on `test(` and `describe(`. Shadowed `token` → `Bearer undefined` → 401. The `{ ... } =` parse error. `value > 1000` letting 1000 through. SQL typos the type checker didn't catch (`s.` with no alias, `user` for `user_id`, `RETURN`, a missing `RETURNING`, a missing `userId` in the params array). A test user that didn't exist yet (`Invalid login credentials`).
- **Next:** Topics controller (`parseName` + `parseHours`, 422 / 404 / 409, `isInvalidId`), `topics.routes.ts`, and `app.use("/topics", ...)`. Write `topics.test.ts` (it's empty now, so Vitest reports "No test suite found"). Then Study Sessions: `POST /sessions`, `GET /sessions` (filters), `PATCH /sessions/:id` (`is_shared`), `DELETE /sessions/:id`. Later: `POST`/`PATCH` tests for subjects. Decide whether an archived subject's name can be reused (it still counts as a duplicate today). Still open from Day 7: set `engines.node` to `>=22` in `server/package.json`.

### Day 14 — Thu–Sat, 2026-11-26 to 2026-11-28

- **Did:** Finished the Topics API: `topics.controller.ts` (list, add, edit, archive), `topics.routes.ts`, and `app.use("/topics", ...)`. Ran 23 manual checks as the test user (401, 422, 404, 409, 201, 200), including another user's subject (404 on create, empty list on GET). Planned Study Sessions from the requirements (SID_8, SID_9, SID_10, SID_25, NFR_3) and the `study_sessions` table: `POST /sessions`, `GET /sessions?subjectId=&from=&to=`, `PATCH /sessions/:id/shared`, `DELETE /sessions/:id` (D22–D25). Added `parseTimeStamp` and `parseLocalDate` with 6 tests (19 tests pass). Wrote `sessions.model.ts` (create, list with optional filters, share, delete) and checked every function against the DB as the test user. Then wrote `sessions.controller.ts` (`addSession`, `listSessions`, `setSessionShared`, `removeSession`) and `sessions.routes.ts`, mounted `/sessions`, and ran 37 manual checks: a fake `duration_seconds` from the client is ignored, NFR_3 cases get 422, every filter combination returns the right count, and another user's topic, session or subject gives 404 or an empty list. **All 8 planned endpoints (4 topics + 4 sessions) are done.** Wrote `topics.test.ts` (11 tests: create with trimmed name and numeric hours, 409, 422, 404 with `NIL_ID`, 401, missing `subjectId`, list, edit, archive). Changed `npm test` to run files one at a time with longer timeouts (D26), and each test file now deletes only its own rows. 30 tests pass.
- **Learned:** `req.query` vs `req.params`: params name one exact item and are part of the route (`/:id`, always a string); the query (`?a=1&b=2`) is optional extras like filters and can be a string, an array or missing. `/topics/:subjectId` would clash with `/topics/:id`, so a filter on a list goes in the query (or a nested route). A GET has no body, so its inputs go in the URL. Missing `await` makes the value a Promise, which is always truthy, and errors escape the `catch`; TypeScript doesn't flag it. A `catch` with no final response leaves the request hanging. `timestamptz` stores one moment in UTC and each browser shows it in its own time zone; the calendar day depends on where you are, so streaks need `local_date`. `::` is a Postgres cast (`'42'::integer`); it only changes the copy in the result, and `$2::uuid` tells Postgres a parameter's type when it's `null`. `($2::uuid IS NULL OR s.id = $2)` makes a filter optional in one fixed query. Postgres doesn't allow the table nickname on the left of `SET`. 204 means success with no body (`res.status(204).end()`). JS has no "just a day" type, so a `date` becomes a full moment. `new Date("garbage")` doesn't throw; it gives an Invalid Date whose `getTime()` is `NaN`. JS rolls `2026-02-30` over to March 2, so a round-trip comparison catches impossible days (leap years for free). `toEqual` for Dates. A test should fail if the thing it's named after breaks: `"2026-2-30"` was caught by the regex, so it never tested the round-trip. Test setup (a fixture) creates what the tested thing depends on: topics need a subject first, sessions need a subject and a topic. Supertest chains like Postman fields: `request(app).post(path).set(header).send(body)`, and `await` is "Send". Tests never send a user id; the token proves who's asking and `requireAuth` sets `res.locals.userId`, so `userId` in a test file is only for direct-DB cleanup. Vitest runs test files in parallel by default, so files sharing one test user can delete each other's data (a flaky test); `--no-file-parallelism` fixes it. Real cloud calls need longer `--testTimeout` / `--hookTimeout`. `describe` can't be `async`. A 409 body has no `topic`, so don't assert on it. The default reporter lists only slow tests (yellow time) and a dim ✓ still means passed; `npm test -- --reporter=verbose` lists all of them, and `--` passes flags through npm to the script. Running `npx vitest` directly skips the script's flags.
- **Stuck on:** Why `GET /topics` uses the query and not params. `res.json(422)` again. `|| "number" || "array"` (always truthy). `editTopic` / `setTopicArchived` without `async`/`await`. `req.body?.hours` instead of `estimated_hours`. Understanding `local_date` vs `started_at` and time zones. SQL typos only the DB caught: `::test`, `FROM topics test`, `t.topic_id`, `$8` with 7 values, `JOIN topic`, `SET ss.is_shared`. An unfinished ternary that stopped the whole server from compiling. In `topics.test.ts`: `202` for `201`, `res.body.estimated_hours` (it's under `topic`), asserting `topic` on a 409, an `async describe`, a path missing its leading `/`, `estimate__hours` (422 before the id lookup), `isArchived` for `is_archived`. A test that timed out because cloud requests took up to 4.5 s, and a run that skipped a whole file when `beforeAll` passed 10 s. Thinking grey ✓ meant a test hadn't run.
- **Next:** `sessions.test.ts` (fixture: a subject and a topic; cover 201 with server-computed duration, the NFR_3 422s, 404 with `NIL_ID`, the `from`/`to`/`subjectId` filters, `/shared`, and `DELETE` 204 then 404). Then `POST`/`PATCH` tests for subjects, and rename the subjects test to "returns the user's subjects as an array". Then the Subjects page in React (Phase 5 milestone: end to end, deployed). Decide whether an archived subject's name can be reused. Still open from Day 7: set `engines.node` to `>=22` in `server/package.json`.

### Day 15 — Fri–Mon, 2026-11-28 to 2026-12-01

- **Did:** Checked progress against the requirements: about 20% of story hours done (28% counting API-only work), with the deadline ~9 days out, so I made a day-by-day plan and cut scope (D34). Client and server talked for the first time: `apiFetch` adds the token to every request (D27); a test call returned `{ subjects: [...] }`. Built the Subjects page: load once with `useEffect`, add (POST, new subject on top), rename (an edit form inside the row, `editingId` / `editName`), archive / unarchive (`toggleArchived`), with `replaceSubject` swapping the updated subject into the list and `active` / `archived` derived with `.filter()`. Then styled it from GS_2 with the auth-page classes: inline add row, first-letter tile, icon buttons, an empty state, and archived subjects in a `<details>` section (D28). Fixed Tailwind IntelliSense not working (v4 has no config file, and VS Code was opened two folders up). **Dec 1, deadline switch (D29):** wrote an API contract, then Claude agents wrote `progress/`, `reports/`, `plans/`, `friends/` and `feed/` (13 endpoints), tested them (`sessions.test.ts` plus a test file per new module, including two-user friends/feed tests with a second test account), and reviewed them for security and validation. Fixed the 4 bugs the reviewers found (uppercase uuid, year 0000, HTML error page, unstable sort). **170 tests pass.** Wrote `docs/API-WALKTHROUGH.md` to understand every new module.
- **Learned:** `useEffect(fn, [])` runs once; putting the state the effect sets (`[subjects]`) in the dependency list makes an endless loop that hammers the server. My `subjects` state is a **copy** of the server's data: after a PATCH the database changes but the screen doesn't until I call `setSubjects`, so the response row is swapped in with `.map(s => s.id === updated.id ? updated : s)`. Spread makes a **new** array (`[data.subject, ...subjects]`); React skips re-rendering if it's the same array. Derive lists with `.filter()` instead of keeping a second state. An input with `value` but no `onChange` is locked. A button inside a form submits it unless it's `type="button"`. React can't render a plain object (`<p>{object}</p>` crashes). `any` from `apiFetch` turns off type checking for that value. Template strings (`` `/subjects/${id}` ``). `<details>`/`<summary>` open and close with no state; `sr-only` hides a label but keeps it for screen readers; `min-w-0` + `truncate` stop long names from pushing buttons off-screen. From the new APIs: the server's `pg` account skips RLS, so `WHERE user_id = $1` is the only lock. Gaps and islands (date minus row number groups consecutive days). LEFT JOIN keeps rows with no match, and a filter on the right table belongs in `ON`, not `WHERE`. CTEs (`WITH`), `ON CONFLICT ... DO UPDATE` (upsert), `FILTER (WHERE ...)`, `HAVING`, `CASE`, escaping `%` and `_` in `ILIKE`. Express knows an error handler by its 4 parameters.
- **Stuck on:** The `[subjects]` dependency loop (twice; the endless re-fetch even hid a missing `replaceSubject`, because reloading made Archive look like it worked). `"/subject"` instead of `"/subjects"`. `setSubjects([data.subject[0]], ...data.subject)`. An empty `${}` that stopped the page from compiling. An auto-import adding an unused `Plus`. Being overwhelmed by the full rename + archive skeleton at once: splitting it into Archive first, then Rename, worked better.
- **Next:** Review the new modules with `docs/API-WALKTHROUGH.md`, then commit them (one commit per module). Set `NODE_ENV=production` on Render. Client screens in order: Topics page → log a session (timer, manual, share) → history + streak + calendar → friends + feed → weekly report + CSV export. Then the test specification (B.4), sample data and login credentials for the submission checklist, and the demo video. Still open: set `engines.node` to `>=22` in `server/package.json`.

### Day 16 — Tue–Wed, 2026-12-01 to 2026-12-02

- **Did:** Committed the API modules (one commit each) and set `engines.node` to `>=22`. Fixed the Render build: `NODE_ENV=production` makes `npm install` skip devDependencies, so the build command now uses `npm install --include=dev` (TypeScript lives there). **Built every client screen (D36):** a shared `AppLayout` with a 5-tab bar (D37); Today (streak badge, week strip, today's plan, stopwatch and pomodoro in a focus view, manual entry); the topics page per subject; Insights with Analytics · History · Reports tabs and CSV export; Socials (search, requests, friends, feed, reactions); Profile (streak cards, month calendar, log out). Four reviewer agents checked them against WCAG, UX principles, the Ember Evolved brand and the GS storyboards; every finding was fixed. Wrote `docs/CLIENT-WALKTHROUGH.md`. Wrote a seed script (`npm run seed`, D40) so every screen has data: "Sam Reyes" has a 6-day streak (longest 9), 4 active subjects + 1 archived, topics that are over, on target and not started, and a plan for today; "Mika Santos" is Sam's friend, and both have shared sessions with reactions. Client `tsc`, `eslint` and `build` pass; **170 server tests pass** with the seed in place.
- **Learned:** A layout route renders the shared frame once and puts the page in `<Outlet />`. Save a timer's **start time**, not the seconds so far, and work out elapsed time on each tick: it survives reloads and sleep. `useSyncExternalStore` lets React read something outside React (localStorage) and re-render when it changes. A native `<dialog>` with `showModal()` gives a real modal (focus trap, Escape) for free. React 19 hoists `<title>` into the head. `aria-disabled` instead of `disabled` keeps focus on a button you just clicked. A transaction (`BEGIN` … `COMMIT` / `ROLLBACK`) needs every query on the same connection, so take one client from the pool with `pool.connect()` and `release()` it in `finally`. A test's cleanup must delete only what that test created: `subjects.test.ts` deleted **all** the test user's subjects and wiped the seed. Vitest also runs test files it finds in `dist/`, so a stale build can fail a run whose source tests all pass.
- **Stuck on:** Render failing to build because `tsc` wasn't installed. commitlint rejecting body lines over 100 characters. 10 "failed" test files that turned out to be old copies in `dist/`. The seed's first version calling `pool.query("BEGIN")`, which isn't a real transaction.
- **Next:** Log in with the seeded test accounts and click through every screen on a phone size and a laptop size. Commit the client work, the seed and the test fixes. Re-run `npm run seed` after every `npm test` (the friends tests reset the friendship). Decide on the flame in the landing page's sample reactions (D13). Then the test specification (B.4), sample logins in the submission, deploy and the demo video.

### Day 17 — Wed, 2026-12-02

- **Did:** Checked the live database against `db/`: it matches 001 + 002 exactly (`proof_image_path` was there from the start), so nothing was missing; only an old devlog line named a `002_constraints.sql` that never existed. Brought back the two cut stories with agents (coder, tester, two client coders, docs writer, then security, validation and client reviewers, then two fixers): **proof photos** (D41, D42: private bucket via `db/003_proof_photos.sql`, upload ticket → upload → PUT, photos on Today after saving, in History, and in the feed) and the **estimation trend** (D43: `GET /reports/estimation-trend`, a chart + summary behind GS_4's "Weekly summary / Estimation trend" toggle). The seed now spreads topic dates so the trend shows improvement, and adds a third account (Ari Cruz: no data, pending request to Sam). Wrote the submission drafts in `docs/submission/` and `docs/FEATURES-WALKTHROUGH.md`. Landing: the sample post shows the design's notebook illustration and its reactions use Spark, not the flame (D13). Client `tsc`, `eslint`, `build` pass; server `tsc` passes.
- **Learned:** A signed URL is a ticket: whoever holds it gets in until it expires, so the server decides who gets one. The service role key skips every rule, so it lives in one server file and never gets a `VITE_` prefix. Uploading a file doesn't change the database, so the path is saved in a second request after checking it. A DB cascade deletes rows but not Storage files. Don't build a regex from user input; compare the prefix as text. Postgres accepts one uuid in several spellings, so use the id the DB returns. Averaging ratios lets over and under cancel; average the distance instead. A plain JOIN drops rows with no match, which is exactly right when unstudied topics shouldn't count.
- **Stuck on:** Nothing could run until `SUPABASE_SERVICE_ROLE_KEY` was in `server/.env` (`lib/storage.ts` stops the server at import). Once added: **214/214 tests pass** against the live database and storage, and `npm run seed` created Ari. Confused at first about what the seed is and why Sam and Mika are my own test accounts with demo names (explained in `docs/FEATURES-WALKTHROUGH.md` §0). Uploaded a photo as Sam and saw it in Mika's feed.
- **Next:** Add the service key to Render, deploy, and test the live site. Click through every screen as Sam, Mika and Ari (manual cases TC_215–TC_225). Swap the test photo for a notebook shot before recording. Then the demo video and the final zips (A, B).

### Day 18 — Wed, 2026-12-02 (later)

- **Did:** Redesigned every app screen for phones with agents (four screen designers, a mobile QA tester in a real browser at 320/360/390/430/1280 px, a design reviewer comparing with both design files, then fixers): Ember Paper colours (D44), phone-first layouts (D45), subject dots, graded study days, a dark "Session running" bar, a rounded tab dock on laptops. Gray stripes for "over the estimate". Friends' streaks in the feed and friends list (D47). A real Profile page: edit name, all-time stats, change password, log out, delete account (D46, D48); the delete flow was tested end to end on a throwaway account. Security review fixes: the streak-history leak, name rules in the database (migration 004), hidden-character names, chunked photo cleanup. **258 server tests pass**; client `tsc`, `eslint`, `build` pass.
- **Learned:** One `whitespace-nowrap` label can make the whole page wider than the phone, and fixed elements (tab bar, dialog) then size to that wider page, so they look cut off too. Measure it: `scrollWidth - clientWidth` must be 0. Colour needs one meaning per colour; a hash of an id is a bad way to pick from five colours (collisions are likely). Every input that reaches the database needs the rule in the database too, not just in the API. A "harmless" parameter like `today` can leak history if the server trusts any date. A full page load after deleting an account avoids the route guard racing the navigation.
- **Stuck on:** Nothing blocking. Supabase settings (secure password change, min length 8) are dashboard changes I still have to make.
- **Next:** Update the test specification with the profile, streak and validation tests (214 → 258). Add the profile/delete flow and streak privacy to DATA-MANAGEMENT.md. Add the key to Render, deploy, click through the live site. Demo video, final zips.

### Day 19 — Wed, 2026-12-02 (evening)

- **Did:** Finished the Render deploy. Audited what's still missing against `requirements.md` and the submission checklist (A–E, demo links F): all 28 stories built, server `tsc` and client `build` / `lint` pass. With agents (README researcher, screenshot taker running the app locally read-only, env example writer, demo script writer, README writer, fact-checker, then a 12-repo survey and a security reviewer): a root README with real screenshots of the seeded demo account (D49), `client/` and `server/.env.example` (`DATABASE_PASSWORD` left out because no code reads it; pooler port 5432), `docs/submission/DEMO-SCRIPT.md` (six short videos or one ~10 min walkthrough, every story mapped to a shot), the 004 migration added to the dump instructions, the CODE-GUIDE env section updated, and the source zip (D51). The fact-checker caught 12 README errors. Two would have blocked setup: a `cd` that left you in the wrong folder, and the seed doesn't create Sam and Mika, so they must be added in the Supabase dashboard first.
- **Learned:** What top READMEs include and what they leave out. GitHub strips `style` attributes but keeps `align`, `width`, `<details>`, alerts and mermaid. Names vs values (D50). `git ls-files --exclude-standard` lists exactly what git would ship. `git log -S` searches every commit for a string, which is how to check history for leaked keys.
- **Stuck on:** `pg_dump` isn't installed, so the database dump (A) isn't made yet. Live URLs aren't in the README yet.
- **Next:** Record the demo videos with `DEMO-SCRIPT.md` (seed the same day, wake Render first). Install the PostgreSQL client tools and run the dump. Put the real Vercel and Render URLs in the README and SAMPLE-LOGINS. Finalize the C/D/E drafts. Rebuild the zip after the last commit, then push.

### Day 20 — Thu, 2026-12-03

- **Did:** Redesigned the app for laptops with agents: an analyser (audit, 52 baseline screenshots on touch devices, laptop shots), a researcher (patterns from Awwwards, Dribbble, Linear, Sunsama, Duolingo and GitHub), a designer (spec with wireframes and 4 work packages), 4 coders working in parallel on separate files, a validator (pixel diff, overflow and keyboard checks at 1024–1920px), three reviewers (accessibility, UX/anti-slop, brand + GS storyboards), two fixers, then the validator again (D52–D54). Phones, tablets and iPads are unchanged: 49 of 52 shots are identical to the pixel, and 3 differ by under 100 pixels from rendering noise (the same build captured twice gives the same difference). Also noticed the live landing page still shows the "Video slot / Placeholder" box. It stays until I record the clip.
- **Learned:** Media queries can test the input device (`hover`, `pointer`), not just the width. `display: contents` lets a wrapper exist only on laptops. `mx-auto` on a grid item makes it shrink to its content. Variants can be stacked (`desk:min-[80rem]:`) instead of using a bare breakpoint. One dominant element per page works better than a row of equal cards. A pixel diff is the honest way to prove "nothing changed".
- **Stuck on:** A full-page screenshot showed a grey strip under long pages. It turned out to be a capture artifact: a real window scrolled to the bottom has no strip.
- **Next:** Look through every laptop page myself. Record the demo videos (`DEMO-SCRIPT.md`) and put the clip in the landing video slot. Make the DB dump. Fill in the Render URL. Finalize C/D/E. Rebuild the zip, then push.

### Day 21 — Thu, 2026-12-03 (later)

- **Did:** Made loading smooth (D55–D58). An audit with 800ms of added latency found containers growing as data arrived (Profile CLS 0.207 on phones, Socials 0.128 on laptops), the Reports week arrows collapsing the panel, the calendar grid collapsing on month change, and the feed remounting after friend actions. Built shared pieces first: `LogoLoader` / `AppLoader`, `Skeleton` / `SkeletonLine` / `SkeletonRegion`, the loader gate, the GET cache and remembered list sizes. Then three coders on separate files: Today and Subjects, Insights, then Socials and Profile. A reviewer found 14 issues, all fixed: stale replies refilling the cache (and possibly crossing users), in-flight refreshes undoing a reaction or a delete, focus lost after a failed archive, a failed refresh hiding an outage, a rename racing itself, duplicate React keys in the calendar skeleton, and loading statuses screen readers never announced. Every layout shift is now about 0.001 or less.
- **Learned:** CLS measures how far visible things move, so a skeleton only works if it has the loaded element's exact box. Copy the classes, don't guess heights. `1lh` is one line box of the current font. Optimistic UI is mostly about the failure path: snapshot, exact rollback, focus, one request per item. A cache needs a "generation" so an old reply can't land after a clear. A `role="status"` region only announces text that changes after it's mounted, so mount it empty and fill it a moment later. `useEffectEvent` reads the latest state inside an effect without re-running it.
- **Stuck on:** Python on Windows writes files as cp1252 by default, which turned an inserted "…" into a byte Vite couldn't read. Fixed it, and file edits now pass `encoding="utf-8"`.
- **Next:** Click through the app on a slow connection myself (DevTools → Network → Slow 4G). The demo account got a new friend request from "testuser" during testing; decline it before recording. Then the open items from Day 20: demo videos, DB dump, Render URL, C/D/E, zip, push.

### Day 22 — Thu, 2026-12-03 (night)

- **Did:** Branded the app loader (D59–D61): the logo's staircase lights up, the letters of "streakly" rise in one after another, and an ember line draws underneath. Added a 404 page for unknown addresses, with the right way back whether you're signed in or not. Gave the laptop layout depth: a sand frame behind the sidebar, the page as a raised sheet with a soft ember light in its corner, and warm shadows on cards. Phones, tablets and iPads don't change. I removed a white tile behind the sidebar logo after seeing it. Then I reviewed every animation against Emil Kowalski's standards and fixed 8 findings: one shared strong ease-out curve for the app, the loader letters sped up to 300ms, all 13 buttons pressing to 0.97 in 160ms with only their shape and colours animating, sidebar hovers animating colour only, and the subject-card chevron nudge limited to laptops.
- **Learned:** The built-in `ease` and `ease-out` are weak. A strong curve like `cubic-bezier(0.23, 1, 0.32, 1)` makes the same duration feel faster, because the movement happens at the start, while you're watching. In Tailwind v4, defining `--ease-out` in `@theme` also changes what the `ease-out` class does. Theme variables nothing uses (`--ease-in-out`) aren't written to the build. A bare `transition` animates about 15 properties, so list only the ones that change. A press is `scale(0.97)` in 100–160ms. UI animations stay under 300ms. A headline seen once on the landing page can take longer, but a loader seen on every visit can't. Tailwind's `hover:` only checks `(hover: hover)`; motion on hover also needs `(pointer: fine)`, which `desk:` includes. Depth comes from tonal steps (the frame one shade darker than the page) and shadows tinted with the brand colour, not grey. Reading the compiled CSS proves a laptop-only change sits inside the `desk` media query.
- **Stuck on:** The test browser kept getting signed out: a Supabase refresh token works only once, so two browser sessions sharing one login sign each other out. I checked the laptop styles in the built CSS instead of logging in again.
- **Next:** Press a few buttons and reload on Slow 4G to watch the loader. Commit the 404 page, then the loader, depth and motion changes. Then the open items from Day 20: demo videos, DB dump, Render URL, C/D/E, zip, push.

### Day 23 — Sun, 2026-12-06

- **Did:** Final check before submission (D62). Re-ran everything: 260 server tests, client type-check, lint and build all pass. Checked every use case, feature and NFR against the code: all are met, and NFR_5 is partial because the server folders don't match the package diagram one to one. Security review found no critical or high issues; fixed the session date and length checks, the 500s on odd hours and big bodies, and added anti-framing headers. Fixed two small client bugs: Insights totals stayed stale after two quick deletes, and a "Remove photo?" confirm could stay open over a new photo. Put the CODE-GUIDE comments into the code and marked the fixed maintainability notes. Deleted the Vite template leftovers and an unused server dependency. Updated the stale lines in the requirements and test spec. Removed personal lines from this log.
- **Learned:** `setX(x + 1)` inside a callback reads the value from the render that made the callback, so two quick calls both write the same number; `setX((x) => x + 1)` always uses the latest. A database column type is also a validation rule: `numeric(5,2)` rounds before the `> 0` check, so the API has to round the same way or it returns 500. Time zones mean a local date can be one day away from the UTC date of the same moment, never more. `X-Frame-Options` and CSP `frame-ancestors` decide who may put your page in an iframe. Comment the why, not the what, and rewrite an old comment when the code has moved on, because a wrong comment is worse than none. `git diff -U0` filtered to non-comment lines proves a change touched only comments. Prove a file is dead with a repo-wide search before deleting it. Everything tracked in a public repo is public, so the devlog records work, not personal notes.
- **Stuck on:** The tests delete the demo friendships when they finish, so the demo feed is empty after every test run until `npm run seed`.
- **Next:** Run the 14 manual UI tests with the sample accounts. Record the demo videos. Fill the RTM gaps. Finalize C/D/E, rebuild the zip, push.

### Day 24 — Sun, 2026-12-06 (later)

- **Did:** Reviewed the Socials page (UI/UX with screenshots on phone and laptop, motion, accessibility) and compared it with the landing page's sample feed, which had drifted from the real one (D63). Fixed the duplicate error box, focus on destructive confirms, colour-only pressed reactions, the missing short-search hint and Accept/Decline announcements. Made reactions compact pills on every screen size because the stacked phone version was bulky. Matched the landing preview to the real feed and added a clipped third post. Tried live validation on the landing email box and took it back out.
- **Learned:** Put focus on the safe choice (Keep), so a double Enter can't remove a friend. Colour alone can't show state (WCAG 1.4.1); a filled icon can. `inert` hides an element from Tab and screen readers in one attribute, which is what a decorative clipped preview needs. `@starting-style` (Tailwind `starting:`) fades a new element in with plain CSS. A list that can wrap (`flex flex-wrap`) adapts to narrow phones better than fixed columns. The browser's `validationMessage` explains why an input is invalid, but it repeats the whole value, so it doesn't fit a short hint line. Sometimes the right fix is to undo a feature.
- **Stuck on:** Live email validation looked fine until a long nonsense input: the browser's message repeated it and grew longer than the form, so the feature came back out.
- **Next:** Decline the "testuser" request on Sam's account and upload one proof photo before recording. Run the 14 manual UI tests. Record the demo videos. Fill the RTM gaps. Finalize C/D/E, rebuild the zip, push.

### Day 25 — Sun, 2026-12-06 (evening)

- **Did:** Added streak milestones (D64). Researched how TikTok, Snapchat, Duolingo, GitHub and Apple Fitness show streak progress, had a design spec and mock made, and had it reviewed for UI/UX, motion and accessibility before building. Built the tier list, the grid mark, the new badge looks and the "Your streak" milestones sheet, plus the tier name on Profile. Added a 200-day tier between 100 and a year. A browser test with every tier mocked and a code review found a few fixes (the progress bar's clip-path, the laptop scrollbar closing the sheet, number-named tiers reading oddly).
- **Learned:** Keep data and drawing apart: a list of tiers with tiny string grids is easier to change than eight hand-drawn icons. A native `<dialog>` with `showModal()` brings focus trapping, Escape and focus return for free. A keyframe can't blend `clip-path: inset()` into `none`, so it needs an explicit `to`. Tailwind v4's `scale-97` sets the CSS `scale` property, not `transform`. Animate what's rare; something on a screen seen many times a day should play once, when it means something.
- **Stuck on:** Deciding what "reached" means after a break. Statuses follow the current streak, and old milestones stay lit as "Reached before".
- **Next:** Decline the "testuser" request on Sam's account and upload one proof photo before recording. Run the 14 manual UI tests. Record the demo videos. Fill the RTM gaps. Finalize C/D/E, rebuild the zip, push.

<!-- Copy the block below for each new day -->
<!--
### Day N — YYYY-MM-DD
- **Did:**
- **Learned:**
- **Stuck on:**
- **Next:**
-->
