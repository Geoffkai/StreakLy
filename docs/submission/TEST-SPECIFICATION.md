# StreakLy Test Specification (RTM B.4)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Author** | Geoffrey Adam A. Tomagan |
| **Version / date** | Draft, 2026-12-04. Appendix A (client unit tests) added 2026-12-14 |
| **Scope** | All 28 user stories (SID_1 to SID_28), 17 use cases, 20 features |
| **Related docs** | `SAMPLE-LOGINS.md` (accounts), `TEST-DATASETS.md` (seed data), `docs/requirements.md` (stories, UC, FT, NFR) |

---

## 1. How to run the automated suite

The 258 numbered automated cases (TC_001 to TC_258) are API tests. They call the Express app directly (Vitest + Supertest, no running server needed) and use the real Supabase database (D20, D21). The client has a second, small suite of unit tests that needs no database. It is listed in [Appendix A](#appendix-a-tests-added-after-the-274-cases) and is outside the 274 cases.

**Before the first run,** `server/.env` must contain:

| Variable | Used for |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Logging in the test users and checking their tokens |
| `DATABASE_URL` | The server's own database connection |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | Test user 1 (Sam Reyes). Every test file logs in as this user |
| `TEST_USER2_EMAIL`, `TEST_USER2_PASSWORD` | Test user 2 (Mika Santos). Needed by the two-user blocks in the friends, feed, progress, proof and trend tests |
| `SUPABASE_SERVICE_ROLE_KEY` | Proof photo storage. **Every test file needs it**: the app loads `server/src/lib/storage.ts`, which stops with an error if the key is missing. The proof tests also use it to look inside the bucket |

`server/.env` is not in the repository. The values are given in the submission form.

**Run:**

```bash
cd server
npm install
npm test          # runs every *.test.ts file, one file at a time
npm run seed      # puts the demo data back (see below)
```

- `npm test` runs `vitest run --no-file-parallelism --testTimeout=20000 --hookTimeout=30000 --exclude "dist/**"`. Files run one at a time because they share one test user (D26). Every request makes real Supabase calls, so a full run takes a few minutes.
- **Always run `npm run seed` after `npm test`.** The friends and feed tests delete the friendship between Sam and Mika when they finish, so the demo feed is empty until the seed runs again.
- Each test file creates its own rows and deletes only those rows in `afterAll` (D26, D40). Test data uses fixed past months so it never mixes with the seed data, which is always within the last ~6 weeks:

| Test file | Reserved dates |
|---|---|
| `progress/progress.test.ts` | March 2020 |
| `reports/reports.test.ts` | June 2020 |
| `plans/plans.test.ts` | September 2020 |
| `sessions/sessions.test.ts` | January 2021 |
| `feed/feed.test.ts` | April 2021 |
| `sessions/proof.test.ts` | July 2021 |
| `reports/trend.test.ts` | October 2021 |
| `profile/profile.test.ts` | May 2022 (throwaway account only) |

- **Client unit tests.** `cd client && npm test` runs `vitest run`. These tests need no `.env`, no database and no network, so they can be run on any machine after `npm install` (see Appendix A).
- `profile.test.ts` renames Sam during the run and writes the old name back at the end. Its DELETE /me tests run only on a throwaway account the test creates and removes; they never delete a demo account.
- The two-user blocks in `friends.test.ts`, `feed.test.ts`, `progress.test.ts`, `proof.test.ts` and `trend.test.ts` use `describe.skipIf(!process.env.TEST_USER2_EMAIL)`. Without user 2 in `.env` they are skipped, not failed.
- `NIL_ID` (`00000000-0000-0000-0000-000000000000`) is a valid id that matches nothing. A request with it goes through the same "0 rows, so 404" path as a request for another user's data (D26), so it tests ownership without touching a real account.

## 2. Test types

| Type | Meaning | Count |
|---|---|---|
| **Unit** | One function tested alone, no database or network (`lib/validation.test.ts`) | 19 |
| **API integration** | An HTTP request to the app, or a model function called directly, checked against the real database (and Storage, for proof photos): status code, response body, and stored data | 178 |
| **Security** | An automated test whose purpose is access control or privacy: no token gives 401, other users' data gives 404, the feed and friends' streaks show only what accepted friends may see, no extra fields leak, names cannot hide characters (NFR_1) | 61 |
| **Manual UI** | Steps a person follows in the browser with the sample accounts | 16 |
| **Total** | | **274** |

## 3. Status summary

| Status | Test cases | Notes |
|---|---|---|
| **Pass** | 258 automated (TC_001 to TC_258) | Full `npm test` run on 2026-12-04: 13 files, 258 tests passed, with `SUPABASE_SERVICE_ROLE_KEY` set and the seed data in place |
| **Pass, not in the 274** | 2 server tests and 56 client tests (Appendix A) | Added after this table's 2026-12-04 run. The 56 client tests were run on 2026-12-14 (6 files, all passed). The 2 server tests are part of the 260 server tests that the devlog records as passing on 2026-12-06 (Day 23); they were **not** re-run when this appendix was written |
| **Pass** | 2 manual (TC_272, TC_274) | Run in the browser on 2026-12-02 by the QA agent with Playwright: account deletion on a throwaway account, and the phone layout check |
| **Not run yet** | 14 manual (TC_259 to TC_271, TC_273) | To be run on a phone-sized and a laptop-sized browser |

**Links column.** Each row lists the story (SID), use case (UC) and feature (FT) it checks, and an NFR where one applies. Some stories have blank UC or FT cells in the RTM (SID_9, SID_12, SID_14, SID_24, SID_27, SID_28). For those, this document uses the likely links listed under "Known Gaps in the RTM" in `docs/requirements.md`.

**Test column.** The text is the `describe` block and the test name, copied word for word from the test file, so a row can be found with a text search.

---

## 4. Automated test cases

### 4.1 Server health

File: `server/src/app.test.ts`

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_001 | NFR_4 | API integration | Server answers its health check | GET /health › checks the server connection | 200, body `{ ok: true }` | Pass |

### 4.2 Input validation helpers

File: `server/src/lib/validation.test.ts`. These functions check input for the subjects, topics, sessions, plans, progress and reports routes (NFR_3).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_002 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 | Unit | Name is trimmed | parseName › trims spaces around a name | `" Math "` gives `"Math"` | Pass |
| TC_003 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 / NFR_3 | Unit | Blank name refused | parseName › rejects a name of only spaces | `null` | Pass |
| TC_004 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 / NFR_3 | Unit | Missing name refused | parseName › rejects a missing name | `null` | Pass |
| TC_005 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 / NFR_3 | Unit | Non-text name refused | parseName › rejects a name that isn't a string | `null` | Pass |
| TC_006 | SID_6 / UC_6 / FT_6 | Unit | Positive hours accepted | parseHours › accepts a positive number | `2.5` gives `2.5` | Pass |
| TC_007 | SID_6 / UC_6 / FT_6 / NFR_3 | Unit | Zero hours refused | parseHours › rejects zero | `null` | Pass |
| TC_008 | SID_6 / UC_6 / FT_6 / NFR_3 | Unit | Negative hours refused | parseHours › rejects a negative number | `null` | Pass |
| TC_009 | SID_6 / UC_6 / FT_6 / NFR_3 | Unit | Hours sent as text refused | parseHours › rejects a number sent as a string | `"3"` gives `null` | Pass |
| TC_010 | SID_6 / UC_6 / FT_6 / NFR_3 | Unit | Hours above the column limit refused | parseHours › rejects more hours than the column can hold | `1000` gives `null` | Pass |
| TC_011 | SID_6 / UC_6 / FT_6 | Unit | Largest allowed hours accepted | parseHours › accepts the most hours the column can hold | `999.99` gives `999.99` | Pass |
| TC_012 | SID_9, SID_10 / UC_8, UC_9 / FT_8, FT_9 | Unit | Real calendar date accepted | parseLocalDate › accepts a real day | `"2026-11-26"` returned as is | Pass |
| TC_013 | SID_9, SID_10 / UC_8, UC_9 / FT_8, FT_9 / NFR_3 | Unit | Wrong date format refused | parseLocalDate › rejects the wrong format | `"hello"` gives `null` | Pass |
| TC_014 | SID_9, SID_10 / UC_8, UC_9 / FT_8, FT_9 / NFR_3 | Unit | Month 13 refused | parseLocalDate › rejects a month that doesn't exist | `"2026-13-18"` gives `null` | Pass |
| TC_015 | SID_9, SID_10 / UC_8, UC_9 / FT_8, FT_9 / NFR_3 | Unit | 30 February refused | parseLocalDate › rejects a day that doesn't exist in that month | `"2026-02-30"` gives `null` | Pass |
| TC_016 | SID_9, SID_10 / UC_8, UC_9 / FT_8, FT_9 / NFR_3 | Unit | Year 0000 refused (Postgres has no year 0) | parseLocalDate › rejects year 0000, which Postgres can't store | `null` | Pass |
| TC_017 | SID_8, SID_9 / UC_8 / FT_8 | Unit | ISO timestamp accepted | parseTimeStamp › accepts an ISO timestamp | A `Date` equal to the input | Pass |
| TC_018 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | Unit | Impossible timestamp refused | parseTimeStamp › rejects text that isn't a date | `"2026-11-32T…"` gives `null` | Pass |
| TC_019 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Unit | Server clock set to 2026-12-03 12:00 UTC; check 12-02, 12-03 and 12-04 | isCurrentDay › accepts the server's utc date and one day either side | `true` for all three | Pass |
| TC_020 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Unit | Same clock; check 12-01, 12-05 and 2021-04-11 | isCurrentDay › rejects a day two or more days away | `false` for all three | Pass |

### 4.3 Module `profile`: profile and account (`/me`)

File: `server/src/profile/profile.test.ts`. The RTM has no story for the profile page, renaming or deleting an account. These rows link to the closest account stories, SID_1 to SID_3 (UC_1 to UC_3, FT_1 to FT_3): profile data to SID_1/SID_2, renaming to SID_1, account deletion to SID_1/SID_3. This is the author's mapping, not the RTM's.

Setup: the file reads Sam's name first and writes it back directly in the database at the end. **DELETE /me is only ever sent for a throwaway account** that the test creates through the Supabase admin API (`delete-test-<time>@streakly.test`), never for Sam, Mika or Ari. If a delete test fails, `afterAll` removes the throwaway account and its photos. Sessions use May 2022.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_021 | SID_1, SID_2 / UC_1, UC_2 / FT_1, FT_2 / NFR_1 | Security | Read the profile without logging in | GET /me › rejects a request without a token | 401 | Pass |
| TC_022 | SID_1, SID_2 / UC_1, UC_2 / FT_1, FT_2 / NFR_1 | Security | Fields of the profile | GET /me › returns exactly the profile fields, with whole-number totals | Exactly `created_at`, `friend_count`, `name`, `session_count`, `subject_count`, `total_seconds`; totals are whole numbers, 0 or more | Pass |
| TC_023 | SID_1, SID_2 / UC_1, UC_2 / FT_1, FT_2 | API integration | Totals against direct SQL counts | GET /me › totals match the database: archived subjects and pending requests don't count | Totals equal the database counts; archived subjects and pending requests are not counted | Pass |
| TC_024 | SID_1 / UC_1 / FT_1 / NFR_1 | Security | Rename without logging in | PATCH /me › rejects a request without a token | 401 | Pass |
| TC_025 | SID_1 / UC_1 / FT_1 / NFR_3 | API integration | Name `""` | PATCH /me › rejects an empty name | 422 with a message | Pass |
| TC_026 | SID_1 / UC_1 / FT_1 / NFR_3 | API integration | Name of only spaces | PATCH /me › rejects a name of only spaces | 422 | Pass |
| TC_027 | SID_1 / UC_1 / FT_1 / NFR_3 | API integration | 51 characters | PATCH /me › rejects a name longer than 50 characters | 422 | Pass |
| TC_028 | SID_1 / UC_1 / FT_1 / NFR_3 | API integration | Name is the number 123 | PATCH /me › rejects a name that isn't a string | 422 | Pass |
| TC_029 | SID_1 / UC_1 / FT_1 / NFR_3 | API integration | Empty body | PATCH /me › rejects a missing name | 422 | Pass |
| TC_030 | SID_1 / UC_1 / FT_1 / NFR_1, NFR_3 | Security | Name `a\u0000b` (one case of a `test.each`) | PATCH /me › rejects a name with a null character | 422 `{ message: "Name must be 1 to 50 characters" }` | Pass |
| TC_031 | SID_1 / UC_1 / FT_1 / NFR_1, NFR_3 | Security | Name `\u200B` (one case of a `test.each`) | PATCH /me › rejects a name with a zero-width space | 422 `{ message: "Name must be 1 to 50 characters" }` | Pass |
| TC_032 | SID_1 / UC_1 / FT_1 / NFR_1, NFR_3 | Security | Name `x\u202Eevil` (one case of a `test.each`) | PATCH /me › rejects a name with a right-to-left override | 422 `{ message: "Name must be 1 to 50 characters" }` | Pass |
| TC_033 | SID_1 / UC_1 / FT_1 | API integration | Refused rename, then read the profile | PATCH /me › a rejected rename leaves the name as it was | Name unchanged | Pass |
| TC_034 | SID_1 / UC_1 / FT_1 | API integration | Name `"  Profile Test Name  "` | PATCH /me › trims the name and returns it | 200 `{ profile: { name: "Profile Test Name" } }`; GET /me shows the new name | Pass |
| TC_035 | SID_1 / UC_1 / FT_1 | API integration | 50 characters with spaces around them | PATCH /me › accepts exactly 50 characters, counted after trimming | 200; the 50 characters without the spaces | Pass |
| TC_036 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 / NFR_1 | Security | Delete the account without logging in | DELETE /me › rejects a request without a token | 401 | Pass |
| TC_037 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 | API integration | New throwaway account | DELETE /me with a throwaway account › a brand-new account starts at zero | Name "Delete Test"; all four totals 0 | Pass |
| TC_038 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 | API integration | Two 1-hour sessions, one active and one archived subject | DELETE /me with a throwaway account › counts all sessions and seconds, but only non-archived subjects | `total_seconds` 7200, `session_count` 2, `subject_count` 1 | Pass |
| TC_039 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3, SID_19 / UC_14 / FT_15 | API integration | Throwaway sends Sam a request; Sam accepts | DELETE /me with a throwaway account › friend_count ignores a pending request and counts it once accepted | `friend_count` 0 while pending, 1 after accepting | Pass |
| TC_040 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3, SID_22 / FT_17 | API integration | Attach one photo; upload a second and never attach it | DELETE /me with a throwaway account › an attached photo and an abandoned upload are both in storage | Both files are in the user's folder | Pass |
| TC_041 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 | API integration | Throwaway deletes itself | DELETE /me with a throwaway account › deletes the account with 204 and no body | 204, empty body | Pass |
| TC_042 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 | API integration | Look up the auth user | DELETE /me with a throwaway account › the auth user is gone | No user found | Pass |
| TC_043 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 | API integration | Count the user's rows | DELETE /me with a throwaway account › no profile, subject, topic, session or friendship rows are left | 0 profiles, subjects, topics, sessions and friendships | Pass |
| TC_044 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3, SID_22 / FT_17 | API integration | List the user's photo folder | DELETE /me with a throwaway account › the attached photo and the abandoned upload are both removed | Folder empty | Pass |
| TC_045 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 / NFR_1 | Security | Use the deleted user's token | DELETE /me with a throwaway account › the old token stops working | 401 | Pass |
| TC_046 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 / NFR_1 | Security | Sam's account after the delete | DELETE /me with a throwaway account › TEST_USER is untouched and no longer lists the deleted friend | Sam's GET /me is 200; the deleted user is not in Sam's friends | Pass |

### 4.4 Module `subjects`: subjects

File: `server/src/subjects/subjects.test.ts`

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_047 | SID_5 / UC_5 / FT_5 / NFR_1 | Security | List subjects without logging in | GET /subjects › rejects a request without a token | 401 | Pass |
| TC_048 | SID_5 / UC_5 / FT_5 | API integration | List the caller's subjects | GET /subjects › returns the user's as an array | 200, `subjects` is an array | Pass |

### 4.5 Module `subjects`: topics

File: `server/src/topics/topics.test.ts`. Setup: the test creates "Topics Test Subject" and deletes it (and its topics) at the end.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_049 | SID_6 / UC_6 / FT_6 | API integration | Create a topic `" Limits "`, 2.5 h | POST /topics › creates a topic with a trimmed name and numeric hours | 201, name `"Limits"`, `estimated_hours` is the number 2.5 | Pass |
| TC_050 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Same topic name twice in one subject | POST /topics › rejects a duplicate name in the same subject | 409 | Pass |
| TC_051 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Topic with 0 hours | POST /topics › rejects hours of zero | 422 | Pass |
| TC_052 | SID_6 / UC_6 / FT_6 / NFR_1 | Security | Topic under a subject that is not the caller's (`NIL_ID`) | POST /topics › returns 404 when the subject doesn't exist or isn't yours | 404 | Pass |
| TC_053 | SID_6 / UC_6 / FT_6 / NFR_1 | Security | List topics without logging in | GET /topics › rejects a request without a token | 401 | Pass |
| TC_054 | SID_6 / UC_6 / FT_6 | API integration | List topics without `subjectId` | GET /topics › requires subjectId | 422 | Pass |
| TC_055 | SID_6 / UC_6 / FT_6 | API integration | List a subject's topics | GET /topics › lists the subject's topics | 200, exactly 1 topic | Pass |
| TC_056 | SID_6 / UC_6 / FT_6 | API integration | Rename a topic and change its hours | PATCH /topics/:id › edits the name and hours | 200, new name and 3 hours returned | Pass |
| TC_057 | SID_6 / UC_6 / FT_6 | API integration | Edit a topic id that matches nothing | PATCH /topics/:id › returns 404 for an id that matches nothing | 404 | Pass |
| TC_058 | SID_6 / UC_6 / FT_6 | API integration | Archive a topic | PATCH /topics/:id/archived › archives a topic | 200, `is_archived` true | Pass |
| TC_059 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Archive with `"yes"` instead of a boolean | PATCH /topics/:id/archived › rejects a value that isn't a boolean | 422 | Pass |

### 4.6 Module `planner`: daily plan

File: `server/src/plans/plans.test.ts`. Setup: "Plans Test Subject" with Topic A (1.5 h) and Topic B (0.25 h). Main plan day: 2020-09-01.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_060 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Read a plan without logging in | GET /plans/:date › rejects a request without a token | 401 | Pass |
| TC_061 | SID_7 / UC_7 / FT_7 | API integration | Read a day with no plan | GET /plans/:date › returns an empty plan for a day with no plan yet | 200, `{ date, items: [], total_estimated_hours: 0 }` | Pass |
| TC_062 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Read 2020-09-31 | GET /plans/:date › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_063 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Read `tomorrow` | GET /plans/:date › rejects a date that isn't YYYY-MM-DD | 422 | Pass |
| TC_064 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Add a plan item without logging in | POST /plans/:date/items › rejects a request without a token | 401 | Pass |
| TC_065 | SID_7 / UC_7 / FT_7 | API integration | Add Topic A to the plan | POST /plans/:date/items › adds a topic with its names and hours | 201, item with topic name, subject name and 1.5 h | Pass |
| TC_066 | SID_7 / UC_7 / FT_7 | API integration | Add Topic B, then read the plan | POST /plans/:date/items › adds a second topic and the day's total sums both | 201; plan lists A then B, total 1.75 h | Pass |
| TC_067 | SID_7 / UC_7 / FT_7 | API integration | Add Topic A again | POST /plans/:date/items › rejects a topic that's already in the plan | 409 | Pass |
| TC_068 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Add a topic that is not the caller's (`NIL_ID`) | POST /plans/:date/items › returns 404 for a topic that doesn't exist or isn't yours, leaving the plan as it was | 404; plan still has 2 items, 1.75 h | Pass |
| TC_069 | SID_7 / UC_7 / FT_7 | API integration | Rejected topic on an unused day | POST /plans/:date/items › a rejected topic on a fresh day creates no plan | 404; no `daily_plans` row exists for that day | Pass |
| TC_070 | SID_7 / UC_7 / FT_7 | API integration | `topic_id` is `not-a-uuid` | POST /plans/:date/items › returns 404 when topic_id isn't a uuid | 404 | Pass |
| TC_071 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Empty body | POST /plans/:date/items › rejects a missing topic_id | 422 | Pass |
| TC_072 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | `topic_id` is a number | POST /plans/:date/items › rejects a topic_id that isn't a string | 422 | Pass |
| TC_073 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Add to 2020-09-31 | POST /plans/:date/items › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_074 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Add to `tomorrow` | POST /plans/:date/items › rejects a date that isn't YYYY-MM-DD | 422 | Pass |
| TC_075 | SID_7 / UC_7 / FT_7 | API integration | Plan on 2020-09-10, read 2020-09-11 | POST /plans/:date/items › keeps plans per day | 201; the next day is still empty | Pass |
| TC_076 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Remove a plan item without logging in | DELETE /plans/:date/items/:topicId › rejects a request without a token | 401 | Pass |
| TC_077 | SID_7 / UC_7 / FT_7 | API integration | Remove Topic A twice | DELETE /plans/:date/items/:topicId › removes a topic, then 404s when it's removed again | 204; plan has only B, total 0.25 h; second delete 404 | Pass |
| TC_078 | SID_7 / UC_7 / FT_7 | API integration | Remove `not-a-uuid` | DELETE /plans/:date/items/:topicId › returns 404 for a topicId that isn't a uuid | 404 | Pass |
| TC_079 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Remove from 2020-09-31 | DELETE /plans/:date/items/:topicId › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_080 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Remove from `tomorrow` | DELETE /plans/:date/items/:topicId › rejects a date that isn't YYYY-MM-DD | 422 | Pass |

### 4.7 Module `sessions`: study sessions

File: `server/src/sessions/sessions.test.ts`. Setup: "Sessions Test Subject" with topic "Recursion" (2 h). Sessions on 2021-01-05 (60 min) and 2021-01-20 (30 min).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_081 | SID_8, SID_9 / UC_8 / FT_8 / NFR_1 | Security | Save a session without logging in | POST /sessions › rejects a request without a token | 401 | Pass |
| TC_082 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | Save 09:00–10:00 while sending a fake duration of 99999 s | POST /sessions › creates a session with a server-computed duration, ignoring the client's | 201, `duration_seconds` 3600, correct topic and `local_date` | Pass |
| TC_083 | SID_9, SID_25 / UC_8 / FT_8, FT_18 | API integration | Save without `is_shared` | POST /sessions › defaults is_shared to false when it isn't sent | 201, `is_shared` false, duration 1800 | Pass |
| TC_084 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time equals start time | POST /sessions › rejects a session that ends when it starts | 422 | Pass |
| TC_085 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time before start time | POST /sessions › rejects a session that ends before it starts | 422 | Pass |
| TC_086 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time one hour from now | POST /sessions › rejects a session that ends in the future | 422 | Pass |
| TC_087 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `local_date` is `2021-1-5` | POST /sessions › rejects a malformed local_date | 422 | Pass |
| TC_088 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `local_date` is `2021-02-30` | POST /sessions › rejects a local_date that doesn't exist on the calendar | 422 | Pass |
| TC_089 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `started_at` is `yesterday morning` | POST /sessions › rejects a started_at that isn't a date | 422 | Pass |
| TC_090 | SID_8, SID_9 / UC_8 / FT_8 / NFR_1 | Security | Topic that is not the caller's (`NIL_ID`) | POST /sessions › returns 404 when the topic doesn't exist or isn't yours | 404 | Pass |
| TC_091 | SID_8, SID_9 / UC_8 / FT_8 | API integration | `topic_id` is `not-a-uuid` | POST /sessions › returns 404 when topic_id isn't a uuid | 404 | Pass |
| TC_092 | SID_10 / UC_9 / FT_9 / NFR_1 | Security | Read history without logging in | GET /sessions › rejects a request without a token | 401 | Pass |
| TC_093 | SID_10 / UC_9 / FT_9 | API integration | Filter by subject | GET /sessions › lists the subject's sessions with topic and subject names, newest first | 200; 2021-01-20 then 2021-01-05; topic and subject names included | Pass |
| TC_094 | SID_10 / UC_9 / FT_9 | API integration | Filter by a subject that matches nothing | GET /sessions › returns nothing for a subjectId that matches nothing | 200, empty list | Pass |
| TC_095 | SID_10 / UC_9 / FT_9 | API integration | `from=2021-01-20` | GET /sessions › from keeps only sessions on or after that day | Only the 2021-01-20 session | Pass |
| TC_096 | SID_10 / UC_9 / FT_9 | API integration | `to=2021-01-05` | GET /sessions › to keeps only sessions on or before that day | Only the 2021-01-05 session | Pass |
| TC_097 | SID_10, SID_28 / UC_9, UC_17 / FT_9, FT_19 | API integration | `from` and `to` for all of January 2021 | GET /sessions › from and to together cover the whole of January | Both sessions returned | Pass |
| TC_098 | SID_10 / UC_9 / FT_9 / NFR_3 | API integration | `from=2021-13-01` | GET /sessions › rejects a from that isn't YYYY-MM-DD | 422 | Pass |
| TC_099 | SID_10 / UC_9 / FT_9 / NFR_3 | API integration | `to=January` | GET /sessions › rejects a to that isn't YYYY-MM-DD | 422 | Pass |
| TC_100 | SID_25 / UC_8 / FT_18 | API integration | Share a session | PATCH /sessions/:id/shared › shares a session | 200, `is_shared` true | Pass |
| TC_101 | SID_25 / UC_8 / FT_18 | API integration | Unshare it | PATCH /sessions/:id/shared › unshares a session | 200, `is_shared` false | Pass |
| TC_102 | SID_25 / UC_8 / FT_18 / NFR_3 | API integration | `is_shared` is the text `"true"` | PATCH /sessions/:id/shared › rejects a value that isn't a boolean | 422 | Pass |
| TC_103 | SID_25 / UC_8 / FT_18 | API integration | Share a session id that matches nothing | PATCH /sessions/:id/shared › returns 404 for an id that matches nothing | 404 | Pass |
| TC_104 | SID_9 / UC_8 / FT_8 | API integration | Delete a mistyped session twice (D24) | DELETE /sessions/:id › deletes a session, then 404s when it's deleted again | 204, then 404 | Pass |

### 4.8 Module `progress`: streak, calendar, estimate vs actual

File: `server/src/progress/progress.test.ts`. Setup: "Progress Test Subject" with Algebra (4 h), Calculus (2.5 h), Statistics (1 h, never studied), plus an archived subject. Study runs: 2020-03-02 to 03-03 (2 days, 3 sessions), 2020-03-10 to 03-12 (3 days), 2020-03-20 (1 day).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_105 | SID_11 / UC_10 / FT_10 / NFR_1 | Security | Read streak without logging in | GET /progress/streak › rejects a request without a token | 401 | Pass |
| TC_106 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-12` (last day of a 3-day run) | GET /progress/streak › counts a run that ends today | current 3, longest 3, studied_today true | Pass |
| TC_107 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-13` (run ended yesterday) | GET /progress/streak › keeps a run that ended yesterday alive | current 3, longest 3, studied_today false | Pass |
| TC_108 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-14` | GET /progress/streak › breaks the streak two days after the run ends | current 0, longest 3 | Pass |
| TC_109 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-20` | GET /progress/streak › current is the latest run while longest is the bigger earlier one | current 1, longest 3, studied_today true | Pass |
| TC_110 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-03` (two sessions that day) | GET /progress/streak › counts two sessions on the same day as one day | current 2, longest 2 | Pass |
| TC_111 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-02` | GET /progress/streak › ignores sessions after today | current 1, longest 1 | Pass |
| TC_112 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-01` | GET /progress/streak › returns zeros before any session exists | current 0, longest 0, studied_today false | Pass |
| TC_113 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | No `today` | GET /progress/streak › requires today | 422 | Pass |
| TC_114 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | `today=2020-02-30` | GET /progress/streak › rejects a today that doesn't exist on the calendar | 422 | Pass |
| TC_115 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | `today=2020-3-12` | GET /progress/streak › rejects a today that isn't YYYY-MM-DD | 422 | Pass |
| TC_116 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | Model function called directly, today 2020-03-12 (includes unshared sessions) | findCurrentStreaks › counts a run that ends today, unshared sessions included | Sam's streak 3 | Pass |
| TC_117 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | today 2020-03-11 | findCurrentStreaks › ignores days after the given today | 2 | Pass |
| TC_118 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | today 2020-03-13, then 2020-03-14 | findCurrentStreaks › keeps the run alive the day after, then leaves the user out | 3, then no entry (shown as 0) | Pass |
| TC_119 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Ask for `NIL_ID` only | findCurrentStreaks › returns only the ids asked for | Empty result: no other user's streak is returned | Pass |
| TC_120 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | Sam and Mika in one call (Mika studied only 2020-03-11) | with two users › counts each user's own run in one call | Sam 3, Mika 1 | Pass |
| TC_121 | SID_16 / UC_10 / FT_10 / NFR_1 | Security | Read calendar without logging in | GET /progress/calendar › rejects a request without a token | 401 | Pass |
| TC_122 | SID_16 / UC_10 / FT_10 | API integration | Calendar for March 2020 | GET /progress/calendar › lists only studied days, ascending, with same-day seconds summed | 6 days in order; 2020-03-03 has 2700 s (two sessions summed) | Pass |
| TC_123 | SID_16 / UC_10 / FT_10 | API integration | `from=2020-03-03&to=2020-03-10` | GET /progress/calendar › includes both from and to | Exactly 03-03 and 03-10 | Pass |
| TC_124 | SID_16 / UC_10 / FT_10 | API integration | `from` = `to` = 2020-03-11 | GET /progress/calendar › returns a single day when from equals to | One day, 2400 s | Pass |
| TC_125 | SID_16 / UC_10 / FT_10 | API integration | All of 2020 (366 days) | GET /progress/calendar › accepts a span of exactly 366 days | 200 | Pass |
| TC_126 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | 2020-01-01 to 2021-01-01 (367 days) | GET /progress/calendar › rejects a span of 367 days | 422 | Pass |
| TC_127 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | `from` after `to` | GET /progress/calendar › rejects from after to | 422 | Pass |
| TC_128 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | No `to` | GET /progress/calendar › rejects a missing to | 422 | Pass |
| TC_129 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | `from=2020-02-30` | GET /progress/calendar › rejects a from that doesn't exist on the calendar | 422 | Pass |
| TC_130 | SID_13 / UC_11 / FT_11 / NFR_1 | Security | Read topic progress without logging in | GET /progress/topics › rejects a request without a token | 401 | Pass |
| TC_131 | SID_13 / UC_11 / FT_11 | API integration | Estimate vs actual per topic | GET /progress/topics › sums each topic's sessions, 0 for an unstudied one, ordered by subject then topic | Algebra 4 h / 6600 s, Calculus 2.5 h / 4200 s, Statistics 1 h / 0 s, in that order | Pass |
| TC_132 | SID_13, SID_5 / UC_11 / FT_11, FT_5 | API integration | Archive a subject, then read progress | GET /progress/topics › hides topics of an archived subject | Archive gives 200; the subject's topics are gone from the list | Pass |
| TC_133 | SID_13, SID_6 / UC_11 / FT_11, FT_6 | API integration | Archive Calculus, then read progress | GET /progress/topics › hides an archived topic | List is Algebra, Statistics | Pass |

### 4.9 Module `reports`: weekly report

File: `server/src/reports/reports.test.ts`. Setup: subjects "Reports Test A" (studied), "Reports Test B" (never studied), "Reports Test Archived" (studied 2020-06-03, then archived). Sessions on 2020-06-01 (60 + 30 min), 06-07 (15 min), 06-08 (10 min).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_134 | SID_26 / UC_17 / FT_19 / NFR_1 | Security | Weekly report without logging in | GET /reports/weekly › rejects a request without a token | 401 | Pass |
| TC_135 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Week from 2020-06-01 | GET /reports/weekly › totals the seven days from..from+6, excluding the day after | to 2020-06-07, 6600 s, 3 days studied, 4 sessions | Pass |
| TC_136 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Subject balance for that week | GET /reports/weekly › lists subjects by seconds, keeping an unstudied one at 0 and an archived one that was studied | A 6300 s, Archived 300 s, B 0 s, in that order | Pass |
| TC_137 | SID_26 / UC_17 / FT_19 | API integration | Week from 2020-06-02 | GET /reports/weekly › excludes the day before from | to 2020-06-08, 1800 s, 3 days, 3 sessions | Pass |
| TC_138 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Week from 2020-06-08 | GET /reports/weekly › drops an archived subject with no seconds that week | 600 s; archived subject not listed; A 600 s, B 0 s | Pass |
| TC_139 | SID_26 / UC_17 / FT_19 | API integration | Week from 2020-06-28 | GET /reports/weekly › ends the week in the next month when it crosses one | `to` is 2020-07-04 | Pass |
| TC_140 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | No `from` | GET /reports/weekly › requires from | 422 | Pass |
| TC_141 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | `from=2020-06-31` | GET /reports/weekly › rejects a from that doesn't exist on the calendar | 422 | Pass |
| TC_142 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | `from=June` | GET /reports/weekly › rejects a from that isn't YYYY-MM-DD | 422 | Pass |

### 4.10 Module `friends`: search, requests, remove

File: `server/src/friends/friends.test.ts`. TC_173 to TC_187 run as two users (Sam and Mika) and are skipped if user 2 is not set.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_143 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Search without logging in | GET /friends/search › rejects a request without a token | 401 | Pass |
| TC_144 | SID_18 / UC_13 / FT_14 | API integration | No search text | GET /friends/search › rejects a missing q | 422 | Pass |
| TC_145 | SID_18 / UC_13 / FT_14 | API integration | `"  a  "` | GET /friends/search › rejects a q shorter than 2 characters after trimming | 422 | Pass |
| TC_146 | SID_18 / UC_13 / FT_14 | API integration | 51 characters | GET /friends/search › rejects a q longer than 50 characters | 422 | Pass |
| TC_147 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Search for your own name | GET /friends/search › never returns the caller, even when searching their own name | 200; caller not in results | Pass |
| TC_148 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Fields in each search result | GET /friends/search › returns only id, name and status for each user (no email) | Each user has exactly `id`, `name`, `status` | Pass |
| TC_149 | SID_18 / UC_13 / FT_14 | API integration | Search `"__"` | GET /friends/search › treats % and _ as plain text, not wildcards | Every result's name contains `"__"` | Pass |
| TC_150 | SID_18, SID_19, SID_20 / UC_13–UC_15 / FT_14–FT_16 / NFR_1 | Security | Friend lists without logging in | GET /friends › rejects a request without a token | 401 | Pass |
| TC_151 | SID_18, SID_19, SID_20 / UC_13–UC_15 / FT_14–FT_16 | API integration | Read friend lists | GET /friends › returns friends, incoming and outgoing lists | 200; three arrays | Pass |
| TC_152 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | GET /friends without `today` | GET /friends › streak is null on every friend when no today is sent | Every friend's `streak` is null | Pass |
| TC_153 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | GET /friends with the server's today | GET /friends › pending requests carry no streak, even with today | Incoming and outgoing entries have no `streak` field | Pass |
| TC_154 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1, NFR_3 | API integration | `today=2022-02-30` | GET /friends › rejects a today that isn't a real date | 422 with a message | Pass |
| TC_155 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1, NFR_3 | API integration | `today=tomorrow` | GET /friends › rejects a today that isn't YYYY-MM-DD | 422 | Pass |
| TC_156 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | `today=2021-04-11` | GET /friends › rejects a past today, so streaks can't be replayed day by day | 422 `{ message: "today must be your current date" }` | Pass |
| TC_157 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Send a request without logging in | POST /friends/requests › rejects a request without a token | 401 | Pass |
| TC_158 | SID_18 / UC_13 / FT_14 | API integration | Request to yourself | POST /friends/requests › rejects a friend request to yourself | 422 | Pass |
| TC_159 | SID_18 / UC_13 / FT_14 | API integration | Request to your own id in uppercase | POST /friends/requests › rejects a friend request to yourself written in uppercase | 422 | Pass |
| TC_160 | SID_18 / UC_13 / FT_14 | API integration | `user_id` is a number | POST /friends/requests › rejects a user_id that isn't a string | 422 | Pass |
| TC_161 | SID_18 / UC_13 / FT_14 | API integration | Empty body | POST /friends/requests › rejects a missing user_id | 422 | Pass |
| TC_162 | SID_18 / UC_13 / FT_14 | API integration | Request to `NIL_ID` | POST /friends/requests › returns 404 when no such user exists | 404 | Pass |
| TC_163 | SID_18 / UC_13 / FT_14 | API integration | `user_id` is `not-a-uuid` | POST /friends/requests › returns 404 when user_id isn't a uuid | 404 | Pass |
| TC_164 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Respond without logging in | PATCH /friends/requests/:id › rejects a request without a token | 401 | Pass |
| TC_165 | SID_19 / UC_14 / FT_15 | API integration | `action: "maybe"` | PATCH /friends/requests/:id › rejects an action other than accept or decline | 422 | Pass |
| TC_166 | SID_19 / UC_14 / FT_15 | API integration | No action | PATCH /friends/requests/:id › rejects a missing action | 422 | Pass |
| TC_167 | SID_19 / UC_14 / FT_15 | API integration | Accept an id that matches nothing | PATCH /friends/requests/:id › returns 404 when accepting an id that matches nothing | 404 | Pass |
| TC_168 | SID_19 / UC_14 / FT_15 | API integration | Decline an id that matches nothing | PATCH /friends/requests/:id › returns 404 when declining an id that matches nothing | 404 | Pass |
| TC_169 | SID_19 / UC_14 / FT_15 | API integration | Id is `not-a-uuid` | PATCH /friends/requests/:id › returns 404 when the id isn't a uuid | 404 | Pass |
| TC_170 | SID_20 / UC_15 / FT_16 / NFR_1 | Security | Remove a friend without logging in | DELETE /friends/:id › rejects a request without a token | 401 | Pass |
| TC_171 | SID_20 / UC_15 / FT_16 | API integration | Remove an id that matches nothing | DELETE /friends/:id › returns 404 for an id that matches nothing | 404 | Pass |
| TC_172 | SID_20 / UC_15 / FT_16 | API integration | Id is `not-a-uuid` | DELETE /friends/:id › returns 404 when the id isn't a uuid | 404 | Pass |
| TC_173 | SID_18 / UC_13 / FT_14 | API integration | Two strangers search each other | friends between two users › search shows null status between strangers | Status `null` | Pass |
| TC_174 | SID_18 / UC_13 / FT_14 | API integration | Sam sends Mika a request | friends between two users › sends a request that shows as outgoing for the sender and incoming for the addressee | 201; outgoing for Sam, incoming for Mika, only `created_at`, `friendship_id`, `name`, `user_id` | Pass |
| TC_175 | SID_18 / UC_13 / FT_14 | API integration | Search after the request | friends between two users › search shows outgoing to the sender and incoming to the addressee | `outgoing` for Sam, `incoming` for Mika | Pass |
| TC_176 | SID_18 / UC_13 / FT_14 | API integration | Sam sends the same request again | friends between two users › rejects a duplicate request in the same direction | 409 | Pass |
| TC_177 | SID_18 / UC_13 / FT_14 | API integration | Mika sends Sam a request back | friends between two users › rejects a duplicate request in the reverse direction | 409 | Pass |
| TC_178 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Sam accepts his own request | friends between two users › the sender can't accept their own request | 404 | Pass |
| TC_179 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Sam declines his own request | friends between two users › the sender can't decline their own request | 404 | Pass |
| TC_180 | SID_19 / UC_14 / FT_15 | API integration | Mika accepts | friends between two users › the addressee accepts, and both see each other as friends | 200 with `since`; both friend lists contain the friendship; pending lists do not; a friend has exactly `friendship_id`, `name`, `since`, `streak`, `user_id`, with `streak` null when no `today` is sent | Pass |
| TC_181 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | Sam reads his friends with the server's today | friends between two users › streak is the friend's current streak when today is sent | Mika's `streak` is a number (exact values: findCurrentStreaks rows) | Pass |
| TC_182 | SID_19 / UC_14 / FT_15 | API integration | Search after accepting | friends between two users › search shows friends to both sides | `friends` for both | Pass |
| TC_183 | SID_19 / UC_14 / FT_15 | API integration | Mika accepts again | friends between two users › an accepted request can't be accepted again | 404 | Pass |
| TC_184 | SID_19 / UC_14 / FT_15 | API integration | Mika declines after accepting | friends between two users › an accepted friendship can't be declined | 404 | Pass |
| TC_185 | SID_20 / UC_15 / FT_16 | API integration | Mika removes Sam, then Sam removes too | friends between two users › either friend can unfriend, then 404s when it's deleted again | 204, then 404; no longer in Sam's friends | Pass |
| TC_186 | SID_19 / UC_14 / FT_15 | API integration | New request, Mika declines | friends between two users › the addressee can decline, which removes the request | 204; gone from both lists; search status back to `null` | Pass |
| TC_187 | SID_18, SID_20 / UC_13, UC_15 / FT_14, FT_16 | API integration | Sam cancels an outgoing request | friends between two users › the sender can cancel an outgoing request | 204; gone from Mika's incoming; a fresh request then gives 201 | Pass |

### 4.11 Module `feed`: friends' feed and reactions

File: `server/src/feed/feed.test.ts`. Setup: Sam has one shared session on 2021-04-05. TC_204 to TC_214 run as two users: Mika has a shared session (2021-04-10) and an unshared one (2021-04-11).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_188 | SID_21 / UC_16 / FT_13 / NFR_1 | Security | Feed without logging in | GET /feed › rejects a request without a token | 401 | Pass |
| TC_189 | SID_21, SID_23 / UC_16 / FT_13 | API integration | Read the feed | GET /feed › returns a posts array | 200; `posts` is an array | Pass |
| TC_190 | SID_21 / UC_16 / FT_13 / NFR_1 | Security | Own shared session in own feed | GET /feed › never shows the caller their own sessions, even shared ones | No post has the caller's id | Pass |
| TC_191 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | GET /feed without `today` | GET /feed › user_streak is null on every post when no today is sent | Every post's `user_streak` is null | Pass |
| TC_192 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1, NFR_3 | API integration | `today=2021-02-30` | GET /feed › rejects a today that isn't a real date | 422 with a message | Pass |
| TC_193 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1, NFR_3 | API integration | `today=April 11` | GET /feed › rejects a today that isn't YYYY-MM-DD | 422 | Pass |
| TC_194 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | `today=2021-04-11` | GET /feed › rejects a past today, so streaks can't be replayed day by day | 422 `{ message: "today must be your current date" }` | Pass |
| TC_195 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | React without logging in | PUT /feed/:sessionId/reaction › rejects a request without a token | 401 | Pass |
| TC_196 | SID_24 / UC_16 / FT_13 / NFR_3 | API integration | Reaction type `love` | PUT /feed/:sessionId/reaction › rejects a type outside fire, clap and heart | 422 | Pass |
| TC_197 | SID_24 / UC_16 / FT_13 | API integration | No type | PUT /feed/:sessionId/reaction › rejects a missing type | 422 | Pass |
| TC_198 | SID_24 / UC_16 / FT_13 | API integration | React to `NIL_ID` | PUT /feed/:sessionId/reaction › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_199 | SID_24 / UC_16 / FT_13 | API integration | Session id `not-a-uuid` | PUT /feed/:sessionId/reaction › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_200 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | React to your own shared session | PUT /feed/:sessionId/reaction › a user can't react to their own shared session | 404 | Pass |
| TC_201 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | Remove a reaction without logging in | DELETE /feed/:sessionId/reaction › rejects a request without a token | 401 | Pass |
| TC_202 | SID_24 / UC_16 / FT_13 | API integration | Remove a reaction you never made | DELETE /feed/:sessionId/reaction › returns 404 when the caller has no reaction there | 404 | Pass |
| TC_203 | SID_24 / UC_16 / FT_13 | API integration | Session id `not-a-uuid` | DELETE /feed/:sessionId/reaction › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_204 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Mika is a stranger to Sam | feed between two users › a non-friend's shared session is hidden and can't be reacted to | Post not in Sam's feed; reacting gives 404 | Pass |
| TC_205 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Request sent, not accepted yet | feed between two users › a pending request doesn't reveal the other user's posts | Post still hidden; reacting gives 404 | Pass |
| TC_206 | SID_21, SID_23, SID_25 / UC_16, UC_8 / FT_13, FT_18 / NFR_1 | Security | Mika accepts | feed between two users › after acceptance the feed shows the friend's shared session only | Shared post shown; unshared post and Sam's own post not shown | Pass |
| TC_207 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Fields of a feed post | feed between two users › a post has exactly the contract's fields, with zero reactions to start | Exactly the 13 listed keys, including `proof_url`, `subject_id` and `user_streak` (no `ended_at`, `proof_image_path`, `is_shared`); counts 0; `my_reaction` and `user_streak` null | Pass |
| TC_208 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | API integration | Sam reads the feed with the server's today | feed between two users › user_streak is the friend's current streak when today is sent | Mika's post has a numeric `user_streak` | Pass |
| TC_209 | SID_21, SID_23 / UC_16 / FT_13 | API integration | Mika's feed | feed between two users › friendship works in both directions: the addressee sees the requester's shared session | Mika sees Sam's shared post, not her own | Pass |
| TC_210 | SID_24 / UC_16 / FT_13 | API integration | Sam reacts fire | feed between two users › reacting fire sets my_reaction and the fire count | 200; `my_reaction` fire; counts fire 1, clap 0, heart 0 | Pass |
| TC_211 | SID_24 / UC_16 / FT_13 | API integration | Sam changes to heart | feed between two users › reacting again replaces the reaction instead of adding a second | 200; counts fire 0, heart 1 | Pass |
| TC_212 | SID_24, SID_25 / UC_16, UC_8 / FT_13, FT_18 / NFR_1 | Security | React to Mika's unshared session | feed between two users › a friend's unshared session can't be reacted to | 404 | Pass |
| TC_213 | SID_24 / UC_16 / FT_13 | API integration | Sam removes his reaction twice | feed between two users › removing a reaction clears it, then 404s when removed again | 204; counts back to 0; second remove 404 | Pass |
| TC_214 | SID_20, SID_21 / UC_15, UC_16 / FT_16, FT_13 / NFR_1 | Security | Sam removes Mika as a friend | feed between two users › after unfriending, the posts vanish and reacting gives 404 | 204; post gone; reacting gives 404 | Pass |

---

## 5. Proof photo and estimation trend test cases

These tests were added on 2026-12-02 with the proof photo feature (`db/003_proof_photos.sql`, `server/src/lib/storage.ts`) and the estimation trend endpoint. They passed in the full run on 2026-12-02. Like every test file, they need `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`. The two-user blocks are skipped if user 2 is not set.

### 5.1 Proof photo (SID_22 / UC_8 / FT_17)

File: `server/src/sessions/proof.test.ts`. Setup: "Proof Test Subject" with "Proof Topic" (2 h) and two unshared sessions in July 2021. Uploads use a real 1x1 PNG and go to Storage the same way the browser does (ask the server for a slot, then upload with the slot's token). Every uploaded file is removed at the end. The two-user block reuses the Sam–Mika friendship if the seed made one, and otherwise creates and deletes its own.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_215 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Ask for an upload slot without logging in | POST /sessions/:id/proof-upload › rejects a request without a token | 401 | Pass |
| TC_216 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | `content_type` `image/gif` | POST /sessions/:id/proof-upload › rejects a content_type that isn't jpeg, png or webp | 422 with a message | Pass |
| TC_217 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | No `content_type` | POST /sessions/:id/proof-upload › rejects a missing content_type | 422 | Pass |
| TC_218 | SID_22 / UC_8 / FT_17 | API integration | Slot for a session id that matches nothing (`NIL_ID`) | POST /sessions/:id/proof-upload › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_219 | SID_22 / UC_8 / FT_17 | API integration | Session id `not-a-uuid` | POST /sessions/:id/proof-upload › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_220 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Attach a photo without logging in | PUT /sessions/:id/proof path checks › rejects a request without a token | 401 | Pass |
| TC_221 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | Empty body | PUT /sessions/:id/proof path checks › rejects a missing path | 422 | Pass |
| TC_222 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path in another user's folder | PUT /sessions/:id/proof path checks › rejects a path in another user's folder | 422 | Pass |
| TC_223 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path in the folder of another of the caller's sessions | PUT /sessions/:id/proof path checks › rejects a path in another session's folder | 422 | Pass |
| TC_224 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path with `../` | PUT /sessions/:id/proof path checks › rejects a path that climbs out with ../ | 422 | Pass |
| TC_225 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File name is an uppercase uuid | PUT /sessions/:id/proof path checks › rejects an uppercase file name | 422 | Pass |
| TC_226 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File name `photo.png` | PUT /sessions/:id/proof path checks › rejects a file name that isn't a uuid | 422 | Pass |
| TC_227 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File ends in `.gif` | PUT /sessions/:id/proof path checks › rejects an extension outside jpg, png and webp | 422 | Pass |
| TC_228 | SID_22 / UC_8 / FT_17 | API integration | Attach to `NIL_ID` | PUT /sessions/:id/proof path checks › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_229 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Remove a photo without logging in | DELETE /sessions/:id/proof without storage › rejects a request without a token | 401 | Pass |
| TC_230 | SID_22 / UC_8 / FT_17 | API integration | Remove from `NIL_ID` | DELETE /sessions/:id/proof without storage › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_231 | SID_22, SID_8 / UC_8 / FT_17, FT_8 / NFR_1 | Security | Save a new session | proof photos in storage › a new session starts with proof_url null and never exposes the raw path | `proof_url` null; no `proof_image_path` field | Pass |
| TC_232 | SID_22 / UC_8 / FT_17 | API integration | Ask for a PNG slot | proof photos in storage › gives an upload slot inside the caller's folder for this session | 201; path `<callerId>/<sessionId>/<uuid>.png`; a non-empty token | Pass |
| TC_233 | SID_22 / UC_8 / FT_17 | API integration | Ask for JPEG and WebP slots | proof photos in storage › names jpeg uploads .jpg and webp uploads .webp | 201 both; paths end in `.jpg` and `.webp` | Pass |
| TC_234 | SID_22 / UC_8 / FT_17 | API integration | Ask for a slot, then read the session | proof photos in storage › asking for a slot writes nothing to the session | `proof_url` still null | Pass |
| TC_235 | SID_22 / UC_8 / FT_17 | API integration | Correct path, never uploaded | proof photos in storage › rejects a well-formed path that was never uploaded | 422 "Upload the photo first" | Pass |
| TC_236 | SID_22 / UC_8 / FT_17 | API integration | Path of a slot the server gave out, nothing uploaded | proof photos in storage › rejects a slot the server handed out but nobody uploaded to | 422 | Pass |
| TC_237 | SID_22 / UC_8 / FT_17 | API integration | Upload, then attach | proof photos in storage › attaches an uploaded photo and returns a signed https proof_url | 200; `proof_url` starts with `https://`; no `proof_image_path` | Pass |
| TC_238 | SID_22 / UC_8 / FT_17 | API integration | Open the signed link | proof photos in storage › the signed proof_url actually serves the image | 200; bytes equal the uploaded PNG | Pass |
| TC_239 | SID_22, SID_10 / UC_8, UC_9 / FT_17, FT_9 / NFR_1 | Security | History after attaching | proof photos in storage › GET /sessions shows the photo on that session only | Link on that session; the other session has null; no row has `proof_image_path` | Pass |
| TC_240 | SID_22, SID_25 / UC_8 / FT_17, FT_18 | API integration | Change sharing on a session with a photo | proof photos in storage › PATCH /sessions/:id/shared keeps returning the signed proof_url | 200 with `proof_url` | Pass |
| TC_241 | SID_22 / UC_8 / FT_17 | API integration | Upload and attach a second photo | proof photos in storage › replacing the photo swaps the link and removes the old object | 200; new link differs; the session's folder holds only the new file | Pass |
| TC_242 | SID_22 / UC_8 / FT_17 | API integration | Remove the photo | proof photos in storage › removing the photo clears proof_url and deletes the object | 204; `proof_url` null; folder empty | Pass |
| TC_243 | SID_22 / UC_8 / FT_17 | API integration | Remove it again | proof photos in storage › removing a photo that's already gone still returns 204 | 204 | Pass |
| TC_244 | SID_22, SID_9 / UC_8 / FT_17, FT_8 | API integration | Delete a session that has a photo | proof photos in storage › deleting the session also deletes its photo object | 204; the session's folder is empty | Pass |
| TC_245 | SID_22, SID_21, SID_23 / UC_16 / FT_17, FT_13 | API integration | Mika reads her feed | proof photos between two users › a friend sees the photo on a shared post | Post has an `https://` `proof_url`; no `proof_image_path` | Pass |
| TC_246 | SID_22, SID_25 / UC_16, UC_8 / FT_17, FT_18 / NFR_1 | Security | Unshared session with a photo | proof photos between two users › an unshared session's photo never reaches the feed | The feed response never contains that session's id (so no link to its photo) | Pass |
| TC_247 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika asks for a slot on Sam's session | proof photos between two users › another user can't ask for an upload slot on your session | 404 | Pass |
| TC_248 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika attaches a photo to Sam's session | proof photos between two users › another user can't attach a photo to your session | 404 | Pass |
| TC_249 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika removes Sam's photo | proof photos between two users › another user can't remove your photo | 404; Sam's photo is still in the folder | Pass |

### 5.2 Estimation trend (SID_27 / UC_17 / FT_19)

File: `server/src/reports/trend.test.ts`. Setup: "Trend Test A" with four topics made in order (First 2 h, Archived Topic 1.5 h, Unstarted 3 h, Last 1.25 h), "Trend Test B" (one topic), an archived subject that was studied, and a subject that was never studied. Sessions in October 2021. Because Sam has seed data, the tests look only at the ids they create.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_250 | SID_27 / UC_17 / FT_19 / NFR_1 | Security | Trend without logging in | GET /reports/estimation-trend › rejects a request without a token | 401 | Pass |
| TC_251 | SID_27 / UC_17 / FT_19 | API integration | Shape of one subject | GET /reports/estimation-trend › returns each subject with exactly the contract's fields | Subject id and name, and topics with `topic_id`, `topic_name`, `created_at`, `is_archived`, `estimated_seconds` 3600, `actual_seconds` 1200 | Pass |
| TC_252 | SID_27 / UC_17 / FT_19 | API integration | Topics of Trend Test A | GET /reports/estimation-trend › lists studied topics oldest first, including an archived one, with estimate and actual in seconds | First 7200 / 9000 s, Archived Topic 5400 / 1800 s (`is_archived` true), Last 4500 / 2700 s, in that order | Pass |
| TC_253 | SID_27 / UC_17 / FT_19 | API integration | Order of `created_at` | GET /reports/estimation-trend › created_at increases along the topic list | Times are in ascending order | Pass |
| TC_254 | SID_27 / UC_17 / FT_19 | API integration | A topic with no sessions | GET /reports/estimation-trend › leaves out topics that were never studied | Not listed; every listed topic has `actual_seconds` above 0 | Pass |
| TC_255 | SID_27 / UC_17 / FT_19 | API integration | An archived subject with sessions | GET /reports/estimation-trend › leaves out an archived subject even though it was studied | Neither the subject nor its topic appears | Pass |
| TC_256 | SID_27 / UC_17 / FT_19 | API integration | A subject with no studied topics | GET /reports/estimation-trend › leaves out a subject with no studied topics | Not listed | Pass |
| TC_257 | SID_27 / UC_17 / FT_19 | API integration | Order of subjects | GET /reports/estimation-trend › orders subjects by name | Trend Test A comes before Trend Test B | Pass |
| TC_258 | SID_27 / UC_17 / FT_19 / NFR_1 | Security | Mika has a studied topic; Sam reads his trend | estimation trend between two users › never shows another user's subjects or topics | Mika's subject and topic ids never appear | Pass |

---

## 6. Manual UI test cases

Run each case on a phone-sized window (about 390 px wide) and a laptop-sized window. Run `npm run seed` first. Accounts are described in `SAMPLE-LOGINS.md`; the seeded numbers are in `TEST-DATASETS.md`.

| ID | Links | Screen | Account | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_259 | SID_1 / UC_1 / FT_1 | Sign up | New email (not a sample account) | 1. Open `/signup`. 2. Enter a name, an email and a password of at least 8 characters. 3. Submit. 4. Try again with a 7-character password. | Account is created and a profile with that name exists (D7: email confirmation is off during development). The short password is refused by the form. | Not run yet |
| TC_260 | SID_2 / UC_2 / FT_2 | Log in | Sam | 1. Open `/login`, log in. 2. Close the tab, open the site again. 3. Log in with a wrong password. | Lands on Today. After reopening, still logged in (no login page). Wrong password shows an error and stays on Login. | Not run yet |
| TC_261 | SID_3 / UC_3 / FT_3 | Profile → Log out | Sam | 1. Open Profile. 2. Press Log out. 3. Type `/today` in the address bar. | Returns to the public page. `/today` redirects to Login. | Not run yet |
| TC_262 | SID_4 / UC_4 / FT_4 | Forgot / reset password | An account whose inbox you can open | 1. On Login, choose "Forgot password". 2. Enter the email. 3. Open the link in the email. 4. Set a new password (8+ characters). 5. Log in with it. | A reset email arrives; the link opens `/reset-password`; the new password works and the old one does not. | Not run yet |
| TC_263 | SID_7, SID_8, SID_9, SID_11, SID_12, SID_15, SID_17, SID_22, SID_25 / UC_7, UC_8, UC_10, UC_12 / FT_7, FT_8, FT_10, FT_12, FT_17, FT_18, FT_20 / NFR_2, NFR_3 | Today | Sam, then Ari | 1. Check the streak badge and week strip. 2. Check today's plan; add and remove a topic. 3. Start the stopwatch on a plan topic, stop after a minute, turn on "share", save. 4. Add the optional proof photo. 5. Run a Pomodoro focus block with focus audio on. 6. Add a manual session for earlier today; try an end time before the start and one in the future. 7. Log in as Ari and open Today. | Streak shows 6 (longest 9), then today counts as studied after the first save. Plan total updates. Saving takes 3 taps or fewer from a plan topic (NFR_2). Pomodoro shows a 25-min focus and 5-min break; audio plays and stops. Invalid manual times are refused with a message. Ari sees the "No topics yet" empty state. | Not run yet |
| TC_264 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 / NFR_3 | Subjects and a subject's Topics | Sam, then Ari | 1. Add a subject; add one with a name that already exists. 2. Rename it. 3. Archive it, find it under Archived, unarchive it. 4. Open CMSC 128; add a topic with 1.5 h; try 0 h. 5. Edit and archive a topic. 6. Log in as Ari and open Subjects. | Duplicate name and 0 h are refused with a message. Archived items move to the Archived section and come back. Topic rows show estimate vs actual (Math 55: Limits and Continuity "Over by 1h 30m", Partial Derivatives "On target", Multiple Integrals "Not started"). Ari sees "No subjects yet". | Not run yet |
| TC_265 | SID_13, SID_14 / UC_11 / FT_11 | Insights → Analytics | Sam, then Ari | 1. Open Insights (Analytics tab). 2. Read this week's totals and subject balance. 3. Read the estimate vs actual list. 4. Log in as Ari. | Weekly totals and per-subject time match the History tab. Labels follow D38 (Not started · On target · Over by X · In progress). Archived subjects are not listed. Ari sees empty states. | Not run yet |
| TC_266 | SID_10, SID_22, SID_28 / UC_9, UC_8, UC_17 / FT_9, FT_17, FT_19 | Insights → History | Sam | 1. Open the History tab. 2. Filter by subject, then by a date range. 3. Add a photo to a session, replace it, remove it. 4. Delete a session. 5. Export to CSV. | Lists newest first and filters correctly. Photo thumbnail appears, changes, and goes away (Remove asks to confirm). Deleted session disappears and totals update. CSV opens in a spreadsheet with one row per session. | Not run yet |
| TC_267 | SID_14, SID_26, SID_27, SID_28 / UC_17, UC_11 / FT_19, FT_11 | Insights → Reports | Sam, then Ari | 1. Open the Reports tab. 2. Step to the previous week and back. 3. Export the weekly report. 4. Read the "Estimation trend" section for CMSC 128 and Math 55. 5. Log in as Ari. | Weekly totals, days studied and subject balance shown for each week; export downloads a file. Trend shows one mark per studied topic in creation order, a 1x "on estimate" line, a text list for screen readers, and a one-line summary. Ari sees "No trend yet". | Not run yet |
| TC_268 | SID_18–SID_25 / UC_13–UC_16 / FT_13–FT_18 / NFR_1 | Socials | Sam, Mika, Ari | 1. As Sam: see Ari's incoming request; accept it (or decline). 2. Search "Mika"; check that no email is shown. 3. Read the feed: Mika's shared sessions with reactions; react, change, remove a reaction; view a proof photo. 4. As Mika: check Sam's shared sessions appear and his unshared ones do not. 5. As Sam: remove a friend, then check the feed. 6. As Ari (before step 1): see the outgoing request and an empty feed. | Requests move between Incoming, Outgoing and Friends. Search shows names only. Feed shows only friends' shared sessions; reactions update counts. After removal the friend's posts vanish. Ari's empty states read "No friends yet" / "No shared sessions yet". | Not run yet |
| TC_269 | SID_11, SID_16, SID_3 / UC_10, UC_3 / FT_10, FT_3 | Profile | Sam, then Ari | 1. Open Profile. 2. Read the current and longest streak cards. 3. Move through the month calendar. 4. Log in as Ari. | Sam: current 6, longest 9; studied days are marked on the calendar (gap days are not); all-time stats "25h 30m", 29 sessions, 4 subjects, 1 friend. Ari: zeros everywhere and an empty calendar. | Not run yet |
| TC_270 | SID_1 / UC_1 / FT_1 (closest match) / NFR_3 | Profile → edit name | Sam | 1. Open Profile and edit the name. 2. Save `  Sam R.  `. 3. Try an empty name, then 51 characters. 4. As Mika, search "Sam R". 5. Run `npm run seed` to restore "Sam Reyes". | Saved without the outer spaces. Empty and too-long names are refused with a message and the old name stays. Mika's search shows the new name. | Not run yet |
| TC_271 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 (closest match) | Profile → Change password | A newly signed-up account, logged in on two browsers | 1. Enter a password under 8 characters, then two that don't match. 2. Enter a valid new password twice and save. 3. Check the second browser. 4. Log out; log in with the old password, then the new one. | Field errors for the short and mismatched passwords. The change succeeds; the other browser is signed out (at the latest when its current access token expires). The old password fails; the new one works. | Not run yet |
| TC_272 | SID_1, SID_3 / UC_1, UC_3 / FT_1, FT_3 (closest match) | Profile → Delete account | **A newly signed-up throwaway account only**, never Sam, Mika or Ari | 1. Sign up a new account and add a subject. 2. Profile → Delete account. 3. Type DELETE and confirm. 4. Try to log in again with the same email and password. | Delete works only after typing DELETE. The account and its data are gone; the app returns to the public page; logging in fails. | Pass (2026-12-02, QA agent, Playwright) |
| TC_273 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Socials → friends' streak | Sam, then Ari | 1. As Sam (seeded today), open Socials. 2. Read Mika's row in Friends and her posts in the feed. 3. Read the privacy note under the title. 4. As Ari, look at the pending request to Sam. | Mika shows "4-day streak". Only her newest post carries the streak chip. The note says friends see your current streak, which counts every session, shared or not. A pending request shows no streak. | Not run yet |
| TC_274 | NFR_2 | Every screen, phone widths | Sam (and the public and sign-in pages logged out) | 1. Set the browser width to 320 px, then 360 px, then 390 px. 2. At each width open every tab and the auth pages and scroll to the bottom. | No horizontal scrolling at any width; text, buttons and the tab bar fit on screen. | Pass (2026-12-02, QA agent, Playwright) |

After TC_268, run `npm run seed` again to restore the Sam–Mika friendship and Ari's pending request.

---

## 7. Coverage by user story

| Story | Automated test cases | Manual |
|---|---|---|
| SID_1 Register (and profile, closest match) | Sign-up itself is Supabase Auth. Profile and account: TC_021–TC_046 | TC_259, TC_270, TC_271, TC_272 |
| SID_2 Stay logged in | Token check: every "without a token" case; profile read TC_021–TC_023 | TC_260 |
| SID_3 Log out (and account deletion, closest match) | Log out is Supabase Auth. Account deletion: TC_036–TC_046 | TC_261, TC_269, TC_271, TC_272 |
| SID_4 Reset password | (Supabase Auth; no server code) | TC_262 |
| SID_5 Subjects | TC_002–TC_005, TC_047–TC_048, TC_132 | TC_264 |
| SID_6 Topics | TC_002–TC_011, TC_049–TC_059, TC_133 | TC_264 |
| SID_7 Daily plan | TC_060–TC_080 | TC_263 |
| SID_8 Timer | TC_017–TC_018, TC_081–TC_086, TC_090–TC_091 | TC_263 |
| SID_9 Manual entry | TC_012–TC_018, TC_081–TC_091, TC_104 | TC_263 |
| SID_10 History | TC_012–TC_016, TC_092–TC_099, TC_239 | TC_266 |
| SID_11 Streak | TC_105–TC_115 | TC_263, TC_269 |
| SID_12 Streak continues | TC_106–TC_108, TC_110 | TC_263 |
| SID_13 Estimate vs actual | TC_130–TC_133 | TC_265 |
| SID_14 Weekly totals, balance | TC_135, TC_136, TC_138 | TC_265, TC_267 |
| SID_15 Pomodoro | (client only; chime timing has unit tests, Appendix A, CU_01 to CU_15) | TC_263 |
| SID_16 Calendar | TC_121–TC_129 | TC_269 |
| SID_17 Focus audio | (client only; sound layers, saved settings, save sound and Spotify links have unit tests, Appendix A, CU_16 to CU_56) | TC_263 |
| SID_18 Search, send request | TC_143–TC_163, TC_173–TC_177, TC_187 | TC_268 |
| SID_19 Accept / decline | TC_164–TC_169, TC_178–TC_184, TC_186 | TC_268 |
| SID_20 Remove friend | TC_170–TC_172, TC_185, TC_187, TC_214 | TC_268 |
| SID_21 Feed (and friends' streaks) | TC_188–TC_190, TC_204–TC_209, TC_214, TC_245–TC_246; streaks: TC_019–TC_020, TC_116–TC_120, TC_152–TC_156, TC_181, TC_191–TC_194, TC_208 | TC_268, TC_273 |
| SID_22 Proof photo | TC_215–TC_249, TC_040, TC_044 | TC_263, TC_266, TC_268 |
| SID_23 View friends' sessions (and friends' streaks) | TC_189, TC_204–TC_209; streaks: TC_019–TC_020, TC_116–TC_120, TC_152–TC_156, TC_181, TC_191–TC_194, TC_208 | TC_268, TC_273 |
| SID_24 Reactions | TC_195–TC_203, TC_210–TC_213 | TC_268 |
| SID_25 Share control | TC_083, TC_100–TC_103, TC_206, TC_212, TC_240, TC_246 | TC_263, TC_268 |
| SID_26 Weekly report | TC_134–TC_142 | TC_267 |
| SID_27 Estimation trend | TC_250–TC_258 | TC_267 |
| SID_28 Export | TC_097 (export reads `GET /sessions`, D34) | TC_266, TC_267 |
| NFR_2 Usability (phone layout) | (none) | TC_263, TC_274 |

**Gaps in automated coverage (known).**

- Creating, renaming and archiving a subject (POST /subjects, PATCH /subjects/:id, PATCH /subjects/:id/archived) have no test of their own. Archive is exercised in the setup of TC_132 and the reports file, and the name rules are covered by the unit tests TC_002–TC_005. These are covered by hand in TC_264.
- Register, log in, log out and reset password are handled by Supabase Auth in the browser, so they are tested by hand only (TC_259–TC_262).
- Pomodoro, focus audio and CSV export run only in the browser. Their pure logic (chime timing, sound layers, saved sound settings, the save sound, Spotify link parsing, streak milestones) has client unit tests (Appendix A). What a person sees and hears is still tested by hand (TC_263), including whether the sounds actually play.
- Changing the password is done by Supabase Auth in the browser, so it is tested by hand only (TC_271).
- The RTM has no story for the profile page, renaming or account deletion. Their test cases are linked to SID_1–SID_3 as the closest match; the RTM may need a new story for them.

---

## Appendix A. Tests added after the 274 cases

These tests were added after the 2026-12-04 run. They are **outside the 274 cases** and have their own ids (`SC_` for server, `CU_` for client) so they cannot clash with TC_259 to TC_274. They are not in the traceability table in section 7.

### A.1 Server (2 tests)

File: `server/src/sessions/sessions.test.ts`. Both send `POST /sessions` and expect **422** (see `DATA-MANAGEMENT.md` section 3.1 for the rules). Both are part of the 260 server tests.

| Id | Test (describe › test name) | Expected | Status |
|---|---|---|---|
| SC_01 | POST /sessions › rejects a session longer than a day | 422: a start in 1900 makes the session far longer than 24 hours | Pass (last recorded full server run: 2026-12-06, Day 23 of the devlog; not re-run for this appendix) |
| SC_02 | POST /sessions › rejects a local_date far from the start time | 422: `local_date` 2099-01-01 is more than one day from the start's UTC date | Pass (same run) |

### A.2 Client unit tests (56 tests in 6 files)

Run with `cd client && npm test`. They test plain functions, with no browser, database or network. They passed on 2026-12-14: 6 files, 56 tests.

| File (`client/src/`) | Covers | Tests | Ids |
|---|---|---|---|
| `lib/sound/chimeSchedule.test.ts` | When a Pomodoro focus end or break end is due, how long a missed chime stays valid (one minute), and that the same chime or save sound is claimed only once per browser | 15 | CU_01 to CU_15 |
| `lib/sound/layers.test.ts` | The generated noise: brown, pink and rain have the right character, loops join without a click, levels stay under full scale, five layers in a fixed order | 13 | CU_16 to CU_28 |
| `lib/sound/prefs.test.ts` | Saved sound settings: broken or edited values fall back to defaults, levels are clamped, the three presets, matching a mix to a preset | 11 | CU_29 to CU_39 |
| `lib/sound/saveSound.test.ts` | Which tone plays when a session is saved, and when it stays silent (an auto-saved Pomodoro block already rang its chime) | 7 | CU_40 to CU_46 |
| `lib/sound/spotify.test.ts` | Reading a Spotify playlist, album or track link or URI, rejecting anything else, the three built-in playlists | 7 | CU_47 to CU_53 |
| `components/today/tiers.test.ts` | Streak milestones at 1, 3, 7, 14, 30, 100, 200 and 365 days: no tier before day 1, switching exactly on each threshold, staying on the top tier past a year | 3 | CU_54 to CU_56 |

The ids follow the order of the tests in each file. Status of all 56: **Pass** (2026-12-14).

These tests do not play audio or draw anything. Whether the sounds are audible, the mixer works and the badge looks right is covered by hand in TC_263 and the demo script.
