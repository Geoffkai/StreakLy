# StreakLy Test Datasets (Checklist D)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Version / date** | Draft, 2026-12-02 |
| **Source of truth** | `server/src/scripts/seed.ts` (run with `npm run seed`) |
| **Related docs** | `SAMPLE-LOGINS.md` (accounts), `TEST-SPECIFICATION.md` (test cases), `DATA-MANAGEMENT.md` |

The demo data is created by one script, `npm run seed`. This page lists exactly what it creates, so a tester knows what each screen should show. The numbers come from `seed.ts` as of 2026-12-02.

The new seed **requires `SUPABASE_SERVICE_ROLE_KEY`** in `server/.env` (section 8).

---

## 1. Summary

| | Sam Reyes (test user 1) | Mika Santos (test user 2) | Ari Cruz (test user 3) |
|---|---|---|---|
| Subjects | 5 (1 archived) | 2 | 0 |
| Topics | 14 (1 archived) | 3 | 0 |
| Study sessions | 29 (27 recent + 2 old on the archived subject) | 8 | 0 |
| Days with study | 22 (20 in the last 33 days + 2 older) | 6 | 0 |
| Total time | 25 h 30 min | 7 h 5 min | 0 |
| Shared sessions | 9 | 8 (all) | 0 |
| Current / longest streak | 6 / 9 | 4 / 4 | 0 / 0 |
| Today's plan | 3 topics, 7.5 h | none | none |
| Friends | Mika (accepted) | Sam (accepted) | none |
| Pending requests | 1 incoming, from Ari | none | 1 outgoing, to Sam |
| Reactions given | 6 (on Mika's posts) | 7 (on Sam's posts) | 0 |
| Proof photos | none | none | none |
| Profile page "all time" stats (`GET /me`) | "25h 30m", 29 sessions, 4 subjects, 1 friend | "7h 05m", 8 sessions, 2 subjects, 1 friend | "0m", 0 sessions, 0 subjects, 0 friends |
| Streak shown to friends on Socials | 6 (seen by Mika) | 4 (seen by Sam) | none (no friends) |

The seed creates **no proof photos**. To test SID_22, attach one by hand (TC_263, TC_266).

## 2. How dates work

- Every date is **relative to the day the seed runs**: "1 day ago" means yesterday on that day. This keeps the streak alive whenever the seed is run.
- Times use the clock and time zone of the computer that runs the seed. Recent sessions start at 15:00 or 18:00 local time; the two old sessions start at 07:00. Each session's `local_date` is the day it started on that computer (same rule as the app, D22).
- **Run the seed on the day of testing**, on a computer set to the same time zone as the tester (Philippine time). If it was run yesterday, the plan belongs to yesterday and the 6-day streak has already broken.
- Sam has no session today on purpose, so a tester can log one and watch "studied today" turn on.

## 3. Sam Reyes: main user

### 3.1 Subjects and topics (tables `subjects`, `topics`)

"Created" sets the topic's `created_at`. Actual time is the sum of the topic's sessions. Status uses the app's estimate rule (D38: within ±10% or ±5 min is "On target").

| Subject | Topic | Estimate | Created | Actual | Actual ÷ estimate | Status |
|---|---|---|---|---|---|---|
| CMSC 128 | Course Orientation (archived topic) | 0.5 h | 42 days ago | 1 h 15 m | 2.50x | Over |
| CMSC 128 | Requirements Engineering | 2 h | 38 days ago | 3 h 30 m | 1.75x | Over |
| CMSC 128 | UML Diagrams | 3 h | 30 days ago | 4 h 35 m | 1.53x | Over |
| CMSC 128 | Software Testing | 2.5 h | 20 days ago | 2 h 40 m | 1.07x | On target |
| CMSC 128 | Agile and Scrum | 1.5 h | 9 days ago | 1 h 30 m | 1.00x | On target |
| Math 55 | Limits and Continuity | 2 h | 40 days ago | 3 h 30 m | 1.75x | Over |
| Math 55 | Partial Derivatives | 3 h | 24 days ago | 2 h 55 m | 0.97x | On target |
| Math 55 | Multiple Integrals | 4 h | 5 days ago | 0 | n/a | Not started |
| Physics 71 | Kinematics | 2 h | 36 days ago | 30 m | 0.25x | In progress |
| Physics 71 | Newton's Laws | 2.5 h | 26 days ago | 25 m | 0.17x | In progress |
| Physics 71 | Work and Energy | 3 h | 14 days ago | 1 h | 0.33x | In progress |
| STAT 105 | Probability Rules | 2 h | 34 days ago | 55 m | 0.46x | In progress |
| STAT 105 | Random Variables | 3 h | 16 days ago | 1 h 15 m | 0.42x | In progress |
| PE 2 (archived subject) | Swimming Drills | 1 h | 45 days ago | 1 h 30 m | 1.50x | Over (hidden: subject archived) |

