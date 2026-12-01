# StreakLy Test Specification (RTM B.4)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Author** | Geoffrey Adam A. Tomagan |
| **Version / date** | Draft, 2026-12-02 |
| **Scope** | All 28 user stories (SID_1 to SID_28), 17 use cases, 20 features |
| **Related docs** | `SAMPLE-LOGINS.md` (accounts), `TEST-DATASETS.md` (seed data), `docs/requirements.md` (stories, UC, FT, NFR) |

---

## 1. How to run the automated suite

The automated tests are API tests. They call the Express app directly (Vitest + Supertest, no running server needed) and use the real Supabase database (D20, D21).

**Before the first run,** `server/.env` must contain:

| Variable | Used for |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Logging in the test users and checking their tokens |
| `DATABASE_URL` | The server's own database connection |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | Test user 1 (Sam Reyes). Every test file logs in as this user |
| `TEST_USER2_EMAIL`, `TEST_USER2_PASSWORD` | Test user 2 (Mika Santos). Needed by the two-user friends and feed tests |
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

- The two-user blocks in `friends.test.ts`, `feed.test.ts`, `proof.test.ts` and `trend.test.ts` use `describe.skipIf(!process.env.TEST_USER2_EMAIL)`. Without user 2 in `.env` they are skipped, not failed.
- `NIL_ID` (`00000000-0000-0000-0000-000000000000`) is a valid id that matches nothing. A request with it goes through the same "0 rows, so 404" path as a request for another user's data (D26), so it tests ownership without touching a real account.

## 2. Test types

| Type | Meaning | Count |
|---|---|---|
| **Unit** | One function tested alone, no database or network (`lib/validation.test.ts`) | 17 |
| **API integration** | An HTTP request to the app, checked against the real database (and Storage, for proof photos): status code, response body, and stored data | 149 |
| **Security** | An API test whose purpose is access control or privacy: no token gives 401, other users' data gives 404, the feed shows only what friends chose to share, no extra fields leak (NFR_1) | 48 |
| **Manual UI** | Steps a person follows in the browser with the sample accounts | 11 |
| **Total** | | **225** |

## 3. Status summary

| Status | Test cases | Notes |
|---|---|---|
| **Pass** | 214 (TC_001 to TC_214) | Full run (`npm test`, 12 files) passed on 2026-12-03 against the live database and storage, with the seed data in place |
| **Not run yet** | 11 (TC_215 to TC_225) | Manual UI cases, to be run on a phone-sized and a laptop-sized browser |

The Pass results come from a full run on 2026-12-03 (12 files, 214 tests) with `SUPABASE_SERVICE_ROLE_KEY` set, after the proof photo and estimation trend work.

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

### 4.3 Module `subjects`: subjects

File: `server/src/subjects/subjects.test.ts`

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_019 | SID_5 / UC_5 / FT_5 / NFR_1 | Security | List subjects without logging in | GET /subjects › rejects a request without a token | 401 | Pass |
| TC_020 | SID_5 / UC_5 / FT_5 | API integration | List the caller's subjects | GET /subjects › returns the user's as an array | 200, `subjects` is an array | Pass |

### 4.4 Module `subjects`: topics

File: `server/src/topics/topics.test.ts`. Setup: the test creates "Topics Test Subject" and deletes it (and its topics) at the end.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_021 | SID_6 / UC_6 / FT_6 | API integration | Create a topic `" Limits "`, 2.5 h | POST /topics › creates a topic with a trimmed name and numeric hours | 201, name `"Limits"`, `estimated_hours` is the number 2.5 | Pass |
| TC_022 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Same topic name twice in one subject | POST /topics › rejects a duplicate name in the same subject | 409 | Pass |
| TC_023 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Topic with 0 hours | POST /topics › rejects hours of zero | 422 | Pass |
| TC_024 | SID_6 / UC_6 / FT_6 / NFR_1 | Security | Topic under a subject that is not the caller's (`NIL_ID`) | POST /topics › returns 404 when the subject doesn't exist or isn't yours | 404 | Pass |
| TC_025 | SID_6 / UC_6 / FT_6 / NFR_1 | Security | List topics without logging in | GET /topics › rejects a request without a token | 401 | Pass |
| TC_026 | SID_6 / UC_6 / FT_6 | API integration | List topics without `subjectId` | GET /topics › requires subjectId | 422 | Pass |
| TC_027 | SID_6 / UC_6 / FT_6 | API integration | List a subject's topics | GET /topics › lists the subject's topics | 200, exactly 1 topic | Pass |
| TC_028 | SID_6 / UC_6 / FT_6 | API integration | Rename a topic and change its hours | PATCH /topics/:id › edits the name and hours | 200, new name and 3 hours returned | Pass |
| TC_029 | SID_6 / UC_6 / FT_6 | API integration | Edit a topic id that matches nothing | PATCH /topics/:id › returns 404 for an id that matches nothing | 404 | Pass |
| TC_030 | SID_6 / UC_6 / FT_6 | API integration | Archive a topic | PATCH /topics/:id/archived › archives a topic | 200, `is_archived` true | Pass |
| TC_031 | SID_6 / UC_6 / FT_6 / NFR_3 | API integration | Archive with `"yes"` instead of a boolean | PATCH /topics/:id/archived › rejects a value that isn't a boolean | 422 | Pass |

### 4.5 Module `planner`: daily plan

