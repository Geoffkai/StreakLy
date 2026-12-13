# StreakLy Data Management and Protocols (Checklist E)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Version / date** | Draft, 2026-12-02 |
| **Schema** | `db/001_tables.sql`, `db/002_profile_trigger.sql`, `db/003_proof_photos.sql`, `db/004_profile_name_rules.sql` |
| **Related** | NFR_1 (security), NFR_3 (data integrity), decisions D4, D7, D9, D17, D19, D21–D23, D31, D33 in `docs/STREAKLY-DEVLOG.md` |

This worksheet describes what data StreakLy keeps, who can reach it, how it is kept correct, how it is deleted and backed up, and how secrets are handled. It ends with the known limits.

---

## 1. Data inventory

All data lives in one Supabase project: a PostgreSQL database, Supabase Auth, and one Storage bucket.

| Store | What it holds | Personal data? | Owner column |
|---|---|---|---|
| `auth.users` (Supabase Auth) | Email, password hash, sign-in times | **Yes**: email. The password is stored only as a hash by Supabase; StreakLy code never sees or stores it | `id` |
| `profiles` | Display name, created date. One row per user, made by a trigger on sign-up (`002_profile_trigger.sql`, replaced by `004_profile_name_rules.sql`) | **Yes**: name. Visible to other logged-in users through search | `id` (= `auth.users.id`) |
| `subjects` | Subject name, archived flag | Study data | `user_id` |
| `topics` | Topic name, estimated hours, archived flag | Study data | through `subject_id` → `subjects.user_id` |
| `study_sessions` | Start and end time, duration, local date, shared flag, photo path | **Yes**: when a person studies (daily habits) | `user_id` |
| `daily_plans`, `daily_plan_items` | Which topics a user planned for a day | Study data | `daily_plans.user_id` |
| `friendships` | Who asked whom, pending or accepted, response time | **Yes**: a person's social connections | `requester_id`, `addressee_id` |
| `reactions` | Fire, clap or heart on a friend's session | Social activity | `user_id` |
| Storage bucket `proofs` (added 2026-12-02, `003_proof_photos.sql`) | Proof photos, at `<userId>/<sessionId>/<uuid>.jpg` (or `.png`, `.webp`) | **Yes**: a photo may show the person, their notes or their room | first folder of the path |

StreakLy does not collect phone numbers, addresses, school IDs, location or payment data. The browser keeps the Supabase login session and a few settings in `localStorage`, none of them personal data: the running timer or Pomodoro (`streakly.timer`, `streakly.pomodoro`, D37), the last streak milestone shown (`streakly.tier`), the focus sound mix, volume, effects switch and chosen Spotify item (`streakly.sound`), two markers that stop a chime or save sound from playing twice (`streakly.chime`, `streakly.saveSound`) and whether the install tip was dismissed (`streakly.installTip`). `sessionStorage` holds only how many rows each list had (`streakly.count.*`, `streakly.countOwner`), so a loading skeleton is about the right height. The running timer and Pomodoro are cleared on log out and on account deletion; the other keys are settings and stay on the device. The Spotify player is loaded from Spotify (`open.spotify.com`) only after a person taps **Play here**; StreakLy sends Spotify no account data and has no Spotify login or key.

## 2. Access control

### 2.1 Who can reach the data

```text
Browser ──(login)──────────────► Supabase Auth          (email + password; issues an access token)
Browser ──(token)──────────────► Express API (Render) ──► PostgreSQL (all tables)
                                       │
                                       └──(service key)─► Storage bucket "proofs"
Browser ──(signed link, 1 h)───► Storage bucket "proofs"  (read or upload one file only)
```