The estimation trend (SID_27) is built into these numbers: in CMSC 128 the older topics ran 2.5x and 1.75x over and the newest land near 1x; in Math 55, Limits ran 1.75x over and Partial Derivatives about 1x.

### 3.2 Study sessions (table `study_sessions`)

- **27 recent sessions** on these days ago: 1, 2, 3, 4, 5, 6, 10, 12, 17, 18, 19, 20, 21, 22, 23, 24, 25, 28, 31, 33. Days divisible by 3 (3, 6, 12, 18, 21, 24, 33) have two sessions; the rest have one.
- Session lengths cycle through 50, 25, 90, 45, 30, 75, 60 minutes (24 h in all).
- **2 old sessions** of 45 minutes on Swimming Drills (archived subject PE 2), 40 and 42 days ago. They are not shared. They make the archived subject still appear in the weekly reports of those weeks.
- **Streak:** days 1–6 form the current run (6 days, ending yesterday). Days 17–25 form the longest run (9 days).
- **Shared:** every third session, 9 in all: Partial Derivatives (1 and 3 days ago), Work and Energy (6), Software Testing (12), UML Diagrams (18), Newton's Laws (20), Kinematics (22), Limits and Continuity (24), Requirements Engineering (31).

### 3.3 Today's plan (tables `daily_plans`, `daily_plan_items`)

One plan dated the seed day with Partial Derivatives (3 h), Software Testing (2.5 h) and Probability Rules (2 h). Total 7.5 h.

## 4. Mika Santos: friend

| Subject | Topic | Estimate | Created | Actual | Status |
|---|---|---|---|---|---|
| CMSC 142 | Graph Algorithms | 3 h | 20 days ago | 2 h 35 m | In progress |
| CMSC 142 | Dynamic Programming | 4 h | 12 days ago | 1 h 45 m | In progress |
| Math 55 | Partial Derivatives | 3 h | 15 days ago | 2 h 45 m | On target |

- 8 sessions on days ago 1, 2, 3, 4, 9, 10 (days 3 and 9 have two). Topics rotate Graph Algorithms → Dynamic Programming → Partial Derivatives.
- Every session is shared, so Sam's feed has 8 posts from Mika.
- Streak: current 4 (days 1–4), longest 4.
- Mika's Math 55 is a separate subject from Sam's Math 55; the names match only to make the feed look realistic.

## 5. Ari Cruz: new user

- `TEST_USER3_EMAIL` must belong to a different account from Sam and Mika; the seed refuses to run otherwise.
- If `TEST_USER3_EMAIL` and `TEST_USER3_PASSWORD` are set, the seed creates the account through the Supabase admin API (email already confirmed) when it does not exist yet, and names it "Ari Cruz".
- Every run deletes all of Ari's subjects (and so topics and sessions), plans, reactions and friendships, then adds **one pending friend request from Ari to Sam**.
- If the variables are missing, the seed prints a note and skips Ari.
- **`npm run streak -- N` changes Ari.** It is a separate demo script (`server/src/scripts/streak.ts`), not part of the seed. For a whole number N from 0 to 800 (default 366) it replaces Ari's subject "Streak demo" with one topic, "Daily review" (999 h estimate), and one 25-minute session on each of the N days up to and including yesterday. Today is left open, so the streak is N and becomes N + 1 once Ari logs a session today. `N = 0` only deletes the subject. It touches nothing else and needs `TEST_USER3_EMAIL` and an existing Ari profile (it does not read the password). While it is in place, Ari has data, so the empty-state checks below do not hold. The next `npm run seed` deletes all of Ari's subjects, including "Streak demo".

## 6. Friendships and reactions (tables `friendships`, `reactions`)

| Pair | Status | Notes |
|---|---|---|
| Mika → Sam | accepted | Mika sent it; `responded_at` is 20 days before the seed run |
| Ari → Sam | pending | Shows in Sam's "Incoming" and Ari's "Outgoing" |

Reactions: each user reacts to the other's shared posts in order, skipping every fourth post, cycling fire → clap → heart.