File: `server/src/plans/plans.test.ts`. Setup: "Plans Test Subject" with Topic A (1.5 h) and Topic B (0.25 h). Main plan day: 2020-09-01.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_032 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Read a plan without logging in | GET /plans/:date › rejects a request without a token | 401 | Pass |
| TC_033 | SID_7 / UC_7 / FT_7 | API integration | Read a day with no plan | GET /plans/:date › returns an empty plan for a day with no plan yet | 200, `{ date, items: [], total_estimated_hours: 0 }` | Pass |
| TC_034 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Read 2020-09-31 | GET /plans/:date › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_035 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Read `tomorrow` | GET /plans/:date › rejects a date that isn't YYYY-MM-DD | 422 | Pass |
| TC_036 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Add a plan item without logging in | POST /plans/:date/items › rejects a request without a token | 401 | Pass |
| TC_037 | SID_7 / UC_7 / FT_7 | API integration | Add Topic A to the plan | POST /plans/:date/items › adds a topic with its names and hours | 201, item with topic name, subject name and 1.5 h | Pass |
| TC_038 | SID_7 / UC_7 / FT_7 | API integration | Add Topic B, then read the plan | POST /plans/:date/items › adds a second topic and the day's total sums both | 201; plan lists A then B, total 1.75 h | Pass |
| TC_039 | SID_7 / UC_7 / FT_7 | API integration | Add Topic A again | POST /plans/:date/items › rejects a topic that's already in the plan | 409 | Pass |
| TC_040 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Add a topic that is not the caller's (`NIL_ID`) | POST /plans/:date/items › returns 404 for a topic that doesn't exist or isn't yours, leaving the plan as it was | 404; plan still has 2 items, 1.75 h | Pass |
| TC_041 | SID_7 / UC_7 / FT_7 | API integration | Rejected topic on an unused day | POST /plans/:date/items › a rejected topic on a fresh day creates no plan | 404; no `daily_plans` row exists for that day | Pass |
| TC_042 | SID_7 / UC_7 / FT_7 | API integration | `topic_id` is `not-a-uuid` | POST /plans/:date/items › returns 404 when topic_id isn't a uuid | 404 | Pass |
| TC_043 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Empty body | POST /plans/:date/items › rejects a missing topic_id | 422 | Pass |
| TC_044 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | `topic_id` is a number | POST /plans/:date/items › rejects a topic_id that isn't a string | 422 | Pass |
| TC_045 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Add to 2020-09-31 | POST /plans/:date/items › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_046 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Add to `tomorrow` | POST /plans/:date/items › rejects a date that isn't YYYY-MM-DD | 422 | Pass |
| TC_047 | SID_7 / UC_7 / FT_7 | API integration | Plan on 2020-09-10, read 2020-09-11 | POST /plans/:date/items › keeps plans per day | 201; the next day is still empty | Pass |
| TC_048 | SID_7 / UC_7 / FT_7 / NFR_1 | Security | Remove a plan item without logging in | DELETE /plans/:date/items/:topicId › rejects a request without a token | 401 | Pass |
| TC_049 | SID_7 / UC_7 / FT_7 | API integration | Remove Topic A twice | DELETE /plans/:date/items/:topicId › removes a topic, then 404s when it's removed again | 204; plan has only B, total 0.25 h; second delete 404 | Pass |
| TC_050 | SID_7 / UC_7 / FT_7 | API integration | Remove `not-a-uuid` | DELETE /plans/:date/items/:topicId › returns 404 for a topicId that isn't a uuid | 404 | Pass |
| TC_051 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Remove from 2020-09-31 | DELETE /plans/:date/items/:topicId › rejects a date that doesn't exist on the calendar | 422 | Pass |
| TC_052 | SID_7 / UC_7 / FT_7 / NFR_3 | API integration | Remove from `tomorrow` | DELETE /plans/:date/items/:topicId › rejects a date that isn't YYYY-MM-DD | 422 | Pass |

### 4.6 Module `sessions`: study sessions

File: `server/src/sessions/sessions.test.ts`. Setup: "Sessions Test Subject" with topic "Recursion" (2 h). Sessions on 2021-01-05 (60 min) and 2021-01-20 (30 min).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_053 | SID_8, SID_9 / UC_8 / FT_8 / NFR_1 | Security | Save a session without logging in | POST /sessions › rejects a request without a token | 401 | Pass |
| TC_054 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | Save 09:00–10:00 while sending a fake duration of 99999 s | POST /sessions › creates a session with a server-computed duration, ignoring the client's | 201, `duration_seconds` 3600, correct topic and `local_date` | Pass |
| TC_055 | SID_9, SID_25 / UC_8 / FT_8, FT_18 | API integration | Save without `is_shared` | POST /sessions › defaults is_shared to false when it isn't sent | 201, `is_shared` false, duration 1800 | Pass |
| TC_056 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time equals start time | POST /sessions › rejects a session that ends when it starts | 422 | Pass |
| TC_057 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time before start time | POST /sessions › rejects a session that ends before it starts | 422 | Pass |
| TC_058 | SID_8, SID_9 / UC_8 / FT_8 / NFR_3 | API integration | End time one hour from now | POST /sessions › rejects a session that ends in the future | 422 | Pass |
| TC_059 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `local_date` is `2021-1-5` | POST /sessions › rejects a malformed local_date | 422 | Pass |
| TC_060 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `local_date` is `2021-02-30` | POST /sessions › rejects a local_date that doesn't exist on the calendar | 422 | Pass |
| TC_061 | SID_9 / UC_8 / FT_8 / NFR_3 | API integration | `started_at` is `yesterday morning` | POST /sessions › rejects a started_at that isn't a date | 422 | Pass |
| TC_062 | SID_8, SID_9 / UC_8 / FT_8 / NFR_1 | Security | Topic that is not the caller's (`NIL_ID`) | POST /sessions › returns 404 when the topic doesn't exist or isn't yours | 404 | Pass |
| TC_063 | SID_8, SID_9 / UC_8 / FT_8 | API integration | `topic_id` is `not-a-uuid` | POST /sessions › returns 404 when topic_id isn't a uuid | 404 | Pass |
| TC_064 | SID_10 / UC_9 / FT_9 / NFR_1 | Security | Read history without logging in | GET /sessions › rejects a request without a token | 401 | Pass |
| TC_065 | SID_10 / UC_9 / FT_9 | API integration | Filter by subject | GET /sessions › lists the subject's sessions with topic and subject names, newest first | 200; 2021-01-20 then 2021-01-05; topic and subject names included | Pass |
| TC_066 | SID_10 / UC_9 / FT_9 | API integration | Filter by a subject that matches nothing | GET /sessions › returns nothing for a subjectId that matches nothing | 200, empty list | Pass |
| TC_067 | SID_10 / UC_9 / FT_9 | API integration | `from=2021-01-20` | GET /sessions › from keeps only sessions on or after that day | Only the 2021-01-20 session | Pass |
| TC_068 | SID_10 / UC_9 / FT_9 | API integration | `to=2021-01-05` | GET /sessions › to keeps only sessions on or before that day | Only the 2021-01-05 session | Pass |
| TC_069 | SID_10, SID_28 / UC_9, UC_17 / FT_9, FT_19 | API integration | `from` and `to` for all of January 2021 | GET /sessions › from and to together cover the whole of January | Both sessions returned | Pass |
| TC_070 | SID_10 / UC_9 / FT_9 / NFR_3 | API integration | `from=2021-13-01` | GET /sessions › rejects a from that isn't YYYY-MM-DD | 422 | Pass |
| TC_071 | SID_10 / UC_9 / FT_9 / NFR_3 | API integration | `to=January` | GET /sessions › rejects a to that isn't YYYY-MM-DD | 422 | Pass |
| TC_072 | SID_25 / UC_8 / FT_18 | API integration | Share a session | PATCH /sessions/:id/shared › shares a session | 200, `is_shared` true | Pass |
| TC_073 | SID_25 / UC_8 / FT_18 | API integration | Unshare it | PATCH /sessions/:id/shared › unshares a session | 200, `is_shared` false | Pass |
| TC_074 | SID_25 / UC_8 / FT_18 / NFR_3 | API integration | `is_shared` is the text `"true"` | PATCH /sessions/:id/shared › rejects a value that isn't a boolean | 422 | Pass |
| TC_075 | SID_25 / UC_8 / FT_18 | API integration | Share a session id that matches nothing | PATCH /sessions/:id/shared › returns 404 for an id that matches nothing | 404 | Pass |
| TC_076 | SID_9 / UC_8 / FT_8 | API integration | Delete a mistyped session twice (D24) | DELETE /sessions/:id › deletes a session, then 404s when it's deleted again | 204, then 404 | Pass |