| Rule | How it is done | Where |
|---|---|---|
| Only logged-in users reach the API | Every data route runs `requireAuth`. It reads `Authorization: Bearer <token>` and asks Supabase to check it with `getUser(token)`. A missing, bad or expired token gets 401 (D4, D9). Because Supabase itself checks the token, a token from a user who signed out is also refused | `server/src/middleware/requireAuth.ts`; tested by every "rejects a request without a token" case |
| The user id comes **only** from the token | `requireAuth` puts the checked id in `res.locals.userId`. No route reads the caller's id from the body, query or URL | All controllers |
| Every query is limited to the owner | Each SQL statement filters by the caller's id (`WHERE user_id = $1`, or a join to `subjects.user_id` for topics, D19). Another user's row gives "0 rows", which the API answers with 404, the same as a row that does not exist | All `*.model.ts` files; tested with `NIL_ID` (D26) |
| The browser cannot read tables directly | Row Level Security is **enabled on every table with no policies**. The public anon key in the browser can therefore read nothing through Supabase's own API. Only the server, which connects with the database password, can query the tables | `db/001_tables.sql` |
| Feed visibility | One SQL rule, `VISIBLE_TO_CALLER`, decides what a user can see and react to: the session is **shared**, is **not the caller's own**, and its owner is an **accepted friend** in either direction. Pending requests and strangers see nothing (D31) | `server/src/feed/feed.model.ts`; TC_204–TC_214 |
| Feed posts carry only listed fields | A post has exactly: id, user id and name, topic, subject, duration, date, start time, reaction counts, the caller's reaction, and `proof_url` (a signed link or null). No `ended_at`, raw photo path or shared flag | TC_207, TC_245 |
| Friends' streaks | `GET /friends?today=` and `GET /feed?today=` add each friend's **current** streak. Only **accepted** friends get one; pending requests carry no streak field. The streak counts **all** of the friend's sessions, shared or not, and the Socials page says so under its title: "Friends see your current streak, which counts every session, shared or not." The server accepts `today` only within **one day of its own UTC date** (time zones span UTC−12 to UTC+14), so a caller cannot send past dates one by one to rebuild a friend's day-by-day study history; any other date gives 422 "today must be your current date". Without `today` the streak is null | `server/src/progress/progress.model.ts` (`findCurrentStreaks`), `isCurrentDay` in `lib/validation.ts`; TC_019–TC_020, TC_116–TC_120, TC_152–TC_156, TC_181, TC_191–TC_194, TC_208 |
| Search shows names, not emails | User search returns only id, name and friendship status, at most 10 results, never the caller | `server/src/friends/friends.model.ts`; TC_147, TC_148 |
| Only the addressee answers a request | Accept and decline match only rows where the caller is the addressee and the status is pending; either side may remove a friendship (D33) | TC_178, TC_179, TC_185 |
| Proof photos are private | The `proofs` bucket is **private** (5 MB limit; JPEG, PNG, WebP only) and has **no storage policies**, so the browser cannot list, read or write it on its own. The server decides who may see a photo using the same SQL that decides who may see the session (owner: `GET /sessions`; friends: `GET /feed`). For those rows only, it creates a **signed link that lasts 1 hour**. The raw file path is never sent to the browser | `server/src/lib/storage.ts`, `server/src/sessions/sessions.controller.ts`; TC_231, TC_239, TC_245, TC_246 |
| Photo uploads go only where the server allows | The owner asks for an upload slot; the server gives a one-time signed upload slot at `<callerId>/<sessionId>/<new uuid>.<jpg\|png\|webp>`. When the photo is attached, the server accepts the path only if it is inside that exact folder with a lowercase-uuid file name and an allowed extension, and the file really exists. Another user's session gives 404 | TC_215–TC_230, TC_235, TC_236, TC_247–TC_249 |
| Upload slots are capped | If a session's folder already holds **3 or more files**, a new slot is refused with **429** ("Too many photo uploads for this session"). A session with one attached photo has one file, so this only stops repeated slots that were never used | `startProofUpload` in `sessions.controller.ts` |
| Photo folders are cleaned up | After a photo is **attached or replaced**, every other file in that session's folder is removed (including abandoned uploads). **Removing** the photo or **deleting** the session removes the whole folder. Clean-up is best effort: a Storage error is logged and the request still succeeds | `removeProofFolder` in `lib/storage.ts`; TC_241, TC_242, TC_244 |
| Browser origin | The API accepts browser requests only from `CLIENT_ORIGIN` (CORS) | `server/src/app.ts` |