| From → to | Reactions |
|---|---|
| Mika → Sam's 9 shared posts | 7 (posts 4 and 8 have none) |
| Sam → Mika's 8 shared posts | 6 (posts 4 and 8 have none) |

## 7. Which screen shows which data

| Screen | What to look for | Account |
|---|---|---|
| Today | Streak badge 6; week strip with the last 6 days studied; plan of 3 topics, 7.5 h; no session today yet | Sam |
| Subjects | 4 active subjects; PE 2 under Archived | Sam |
| Topics (CMSC 128) | 4 active topics with Over / On target labels; Course Orientation under Archived | Sam |
| Topics (Math 55) | Over, On target and Not started side by side | Sam |
| Insights → Analytics | This week's totals and subject balance; estimate vs actual list (archived subject hidden) | Sam |
| Insights → History | 29 sessions newest first; filter by subject or dates; CSV export | Sam |
| Insights → Reports | Weekly reports for any of the last 6 weeks; PE 2 appears only in the weeks 40–42 days ago; estimation trend for CMSC 128 and Math 55 | Sam |
| Socials | Friend Mika; incoming request from Ari; Mika's 8 shared posts with Sam's reactions | Sam |
| Socials (other side) | Sam's 9 shared posts with Mika's reactions; Sam's unshared sessions never appear | Mika |
| Profile | Current 6, longest 9; all-time stats "25h 30m", 29 sessions, 4 subjects, 1 friend; calendar marks the studied days | Sam |
| Socials (friends' streak) | Mika's row and her newest post show a "4-day streak" chip | Sam |
| Every screen, empty | Empty states; zero stats on Profile; outgoing request to Sam on Socials | Ari |

**Do not test "Delete account" on these accounts.** Deleting Sam or Mika removes the account and all its data; the seed cannot bring them back (it only recreates Ari). Test account deletion and password changes only on an account signed up for that purpose (TC_271, TC_272). The subject counts above leave out archived subjects, and the friend count leaves out pending requests, as `GET /me` does.

## 8. Re-running the seed

```bash
cd server
npm run seed
```

**Needs** in `server/.env`:

| Variable | Required? | Why |
|---|---|---|
| `DATABASE_URL` | Yes | Writes the data |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Yes, always | The seed loads the storage code, which stops if the key is missing. It uses the key to create Ari and to remove old proof photos |
| `TEST_USER_EMAIL`, `TEST_USER2_EMAIL` | Yes | Finds Sam and Mika. Both accounts must already exist (the script stops with a message if one has no profile) |
| `TEST_USER3_EMAIL`, `TEST_USER3_PASSWORD` | Optional | Creates or resets Ari. **Must be a different account from the other two**: every run wipes all of Ari's data, so the seed stops with an error if TEST_USER3 is Sam or Mika |

**What it deletes first**, so the run can repeat:

| Account | Deleted |
|---|---|
| Sam | Subjects with the seed's names (CMSC 128, Math 55, Physics 71, STAT 105, PE 2), and through cascades their topics, sessions, plan items and reactions; the plan for the seed day; the Sam–Mika friendship |
| Mika | Subjects with the seed's names (CMSC 142, Math 55), with the same cascades |
| Ari | All subjects (including a "Streak demo" subject made by `npm run streak`), plans, reactions and friendships |
| Storage | Proof photos of the sessions removed above (done after the database commit) |

**What it keeps:** anything else in the accounts, such as a subject with another name, or plans on other days.

**Careful:** a session logged by hand on a seeded topic is deleted on the next run, because its topic is deleted and recreated.

**All or nothing:** the database part runs in one transaction (`BEGIN` … `COMMIT`, D40). If any step fails, the accounts stay as they were.

**After `npm test`**, run the seed again: the friends and feed tests remove the Sam–Mika friendship when they finish.

## 9. Producing the database export (Checklist A)

Proposal, to be confirmed by the lead:

1. Run `npm run seed` on the day of export.
2. Export the `public` schema with data, for example `pg_dump "$DATABASE_URL" --schema=public --no-owner --no-privileges -f streakly-db.sql`, and zip it with `db/001_tables.sql`, `db/002_profile_trigger.sql`, `db/003_proof_photos.sql` and `db/004_profile_name_rules.sql`.

Limit: `public.profiles` points to Supabase's `auth.users`, which a `public`-only dump does not include. The simplest way to rebuild the demo on a fresh Supabase project is to run the four SQL files, create the sample accounts, and run `npm run seed`.