### 4.7 Module `progress`: streak, calendar, estimate vs actual

File: `server/src/progress/progress.test.ts`. Setup: "Progress Test Subject" with Algebra (4 h), Calculus (2.5 h), Statistics (1 h, never studied), plus an archived subject. Study runs: 2020-03-02 to 03-03 (2 days, 3 sessions), 2020-03-10 to 03-12 (3 days), 2020-03-20 (1 day).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_077 | SID_11 / UC_10 / FT_10 / NFR_1 | Security | Read streak without logging in | GET /progress/streak › rejects a request without a token | 401 | Pass |
| TC_078 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-12` (last day of a 3-day run) | GET /progress/streak › counts a run that ends today | current 3, longest 3, studied_today true | Pass |
| TC_079 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-13` (run ended yesterday) | GET /progress/streak › keeps a run that ended yesterday alive | current 3, longest 3, studied_today false | Pass |
| TC_080 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-14` | GET /progress/streak › breaks the streak two days after the run ends | current 0, longest 3 | Pass |
| TC_081 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-20` | GET /progress/streak › current is the latest run while longest is the bigger earlier one | current 1, longest 3, studied_today true | Pass |
| TC_082 | SID_11, SID_12 / UC_10, UC_8 / FT_10 | API integration | `today=2020-03-03` (two sessions that day) | GET /progress/streak › counts two sessions on the same day as one day | current 2, longest 2 | Pass |
| TC_083 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-02` | GET /progress/streak › ignores sessions after today | current 1, longest 1 | Pass |
| TC_084 | SID_11 / UC_10 / FT_10 | API integration | `today=2020-03-01` | GET /progress/streak › returns zeros before any session exists | current 0, longest 0, studied_today false | Pass |
| TC_085 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | No `today` | GET /progress/streak › requires today | 422 | Pass |
| TC_086 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | `today=2020-02-30` | GET /progress/streak › rejects a today that doesn't exist on the calendar | 422 | Pass |
| TC_087 | SID_11 / UC_10 / FT_10 / NFR_3 | API integration | `today=2020-3-12` | GET /progress/streak › rejects a today that isn't YYYY-MM-DD | 422 | Pass |
| TC_088 | SID_16 / UC_10 / FT_10 / NFR_1 | Security | Read calendar without logging in | GET /progress/calendar › rejects a request without a token | 401 | Pass |
| TC_089 | SID_16 / UC_10 / FT_10 | API integration | Calendar for March 2020 | GET /progress/calendar › lists only studied days, ascending, with same-day seconds summed | 6 days in order; 2020-03-03 has 2700 s (two sessions summed) | Pass |
| TC_090 | SID_16 / UC_10 / FT_10 | API integration | `from=2020-03-03&to=2020-03-10` | GET /progress/calendar › includes both from and to | Exactly 03-03 and 03-10 | Pass |
| TC_091 | SID_16 / UC_10 / FT_10 | API integration | `from` = `to` = 2020-03-11 | GET /progress/calendar › returns a single day when from equals to | One day, 2400 s | Pass |
| TC_092 | SID_16 / UC_10 / FT_10 | API integration | All of 2020 (366 days) | GET /progress/calendar › accepts a span of exactly 366 days | 200 | Pass |
| TC_093 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | 2020-01-01 to 2021-01-01 (367 days) | GET /progress/calendar › rejects a span of 367 days | 422 | Pass |
| TC_094 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | `from` after `to` | GET /progress/calendar › rejects from after to | 422 | Pass |
| TC_095 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | No `to` | GET /progress/calendar › rejects a missing to | 422 | Pass |
| TC_096 | SID_16 / UC_10 / FT_10 / NFR_3 | API integration | `from=2020-02-30` | GET /progress/calendar › rejects a from that doesn't exist on the calendar | 422 | Pass |
| TC_097 | SID_13 / UC_11 / FT_11 / NFR_1 | Security | Read topic progress without logging in | GET /progress/topics › rejects a request without a token | 401 | Pass |
| TC_098 | SID_13 / UC_11 / FT_11 | API integration | Estimate vs actual per topic | GET /progress/topics › sums each topic's sessions, 0 for an unstudied one, ordered by subject then topic | Algebra 4 h / 6600 s, Calculus 2.5 h / 4200 s, Statistics 1 h / 0 s, in that order | Pass |
| TC_099 | SID_13, SID_5 / UC_11 / FT_11, FT_5 | API integration | Archive a subject, then read progress | GET /progress/topics › hides topics of an archived subject | Archive gives 200; the subject's topics are gone from the list | Pass |
| TC_100 | SID_13, SID_6 / UC_11 / FT_11, FT_6 | API integration | Archive Calculus, then read progress | GET /progress/topics › hides an archived topic | List is Algebra, Statistics | Pass |

### 4.8 Module `reports`: weekly report

File: `server/src/reports/reports.test.ts`. Setup: subjects "Reports Test A" (studied), "Reports Test B" (never studied), "Reports Test Archived" (studied 2020-06-03, then archived). Sessions on 2020-06-01 (60 + 30 min), 06-07 (15 min), 06-08 (10 min).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_101 | SID_26 / UC_17 / FT_19 / NFR_1 | Security | Weekly report without logging in | GET /reports/weekly › rejects a request without a token | 401 | Pass |
| TC_102 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Week from 2020-06-01 | GET /reports/weekly › totals the seven days from..from+6, excluding the day after | to 2020-06-07, 6600 s, 3 days studied, 4 sessions | Pass |
| TC_103 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Subject balance for that week | GET /reports/weekly › lists subjects by seconds, keeping an unstudied one at 0 and an archived one that was studied | A 6300 s, Archived 300 s, B 0 s, in that order | Pass |
| TC_104 | SID_26 / UC_17 / FT_19 | API integration | Week from 2020-06-02 | GET /reports/weekly › excludes the day before from | to 2020-06-08, 1800 s, 3 days, 3 sessions | Pass |
| TC_105 | SID_26, SID_14 / UC_17, UC_11 / FT_19, FT_11 | API integration | Week from 2020-06-08 | GET /reports/weekly › drops an archived subject with no seconds that week | 600 s; archived subject not listed; A 600 s, B 0 s | Pass |
| TC_106 | SID_26 / UC_17 / FT_19 | API integration | Week from 2020-06-28 | GET /reports/weekly › ends the week in the next month when it crosses one | `to` is 2020-07-04 | Pass |
| TC_107 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | No `from` | GET /reports/weekly › requires from | 422 | Pass |
| TC_108 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | `from=2020-06-31` | GET /reports/weekly › rejects a from that doesn't exist on the calendar | 422 | Pass |
| TC_109 | SID_26 / UC_17 / FT_19 / NFR_3 | API integration | `from=June` | GET /reports/weekly › rejects a from that isn't YYYY-MM-DD | 422 | Pass |

### 4.9 Module `friends`: search, requests, remove

File: `server/src/friends/friends.test.ts`. TC_135 to TC_148 run as two users (Sam and Mika) and are skipped if user 2 is not set.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_110 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Search without logging in | GET /friends/search › rejects a request without a token | 401 | Pass |
| TC_111 | SID_18 / UC_13 / FT_14 | API integration | No search text | GET /friends/search › rejects a missing q | 422 | Pass |
| TC_112 | SID_18 / UC_13 / FT_14 | API integration | `"  a  "` | GET /friends/search › rejects a q shorter than 2 characters after trimming | 422 | Pass |
| TC_113 | SID_18 / UC_13 / FT_14 | API integration | 51 characters | GET /friends/search › rejects a q longer than 50 characters | 422 | Pass |
| TC_114 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Search for your own name | GET /friends/search › never returns the caller, even when searching their own name | 200; caller not in results | Pass |
| TC_115 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Fields in each search result | GET /friends/search › returns only id, name and status for each user (no email) | Each user has exactly `id`, `name`, `status` | Pass |
| TC_116 | SID_18 / UC_13 / FT_14 | API integration | Search `"__"` | GET /friends/search › treats % and _ as plain text, not wildcards | Every result's name contains `"__"` | Pass |
| TC_117 | SID_18, SID_19, SID_20 / UC_13–UC_15 / FT_14–FT_16 / NFR_1 | Security | Friend lists without logging in | GET /friends › rejects a request without a token | 401 | Pass |
| TC_118 | SID_18, SID_19, SID_20 / UC_13–UC_15 / FT_14–FT_16 | API integration | Read friend lists | GET /friends › returns friends, incoming and outgoing lists | 200; three arrays | Pass |
| TC_119 | SID_18 / UC_13 / FT_14 / NFR_1 | Security | Send a request without logging in | POST /friends/requests › rejects a request without a token | 401 | Pass |
| TC_120 | SID_18 / UC_13 / FT_14 | API integration | Request to yourself | POST /friends/requests › rejects a friend request to yourself | 422 | Pass |
| TC_121 | SID_18 / UC_13 / FT_14 | API integration | Request to your own id in uppercase | POST /friends/requests › rejects a friend request to yourself written in uppercase | 422 | Pass |
| TC_122 | SID_18 / UC_13 / FT_14 | API integration | `user_id` is a number | POST /friends/requests › rejects a user_id that isn't a string | 422 | Pass |
| TC_123 | SID_18 / UC_13 / FT_14 | API integration | Empty body | POST /friends/requests › rejects a missing user_id | 422 | Pass |
| TC_124 | SID_18 / UC_13 / FT_14 | API integration | Request to `NIL_ID` | POST /friends/requests › returns 404 when no such user exists | 404 | Pass |
| TC_125 | SID_18 / UC_13 / FT_14 | API integration | `user_id` is `not-a-uuid` | POST /friends/requests › returns 404 when user_id isn't a uuid | 404 | Pass |
| TC_126 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Respond without logging in | PATCH /friends/requests/:id › rejects a request without a token | 401 | Pass |
| TC_127 | SID_19 / UC_14 / FT_15 | API integration | `action: "maybe"` | PATCH /friends/requests/:id › rejects an action other than accept or decline | 422 | Pass |
| TC_128 | SID_19 / UC_14 / FT_15 | API integration | No action | PATCH /friends/requests/:id › rejects a missing action | 422 | Pass |
| TC_129 | SID_19 / UC_14 / FT_15 | API integration | Accept an id that matches nothing | PATCH /friends/requests/:id › returns 404 when accepting an id that matches nothing | 404 | Pass |
| TC_130 | SID_19 / UC_14 / FT_15 | API integration | Decline an id that matches nothing | PATCH /friends/requests/:id › returns 404 when declining an id that matches nothing | 404 | Pass |
| TC_131 | SID_19 / UC_14 / FT_15 | API integration | Id is `not-a-uuid` | PATCH /friends/requests/:id › returns 404 when the id isn't a uuid | 404 | Pass |
| TC_132 | SID_20 / UC_15 / FT_16 / NFR_1 | Security | Remove a friend without logging in | DELETE /friends/:id › rejects a request without a token | 401 | Pass |
| TC_133 | SID_20 / UC_15 / FT_16 | API integration | Remove an id that matches nothing | DELETE /friends/:id › returns 404 for an id that matches nothing | 404 | Pass |
| TC_134 | SID_20 / UC_15 / FT_16 | API integration | Id is `not-a-uuid` | DELETE /friends/:id › returns 404 when the id isn't a uuid | 404 | Pass |
| TC_135 | SID_18 / UC_13 / FT_14 | API integration | Two strangers search each other | friends between two users › search shows null status between strangers | Status `null` | Pass |
| TC_136 | SID_18 / UC_13 / FT_14 | API integration | Sam sends Mika a request | friends between two users › sends a request that shows as outgoing for the sender and incoming for the addressee | 201; outgoing for Sam, incoming for Mika, only `created_at`, `friendship_id`, `name`, `user_id` | Pass |
| TC_137 | SID_18 / UC_13 / FT_14 | API integration | Search after the request | friends between two users › search shows outgoing to the sender and incoming to the addressee | `outgoing` for Sam, `incoming` for Mika | Pass |
| TC_138 | SID_18 / UC_13 / FT_14 | API integration | Sam sends the same request again | friends between two users › rejects a duplicate request in the same direction | 409 | Pass |
| TC_139 | SID_18 / UC_13 / FT_14 | API integration | Mika sends Sam a request back | friends between two users › rejects a duplicate request in the reverse direction | 409 | Pass |
| TC_140 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Sam accepts his own request | friends between two users › the sender can't accept their own request | 404 | Pass |
| TC_141 | SID_19 / UC_14 / FT_15 / NFR_1 | Security | Sam declines his own request | friends between two users › the sender can't decline their own request | 404 | Pass |
| TC_142 | SID_19 / UC_14 / FT_15 | API integration | Mika accepts | friends between two users › the addressee accepts, and both see each other as friends | 200 with `since`; both friend lists contain the friendship; pending lists do not | Pass |
| TC_143 | SID_19 / UC_14 / FT_15 | API integration | Search after accepting | friends between two users › search shows friends to both sides | `friends` for both | Pass |
| TC_144 | SID_19 / UC_14 / FT_15 | API integration | Mika accepts again | friends between two users › an accepted request can't be accepted again | 404 | Pass |
| TC_145 | SID_19 / UC_14 / FT_15 | API integration | Mika declines after accepting | friends between two users › an accepted friendship can't be declined | 404 | Pass |
| TC_146 | SID_20 / UC_15 / FT_16 | API integration | Mika removes Sam, then Sam removes too | friends between two users › either friend can unfriend, then 404s when it's deleted again | 204, then 404; no longer in Sam's friends | Pass |
| TC_147 | SID_19 / UC_14 / FT_15 | API integration | New request, Mika declines | friends between two users › the addressee can decline, which removes the request | 204; gone from both lists; search status back to `null` | Pass |
| TC_148 | SID_18, SID_20 / UC_13, UC_15 / FT_14, FT_16 | API integration | Sam cancels an outgoing request | friends between two users › the sender can cancel an outgoing request | 204; gone from Mika's incoming; a fresh request then gives 201 | Pass |

### 4.10 Module `feed`: friends' feed and reactions

File: `server/src/feed/feed.test.ts`. Setup: Sam has one shared session on 2021-04-05. TC_161 to TC_170 run as two users: Mika has a shared session (2021-04-10) and an unshared one (2021-04-11).

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_149 | SID_21 / UC_16 / FT_13 / NFR_1 | Security | Feed without logging in | GET /feed › rejects a request without a token | 401 | Pass |
| TC_150 | SID_21, SID_23 / UC_16 / FT_13 | API integration | Read the feed | GET /feed › returns a posts array | 200; `posts` is an array | Pass |
| TC_151 | SID_21 / UC_16 / FT_13 / NFR_1 | Security | Own shared session in own feed | GET /feed › never shows the caller their own sessions, even shared ones | No post has the caller's id | Pass |
| TC_152 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | React without logging in | PUT /feed/:sessionId/reaction › rejects a request without a token | 401 | Pass |
| TC_153 | SID_24 / UC_16 / FT_13 / NFR_3 | API integration | Reaction type `love` | PUT /feed/:sessionId/reaction › rejects a type outside fire, clap and heart | 422 | Pass |
| TC_154 | SID_24 / UC_16 / FT_13 | API integration | No type | PUT /feed/:sessionId/reaction › rejects a missing type | 422 | Pass |
| TC_155 | SID_24 / UC_16 / FT_13 | API integration | React to `NIL_ID` | PUT /feed/:sessionId/reaction › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_156 | SID_24 / UC_16 / FT_13 | API integration | Session id `not-a-uuid` | PUT /feed/:sessionId/reaction › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_157 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | React to your own shared session | PUT /feed/:sessionId/reaction › a user can't react to their own shared session | 404 | Pass |
| TC_158 | SID_24 / UC_16 / FT_13 / NFR_1 | Security | Remove a reaction without logging in | DELETE /feed/:sessionId/reaction › rejects a request without a token | 401 | Pass |
| TC_159 | SID_24 / UC_16 / FT_13 | API integration | Remove a reaction you never made | DELETE /feed/:sessionId/reaction › returns 404 when the caller has no reaction there | 404 | Pass |
| TC_160 | SID_24 / UC_16 / FT_13 | API integration | Session id `not-a-uuid` | DELETE /feed/:sessionId/reaction › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_161 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Mika is a stranger to Sam | feed between two users › a non-friend's shared session is hidden and can't be reacted to | Post not in Sam's feed; reacting gives 404 | Pass |
| TC_162 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Request sent, not accepted yet | feed between two users › a pending request doesn't reveal the other user's posts | Post still hidden; reacting gives 404 | Pass |
| TC_163 | SID_21, SID_23, SID_25 / UC_16, UC_8 / FT_13, FT_18 / NFR_1 | Security | Mika accepts | feed between two users › after acceptance the feed shows the friend's shared session only | Shared post shown; unshared post and Sam's own post not shown | Pass |
| TC_164 | SID_21, SID_23 / UC_16 / FT_13 / NFR_1 | Security | Fields of a feed post | feed between two users › a post has exactly the contract's fields, with zero reactions to start | Exactly the 11 listed keys, including `proof_url` (no `ended_at`, `proof_image_path`, `is_shared`); counts 0; `my_reaction` null | Pass |
| TC_165 | SID_21, SID_23 / UC_16 / FT_13 | API integration | Mika's feed | feed between two users › friendship works in both directions: the addressee sees the requester's shared session | Mika sees Sam's shared post, not her own | Pass |
| TC_166 | SID_24 / UC_16 / FT_13 | API integration | Sam reacts fire | feed between two users › reacting fire sets my_reaction and the fire count | 200; `my_reaction` fire; counts fire 1, clap 0, heart 0 | Pass |
| TC_167 | SID_24 / UC_16 / FT_13 | API integration | Sam changes to heart | feed between two users › reacting again replaces the reaction instead of adding a second | 200; counts fire 0, heart 1 | Pass |
| TC_168 | SID_24, SID_25 / UC_16, UC_8 / FT_13, FT_18 / NFR_1 | Security | React to Mika's unshared session | feed between two users › a friend's unshared session can't be reacted to | 404 | Pass |
| TC_169 | SID_24 / UC_16 / FT_13 | API integration | Sam removes his reaction twice | feed between two users › removing a reaction clears it, then 404s when removed again | 204; counts back to 0; second remove 404 | Pass |
| TC_170 | SID_20, SID_21 / UC_15, UC_16 / FT_16, FT_13 / NFR_1 | Security | Sam removes Mika as a friend | feed between two users › after unfriending, the posts vanish and reacting gives 404 | 204; post gone; reacting gives 404 | Pass |

---

## 5. Proof photo and estimation trend test cases

These tests were added on 2026-12-02 with the proof photo feature (`db/003_proof_photos.sql`, `server/src/lib/storage.ts`) and the estimation trend endpoint. They have not run yet. They need `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`. The two-user blocks are skipped if user 2 is not set.

### 5.1 Proof photo (SID_22 / UC_8 / FT_17)

File: `server/src/sessions/proof.test.ts`. Setup: "Proof Test Subject" with "Proof Topic" (2 h) and two unshared sessions in July 2021. Uploads use a real 1x1 PNG and go to Storage the same way the browser does (ask the server for a slot, then upload with the slot's token). Every uploaded file is removed at the end. The two-user block reuses the Sam–Mika friendship if the seed made one, and otherwise creates and deletes its own.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_171 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Ask for an upload slot without logging in | POST /sessions/:id/proof-upload › rejects a request without a token | 401 | Pass |
| TC_172 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | `content_type` `image/gif` | POST /sessions/:id/proof-upload › rejects a content_type that isn't jpeg, png or webp | 422 with a message | Pass |
| TC_173 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | No `content_type` | POST /sessions/:id/proof-upload › rejects a missing content_type | 422 | Pass |
| TC_174 | SID_22 / UC_8 / FT_17 | API integration | Slot for a session id that matches nothing (`NIL_ID`) | POST /sessions/:id/proof-upload › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_175 | SID_22 / UC_8 / FT_17 | API integration | Session id `not-a-uuid` | POST /sessions/:id/proof-upload › returns 404 when the session id isn't a uuid | 404 | Pass |
| TC_176 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Attach a photo without logging in | PUT /sessions/:id/proof path checks › rejects a request without a token | 401 | Pass |
| TC_177 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | Empty body | PUT /sessions/:id/proof path checks › rejects a missing path | 422 | Pass |
| TC_178 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path in another user's folder | PUT /sessions/:id/proof path checks › rejects a path in another user's folder | 422 | Pass |
| TC_179 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path in the folder of another of the caller's sessions | PUT /sessions/:id/proof path checks › rejects a path in another session's folder | 422 | Pass |
| TC_180 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Path with `../` | PUT /sessions/:id/proof path checks › rejects a path that climbs out with ../ | 422 | Pass |
| TC_181 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File name is an uppercase uuid | PUT /sessions/:id/proof path checks › rejects an uppercase file name | 422 | Pass |
| TC_182 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File name `photo.png` | PUT /sessions/:id/proof path checks › rejects a file name that isn't a uuid | 422 | Pass |
| TC_183 | SID_22 / UC_8 / FT_17 / NFR_3 | API integration | File ends in `.gif` | PUT /sessions/:id/proof path checks › rejects an extension outside jpg, png and webp | 422 | Pass |
| TC_184 | SID_22 / UC_8 / FT_17 | API integration | Attach to `NIL_ID` | PUT /sessions/:id/proof path checks › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_185 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Remove a photo without logging in | DELETE /sessions/:id/proof without storage › rejects a request without a token | 401 | Pass |
| TC_186 | SID_22 / UC_8 / FT_17 | API integration | Remove from `NIL_ID` | DELETE /sessions/:id/proof without storage › returns 404 for a session that doesn't exist | 404 | Pass |
| TC_187 | SID_22, SID_8 / UC_8 / FT_17, FT_8 / NFR_1 | Security | Save a new session | proof photos in storage › a new session starts with proof_url null and never exposes the raw path | `proof_url` null; no `proof_image_path` field | Pass |
| TC_188 | SID_22 / UC_8 / FT_17 | API integration | Ask for a PNG slot | proof photos in storage › gives an upload slot inside the caller's folder for this session | 201; path `<callerId>/<sessionId>/<uuid>.png`; a non-empty token | Pass |
| TC_189 | SID_22 / UC_8 / FT_17 | API integration | Ask for JPEG and WebP slots | proof photos in storage › names jpeg uploads .jpg and webp uploads .webp | 201 both; paths end in `.jpg` and `.webp` | Pass |
| TC_190 | SID_22 / UC_8 / FT_17 | API integration | Ask for a slot, then read the session | proof photos in storage › asking for a slot writes nothing to the session | `proof_url` still null | Pass |
| TC_191 | SID_22 / UC_8 / FT_17 | API integration | Correct path, never uploaded | proof photos in storage › rejects a well-formed path that was never uploaded | 422 "Upload the photo first" | Pass |
| TC_192 | SID_22 / UC_8 / FT_17 | API integration | Path of a slot the server gave out, nothing uploaded | proof photos in storage › rejects a slot the server handed out but nobody uploaded to | 422 | Pass |
| TC_193 | SID_22 / UC_8 / FT_17 | API integration | Upload, then attach | proof photos in storage › attaches an uploaded photo and returns a signed https proof_url | 200; `proof_url` starts with `https://`; no `proof_image_path` | Pass |
| TC_194 | SID_22 / UC_8 / FT_17 | API integration | Open the signed link | proof photos in storage › the signed proof_url actually serves the image | 200; bytes equal the uploaded PNG | Pass |
| TC_195 | SID_22, SID_10 / UC_8, UC_9 / FT_17, FT_9 / NFR_1 | Security | History after attaching | proof photos in storage › GET /sessions shows the photo on that session only | Link on that session; the other session has null; no row has `proof_image_path` | Pass |
| TC_196 | SID_22, SID_25 / UC_8 / FT_17, FT_18 | API integration | Change sharing on a session with a photo | proof photos in storage › PATCH /sessions/:id/shared keeps returning the signed proof_url | 200 with `proof_url` | Pass |
| TC_197 | SID_22 / UC_8 / FT_17 | API integration | Upload and attach a second photo | proof photos in storage › replacing the photo swaps the link and removes the old object | 200; new link differs; the session's folder holds only the new file | Pass |
| TC_198 | SID_22 / UC_8 / FT_17 | API integration | Remove the photo | proof photos in storage › removing the photo clears proof_url and deletes the object | 204; `proof_url` null; folder empty | Pass |
| TC_199 | SID_22 / UC_8 / FT_17 | API integration | Remove it again | proof photos in storage › removing a photo that's already gone still returns 204 | 204 | Pass |
| TC_200 | SID_22, SID_9 / UC_8 / FT_17, FT_8 | API integration | Delete a session that has a photo | proof photos in storage › deleting the session also deletes its photo object | 204; the session's folder is empty | Pass |
| TC_201 | SID_22, SID_21, SID_23 / UC_16 / FT_17, FT_13 | API integration | Mika reads her feed | proof photos between two users › a friend sees the photo on a shared post | Post has an `https://` `proof_url`; no `proof_image_path` | Pass |
| TC_202 | SID_22, SID_25 / UC_16, UC_8 / FT_17, FT_18 / NFR_1 | Security | Unshared session with a photo | proof photos between two users › an unshared session's photo never reaches the feed | The feed response never contains that session's id (so no link to its photo) | Pass |
| TC_203 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika asks for a slot on Sam's session | proof photos between two users › another user can't ask for an upload slot on your session | 404 | Pass |
| TC_204 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika attaches a photo to Sam's session | proof photos between two users › another user can't attach a photo to your session | 404 | Pass |
| TC_205 | SID_22 / UC_8 / FT_17 / NFR_1 | Security | Mika removes Sam's photo | proof photos between two users › another user can't remove your photo | 404; Sam's photo is still in the folder | Pass |