### 2.2 Passwords and sign-in sessions

| Rule | How it is done |
|---|---|
| Passwords are handled only by Supabase Auth | The app never stores or sees a password hash (D4). Sign-up, reset and change forms require at least 8 characters |
| Changing the password signs out other devices | Profile → Change password calls Supabase `updateUser`, then `signOut({ scope: "others" })`. Other browsers lose their session; an access token they already hold stops working at the latest when it expires |
| A deleted account's token stops working at once | `requireAuth` asks Supabase about every token (`getUser`), so after `DELETE /me` the old token gets 401 (TC_045) |
| Recommended Supabase Auth settings | **Secure password change** on (asks for a recent login before a password change) and **minimum password length 8**. Status: **to be confirmed in the dashboard** (Authentication settings). If Supabase asks for a recent login, the app already says "For safety, log out and log in again, then change your password." |

### 2.3 Accounts with special access

| Who | Access | Used for |
|---|---|---|
| Server database connection (`DATABASE_URL`) | Full read and write on all tables (bypasses RLS) | All API queries. This is why the owner filter in every query matters |
| Service role key (`SUPABASE_SERVICE_ROLE_KEY`) | Full access to Storage and the Auth admin API | Signing photo links and upload slots, removing photo files, deleting an account (`auth.admin.deleteUser` in `DELETE /me`), and creating the demo account Ari in the seed script. The client is created only in `server/src/lib/storage.ts` |
| Project owner (Supabase dashboard) | Everything | Administration, backups, deleting accounts |

## 3. Validation and data integrity (NFR_3)

Every input is checked twice: by the server before the query, and by database constraints as the last line.

### 3.1 Server checks

| Input | Rule | Wrong input gives |
|---|---|---|
| Subject and topic names | Must be text; spaces trimmed; not empty | 422 |
| Profile name (`PATCH /me`) | Text; spaces trimmed; 1 to 50 characters; no control characters and no invisible or direction-changing characters (zero-width spaces, left-to-right and right-to-left marks and overrides, word joiners, byte-order mark). The zero-width joiner stays allowed so emoji work. These characters could make a name look like someone else's in search and the feed | 422 "Name must be 1 to 50 characters" |
| `today` for friends' streaks | A real `YYYY-MM-DD` day within one day of the server's UTC date | 422 |
| Estimated hours | A number (not text), rounded to 2 decimals first, then above 0 and at most 999.99 (so 0.001 and 999.996 are refused) | 422 |
| Session start and end | Real timestamps; end after start; duration at least 1 second and at most 24 hours; end not in the future | 422 |
| Session duration | **Computed by the server** from start and end. A duration sent by the client is ignored (D23) | (ignored) |
| `local_date`, plan dates, report and calendar dates | Exactly `YYYY-MM-DD` and a real calendar day (no 30 February, no year 0000). A session's `local_date` must also be within one day of the start's UTC date | 422 |
| Calendar range | `from` not after `to`; at most 366 days | 422 |
| `is_shared`, `is_archived` | Must be `true` or `false` | 422 |
| Reaction type | `fire`, `clap` or `heart` | 422 |
| Friend search text | 2 to 50 characters after trimming; `%` and `_` are treated as plain text | 422 |
| Friend request | Not to yourself (also in uppercase) | 422 |
| Ids in the URL or body | Not a valid uuid, or not the caller's | 404 |
| Proof photo type and path | Slot request: `image/jpeg`, `image/png` or `image/webp`. Attach: path must match `<callerId>/<sessionId>/<uuid>.(jpg\|png\|webp)` and the file must exist | 422 |
| Proof photo upload count | Fewer than 3 files already in the session's folder | 429 |
| Proof photo file | Storage checks the **declared** content type against the bucket's list (JPEG, PNG, WebP) and the 5 MB limit. It does **not** inspect the bytes, so a file could claim to be an image without being one. The app only shows photos in an `<img>` tag from the Supabase domain (`supabase.co`), never from the app's own domain, so such a file cannot run script in StreakLy | (rejected by Storage) |
| Request body | Must be valid JSON | 422 (D35) |
| Request body size | At most 100 kB (the Express default) | 413 "Request body is too large" |