### 5.2 Estimation trend (SID_27 / UC_17 / FT_19)

File: `server/src/reports/trend.test.ts`. Setup: "Trend Test A" with four topics made in order (First 2 h, Archived Topic 1.5 h, Unstarted 3 h, Last 1.25 h), "Trend Test B" (one topic), an archived subject that was studied, and a subject that was never studied. Sessions in October 2021. Because Sam has seed data, the tests look only at the ids they create.

| ID | Links | Type | Description | Test | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_206 | SID_27 / UC_17 / FT_19 / NFR_1 | Security | Trend without logging in | GET /reports/estimation-trend › rejects a request without a token | 401 | Pass |
| TC_207 | SID_27 / UC_17 / FT_19 | API integration | Shape of one subject | GET /reports/estimation-trend › returns each subject with exactly the contract's fields | Subject id and name, and topics with `topic_id`, `topic_name`, `created_at`, `is_archived`, `estimated_seconds` 3600, `actual_seconds` 1200 | Pass |
| TC_208 | SID_27 / UC_17 / FT_19 | API integration | Topics of Trend Test A | GET /reports/estimation-trend › lists studied topics oldest first, including an archived one, with estimate and actual in seconds | First 7200 / 9000 s, Archived Topic 5400 / 1800 s (`is_archived` true), Last 4500 / 2700 s, in that order | Pass |
| TC_209 | SID_27 / UC_17 / FT_19 | API integration | Order of `created_at` | GET /reports/estimation-trend › created_at increases along the topic list | Times are in ascending order | Pass |
| TC_210 | SID_27 / UC_17 / FT_19 | API integration | A topic with no sessions | GET /reports/estimation-trend › leaves out topics that were never studied | Not listed; every listed topic has `actual_seconds` above 0 | Pass |
| TC_211 | SID_27 / UC_17 / FT_19 | API integration | An archived subject with sessions | GET /reports/estimation-trend › leaves out an archived subject even though it was studied | Neither the subject nor its topic appears | Pass |
| TC_212 | SID_27 / UC_17 / FT_19 | API integration | A subject with no studied topics | GET /reports/estimation-trend › leaves out a subject with no studied topics | Not listed | Pass |
| TC_213 | SID_27 / UC_17 / FT_19 | API integration | Order of subjects | GET /reports/estimation-trend › orders subjects by name | Trend Test A comes before Trend Test B | Pass |
| TC_214 | SID_27 / UC_17 / FT_19 / NFR_1 | Security | Mika has a studied topic; Sam reads his trend | estimation trend between two users › never shows another user's subjects or topics | Mika's subject and topic ids never appear | Pass |

---

## 6. Manual UI test cases

Run each case on a phone-sized window (about 390 px wide) and a laptop-sized window. Run `npm run seed` first. Accounts are described in `SAMPLE-LOGINS.md`; the seeded numbers are in `TEST-DATASETS.md`.

| ID | Links | Screen | Account | Steps | Expected result | Status |
|---|---|---|---|---|---|---|
| TC_215 | SID_1 / UC_1 / FT_1 | Sign up | New email (not a sample account) | 1. Open `/signup`. 2. Enter a name, an email and a password of at least 8 characters. 3. Submit. 4. Try again with a 7-character password. | Account is created and a profile with that name exists (D7: email confirmation is off during development). The short password is refused by the form. | Not run yet |
| TC_216 | SID_2 / UC_2 / FT_2 | Log in | Sam | 1. Open `/login`, log in. 2. Close the tab, open the site again. 3. Log in with a wrong password. | Lands on Today. After reopening, still logged in (no login page). Wrong password shows an error and stays on Login. | Not run yet |
| TC_217 | SID_3 / UC_3 / FT_3 | Profile → Log out | Sam | 1. Open Profile. 2. Press Log out. 3. Type `/today` in the address bar. | Returns to the public page. `/today` redirects to Login. | Not run yet |
| TC_218 | SID_4 / UC_4 / FT_4 | Forgot / reset password | An account whose inbox you can open | 1. On Login, choose "Forgot password". 2. Enter the email. 3. Open the link in the email. 4. Set a new password (8+ characters). 5. Log in with it. | A reset email arrives; the link opens `/reset-password`; the new password works and the old one does not. | Not run yet |
| TC_219 | SID_7, SID_8, SID_9, SID_11, SID_12, SID_15, SID_17, SID_22, SID_25 / UC_7, UC_8, UC_10, UC_12 / FT_7, FT_8, FT_10, FT_12, FT_17, FT_18, FT_20 / NFR_2, NFR_3 | Today | Sam, then Ari | 1. Check the streak badge and week strip. 2. Check today's plan; add and remove a topic. 3. Start the stopwatch on a plan topic, stop after a minute, turn on "share", save. 4. Add the optional proof photo. 5. Run a Pomodoro focus block with focus audio on. 6. Add a manual session for earlier today; try an end time before the start and one in the future. 7. Log in as Ari and open Today. | Streak shows 6 (longest 9), then today counts as studied after the first save. Plan total updates. Saving takes 3 taps or fewer from a plan topic (NFR_2). Pomodoro shows a 25-min focus and 5-min break; audio plays and stops. Invalid manual times are refused with a message. Ari sees the "No topics yet" empty state. | Not run yet |
| TC_220 | SID_5, SID_6 / UC_5, UC_6 / FT_5, FT_6 / NFR_3 | Subjects and a subject's Topics | Sam, then Ari | 1. Add a subject; add one with a name that already exists. 2. Rename it. 3. Archive it, find it under Archived, unarchive it. 4. Open CMSC 128; add a topic with 1.5 h; try 0 h. 5. Edit and archive a topic. 6. Log in as Ari and open Subjects. | Duplicate name and 0 h are refused with a message. Archived items move to the Archived section and come back. Topic rows show estimate vs actual (Math 55: Limits and Continuity "Over by 1h 30m", Partial Derivatives "On target", Multiple Integrals "Not started"). Ari sees "No subjects yet". | Not run yet |
| TC_221 | SID_13, SID_14 / UC_11 / FT_11 | Insights → Analytics | Sam, then Ari | 1. Open Insights (Analytics tab). 2. Read this week's totals and subject balance. 3. Read the estimate vs actual list. 4. Log in as Ari. | Weekly totals and per-subject time match the History tab. Labels follow D38 (Not started · On target · Over by X · In progress). Archived subjects are not listed. Ari sees empty states. | Not run yet |
| TC_222 | SID_10, SID_22, SID_28 / UC_9, UC_8, UC_17 / FT_9, FT_17, FT_19 | Insights → History | Sam | 1. Open the History tab. 2. Filter by subject, then by a date range. 3. Add a photo to a session, replace it, remove it. 4. Delete a session. 5. Export to CSV. | Lists newest first and filters correctly. Photo thumbnail appears, changes, and goes away (Remove asks to confirm). Deleted session disappears and totals update. CSV opens in a spreadsheet with one row per session. | Not run yet |
| TC_223 | SID_14, SID_26, SID_27, SID_28 / UC_17, UC_11 / FT_19, FT_11 | Insights → Reports | Sam, then Ari | 1. Open the Reports tab. 2. Step to the previous week and back. 3. Export the weekly report. 4. Read the "Estimation trend" section for CMSC 128 and Math 55. 5. Log in as Ari. | Weekly totals, days studied and subject balance shown for each week; export downloads a file. Trend shows one mark per studied topic in creation order, a 1x "on estimate" line, a text list for screen readers, and a one-line summary. Ari sees "No trend yet". | Not run yet |
| TC_224 | SID_18–SID_25 / UC_13–UC_16 / FT_13–FT_18 / NFR_1 | Socials | Sam, Mika, Ari | 1. As Sam: see Ari's incoming request; accept it (or decline). 2. Search "Mika"; check that no email is shown. 3. Read the feed: Mika's shared sessions with reactions; react, change, remove a reaction; view a proof photo. 4. As Mika: check Sam's shared sessions appear and his unshared ones do not. 5. As Sam: remove a friend, then check the feed. 6. As Ari (before step 1): see the outgoing request and an empty feed. | Requests move between Incoming, Outgoing and Friends. Search shows names only. Feed shows only friends' shared sessions; reactions update counts. After removal the friend's posts vanish. Ari's empty states read "No friends yet" / "No shared sessions yet". | Not run yet |
| TC_225 | SID_11, SID_16, SID_3 / UC_10, UC_3 / FT_10, FT_3 | Profile | Sam, then Ari | 1. Open Profile. 2. Read the current and longest streak cards. 3. Move through the month calendar. 4. Log in as Ari. | Sam: current 6, longest 9; studied days are marked on the calendar (gap days are not). Ari: zeros and an empty calendar. | Not run yet |