### 3.2 Database constraints

| Table | Constraint |
|---|---|
| `profiles` | Name 1 to 50 characters after trimming, no control characters (`profiles_name_ok`, `db/004_profile_name_rules.sql`, applied 2026-12-02). The sign-up trigger cleans the name from sign-up data first: control characters removed, spaces trimmed, cut to 50, and the email's first part used if nothing is left. This also covers a sign-up sent straight to Supabase, which never passes through `PATCH /me` |
| `topics` | `estimated_hours > 0`; `numeric(5,2)` (max 999.99) |
| `study_sessions` | `duration_seconds > 0`; `ended_at > started_at` |
| `friendships` | `status` is `pending` or `accepted`; requester ≠ addressee; one row per pair in either direction (unique index on the lower and higher id) |
| `reactions` | `type` is `fire`, `clap` or `heart`; one reaction per user per session |
| `subjects` | Name unique per user |
| `topics` | Name unique per subject |
| `daily_plans` / `daily_plan_items` | One plan per user per day; a topic at most once per plan |
| All child tables | Foreign keys to their parent; `not null` on required columns |

Duplicates are caught by these `unique` constraints and returned as 409, not by a check before the insert, so a double click cannot create two rows (D17). Multi-step writes, such as adding a plan item to a new day's plan, run as one statement so a failure leaves nothing half done (D32).

## 4. Retention and deletion

Data is kept until the user or the project owner deletes it. Nothing expires on a timer except signed photo links (1 hour) and login tokens (Supabase defaults).

| Action | What is removed |
|---|---|
| Archive a subject or topic | Nothing. The row stays, hidden from active lists, so past sessions and reports stay correct (SID_5 v1.1.0) |
| Delete a session (`DELETE /sessions/:id`) | The session; its reactions (cascade); every file in its photo folder (best effort) |
| Remove a proof photo | The path on the session and every file in the session's photo folder (best effort) |
| Attach or replace a proof photo | Every other file in the session's photo folder: the old photo and any abandoned uploads (best effort) |
| Remove a topic from a plan | That plan item |
| Decline, cancel or remove a friendship | The friendship row (D33). Friends' feeds stop showing each other's posts at once |
| Remove a reaction | The reaction row |
| Delete my account (the user: Profile → Delete account, then type DELETE; `DELETE /me`) | 1. The server lists the user's photo files first: the paths saved on their sessions plus everything in their storage folder, so abandoned uploads are found too. 2. It calls Supabase `auth.admin.deleteUser`. 3. The database cascades from `auth.users` → `profiles` → `subjects` → `topics` → `study_sessions` → `reactions` on those sessions and `daily_plan_items`; and from `profiles` → the user's own `study_sessions`, `daily_plans`, `friendships` (as requester or addressee) and `reactions`. 4. The photo files are removed in batches of 1000 (Storage's limit per call). This is best effort: a Storage failure does not stop the delete, and the number of files left behind is logged with the user id. 5. The old token stops working, because `requireAuth` asks Supabase about every token. Tested end to end on a throwaway account (TC_037–TC_046) |
| Delete an account (project owner, in the Supabase dashboard) | The same database cascade. Photo files are **not** removed (see section 7) |
| Delete a subject (project owner, direct SQL only) | Its topics, sessions, plan items and reactions, through cascades. Photo files are **not** removed. The API has no endpoint that deletes a subject or topic; users archive them |


## 5. Backups and recovery

| Item | Protocol |
|---|---|
| Database | Hosted and managed by Supabase. Supabase takes automatic backups depending on the project's plan; the plan and backup schedule are visible under Database → Backups in the dashboard |
| Schema | The full schema is in `db/001`–`004` in the repository and can rebuild an empty database |
| Demo data | Can be rebuilt at any time with `npm run seed` (`TEST-DATASETS.md`) |
| Submission copy | A `pg_dump` of the `public` schema with the seeded data (Checklist A) |
| Proof photos | Stored only in Supabase Storage. They are not part of a database dump |

## 6. Secrets handling

| Secret | Where it lives | Rule |
|---|---|---|
| `DATABASE_URL` (database password) | `server/.env`, Render environment | Server only |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env`, Render environment | Server only, and only in `lib/storage.ts` and the seed. Never sent in a response or written to a log |
| Test account emails and passwords | `server/.env` | Used by `npm test` and `npm run seed`. Given to the grader in the submission form, not in the repository |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | `server/.env`, `client/.env` (`VITE_` prefix), Vercel | Public by design: the anon key only allows login, and RLS with no policies blocks table access |

- `.env` and `.env.*` are listed in `.gitignore`; no `.env` file is in the repository.
- The server stops at start-up with a clear message if a required variable is missing.
- Errors return a short JSON message; the stack trace is not sent to the browser (D35).
- Passwords are handled only by Supabase Auth (D4). The seed script never prints passwords.

## 7. Known limits

| Limit | Effect | Plan |
|---|---|---|
| **Email confirmation is off** during development (D7) | Anyone can register with an email they do not own | Turn it on in Supabase Auth before real users join |
| **A declined request can be sent again** (D33) | Declining deletes the row, so the same person can ask again | Would need a `declined` status to block it |
| **Abandoned uploads stay for a while** | If a user uploads a file but never attaches it (`PUT /sessions/:id/proof`), the file stays until that session's photo is next attached, replaced or removed, or the session is deleted. The 3-file cap (429) limits this to a few files per session | A periodic clean-up of files with no matching session |
| **Signed links are not revoked** | A photo link works for its full hour. Unsharing the session or removing a friend hides the post from the next feed request, but a link the friend already received keeps working until it expires | Shorter link lifetime if this matters |
| **File content is not checked** | Storage trusts the declared content type, not the bytes (see section 3.1). Photos are only shown as images from `supabase.co`, so a disguised file cannot run script in the app | Server-side image check if needed |
| **Cascade deletes outside the app leave photo files** | Deleting an account in the dashboard, or a subject with direct SQL (no API endpoint deletes a subject), cascades through the database but not through Storage, so the files in `proofs/<userId>/…` stay. `DELETE /me` and the seed script remove photos themselves | Remove the folder by hand after such a delete |
| **Account deletion needs no password** | Anyone using an unlocked, logged-in device can delete the account after typing DELETE. The app does not ask for the password again | Ask for the password (or a fresh login) before deleting |
| **A late upload can land after a delete** | An upload slot is a signed URL that Supabase keeps valid for up to 2 hours. If a user asked for one just before deleting the account, a file uploaded with it afterwards ends up in the deleted user's folder with no account pointing to it | A periodic clean-up of folders with no matching user |
| **Account deletion lists at most 1000 session folders** | `DELETE /me` finds abandoned uploads by listing the user's storage folder, first 1000 session folders only. Attached photos are always found through the database | Page through the folder list if users get that many sessions with photos |
| **Photo removal is best effort** | If Storage fails while a session or photo is deleted, the database change still happens and the file is left behind (logged on the server) | Same clean-up as above |
| **Names are visible to all logged-in users** | Search by name shows display names (not emails) to anyone with an account | Acceptable for a friends feature; names can be changed |
| **Two users can have the same name** | Names are not unique. Hidden characters are blocked, but someone can still pick exactly the name of another student to pose as them in search | Friend requests should be accepted only from people you know; a unique username would fix it |
| **Tests use the real database** (D21) | `npm test` creates and deletes rows in the test accounts, and removes the Sam–Mika friendship | Re-run `npm run seed` after tests. A separate test database is the better setup |
| **No rate limiting in the API** | The API does not limit how often a user calls it. Supabase Auth limits login and sign-up attempts on its side | Add a rate limiter if the app goes public |
| **Feed shows the newest 50 posts** | Older friend posts are not reachable | Add paging if feeds get long |