After TC_224, run `npm run seed` again to restore the Sam–Mika friendship and Ari's pending request.

---

## 7. Coverage by user story

| Story | Automated test cases | Manual |
|---|---|---|
| SID_1 Register | (Supabase Auth; no server code) | TC_215 |
| SID_2 Stay logged in | Token check: every "without a token" case | TC_216 |
| SID_3 Log out | (Supabase Auth; no server code) | TC_217, TC_225 |
| SID_4 Reset password | (Supabase Auth; no server code) | TC_218 |
| SID_5 Subjects | TC_002–TC_005, TC_019–TC_020, TC_099 | TC_220 |
| SID_6 Topics | TC_002–TC_011, TC_021–TC_031, TC_100 | TC_220 |
| SID_7 Daily plan | TC_032–TC_052 | TC_219 |
| SID_8 Timer | TC_017–TC_018, TC_053–TC_058, TC_062–TC_063 | TC_219 |
| SID_9 Manual entry | TC_012–TC_018, TC_053–TC_063, TC_076 | TC_219 |
| SID_10 History | TC_012–TC_016, TC_064–TC_071, TC_195 | TC_222 |
| SID_11 Streak | TC_077–TC_087 | TC_219, TC_225 |
| SID_12 Streak continues | TC_078–TC_080, TC_082 | TC_219 |
| SID_13 Estimate vs actual | TC_097–TC_100 | TC_221 |
| SID_14 Weekly totals, balance | TC_102, TC_103, TC_105 | TC_221, TC_223 |
| SID_15 Pomodoro | (client only) | TC_219 |
| SID_16 Calendar | TC_088–TC_096 | TC_225 |
| SID_17 Focus audio | (client only) | TC_219 |
| SID_18 Search, send request | TC_110–TC_125, TC_135–TC_139, TC_148 | TC_224 |
| SID_19 Accept / decline | TC_126–TC_131, TC_140–TC_145, TC_147 | TC_224 |
| SID_20 Remove friend | TC_132–TC_134, TC_146, TC_148, TC_170 | TC_224 |
| SID_21 Feed | TC_149–TC_151, TC_161–TC_165, TC_170, TC_201–TC_202 | TC_224 |
| SID_22 Proof photo | TC_171–TC_205 | TC_219, TC_222, TC_224 |
| SID_23 View friends' sessions | TC_150, TC_161–TC_165 | TC_224 |
| SID_24 Reactions | TC_152–TC_160, TC_166–TC_169 | TC_224 |
| SID_25 Share control | TC_055, TC_072–TC_075, TC_163, TC_168, TC_196, TC_202 | TC_219, TC_224 |
| SID_26 Weekly report | TC_101–TC_109 | TC_223 |
| SID_27 Estimation trend | TC_206–TC_214 | TC_223 |
| SID_28 Export | TC_069 (export reads `GET /sessions`, D34) | TC_222, TC_223 |

**Gaps in automated coverage (known).**

- Creating, renaming and archiving a subject (POST /subjects, PATCH /subjects/:id, PATCH /subjects/:id/archived) have no test of their own. Archive is exercised in the setup of TC_099 and the reports file, and the name rules are covered by the unit tests TC_002–TC_005. These are covered by hand in TC_220.
- Register, log in, log out and reset password are handled by Supabase Auth in the browser, so they are tested by hand only (TC_215–TC_218).
- Pomodoro, focus audio and CSV export run only in the browser and are tested by hand.
