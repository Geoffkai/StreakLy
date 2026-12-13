# StreakLy Sample Logins (Checklist C)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Version / date** | Draft, 2026-12-02 |
| **Related docs** | `TEST-SPECIFICATION.md` (test case IDs), `TEST-DATASETS.md` (what each account contains) |

Three demo accounts cover every test case. Each has a different role, so together they show full screens, the friends features from both sides, and every empty state.

**Credentials are not written in this repository.** They live in `server/.env`, which is not committed. The email and password for each account are given in the submission form.

Before testing, run the seed once so the accounts hold the data described below:

```bash
cd server
npm run seed
```

The seed's dates are relative to the day it runs. Run it on the day of testing (see `TEST-DATASETS.md`, section 2).

---

## 1. Accounts

### Sam Reyes: main user with full data

| | |
|---|---|
| **Role** | A student who has used StreakLy for about 5 weeks |
| **Email / password** | Provided in the submission form |
| **Env variables** | `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` |
| **What is there** | 5 subjects (1 archived), 14 topics (1 archived), sessions over ~6 weeks, a 6-day current streak and a 9-day longest streak, a plan for today, shared sessions with reactions, friend: Mika Santos, incoming request from Ari Cruz |
| **Profile page** | Full stats: current streak 6, longest 9, all-time "25h 30m" over 29 sessions, 4 subjects (the archived one is not counted), 1 friend (Ari's pending request is not counted). Name can be edited (TC_270); `npm run seed` restores "Sam Reyes" |
| **Use it for** | Every screen with data: Today, Subjects, Topics, Insights (all three tabs), Socials, Profile |

### Mika Santos: friend who shares sessions

| | |
|---|---|
| **Role** | Sam's friend. Shares every session, reacts to Sam's posts |
| **Email / password** | Provided in the submission form |
| **Env variables** | `TEST_USER2_EMAIL`, `TEST_USER2_PASSWORD` |
| **What is there** | 2 subjects, 3 topics, 8 sessions (all shared), a 4-day streak, friendship with Sam, reactions to Sam's shared sessions |
| **Profile page** | Current streak 4, all-time "7h 05m" over 8 sessions, 2 subjects, 1 friend. On Sam's Socials, Mika shows a "4-day streak" chip (TC_273) |
| **Use it for** | Seeing the feed from the other side: Sam's shared sessions appear, his unshared ones do not. Two-user friends and feed tests |

### Ari Cruz: new user

| | |
|---|---|
| **Role** | A student who has just signed up |
| **Email / password** | Provided in the submission form |
| **Env variables** | `TEST_USER3_EMAIL`, `TEST_USER3_PASSWORD` |
| **What is there** | No subjects, topics, sessions or friends. One pending friend request from Ari to Sam |
| **Profile page** | Zero stats: streaks 0, "0m" studied, 0 sessions, 0 subjects, 0 friends, empty calendar |
| **Use it for** | Every empty state ("No subjects yet", "No topics yet", "No sessions yet", "No trend yet", "No friends yet", "No shared sessions yet"). The outgoing side of a pending request; Sam sees it as incoming and can accept or decline it |

The seed creates and resets Ari (`server/src/scripts/seed.ts`). If `TEST_USER3_EMAIL` is not set, the seed prints a note and skips Ari.

**Streak demo (optional).** `npm run streak -- 100` (run in `server/`, after one seed) gives Ari a streak of any number of days from 0 to 800, to show the streak milestones. It adds one subject, "Streak demo", with a topic "Daily review" and one 25-minute session per day, ending yesterday, so logging a session today makes the streak one longer. Each run replaces the last one, and `npm run streak -- 0` removes it. It needs `TEST_USER3_EMAIL` and an existing Ari profile, and it stops if Ari is the same account as Sam or Mika. **While it is in place, Ari is not the empty account described above** (the empty states, TC_263 step 7 and the profile zeros do not apply). The next `npm run seed` wipes it and makes Ari empty again.

To test sign-up (TC_259), use a new email address, not one of these accounts.

**Never delete Sam, Mika or Ari.** Test "Delete account" (TC_272) and "Change password" (TC_271) only on an account you have just signed up for that purpose. Deleting a demo account removes it and all its data for good; the seed can recreate only Ari. The automated delete tests already follow this rule: they create and delete their own throwaway account.

---

## 2. Test cases covered by each account

Test case IDs are from `TEST-SPECIFICATION.md`.

### Automated tests

| Account | Test cases | How it is used |
|---|---|---|
| Sam Reyes | TC_021–TC_258 (every API test logs in as test user 1) | Each test file creates its own temporary subjects in Sam's account (names like "Sessions Test Subject") and deletes them at the end. Test data uses dates in 2020–2022, so it does not mix with the seed data. The profile tests rename Sam and restore the name; the delete tests (TC_037–TC_046) run on a throwaway account, not on Sam |
| Mika Santos | TC_173–TC_187 (friends between two users), TC_204–TC_214 (feed between two users), TC_245–TC_249 (proof photos between two users), TC_258 (estimation trend between two users), TC_120 (streaks for two users in one call) | Logs in as test user 2. These tests are skipped if `TEST_USER2_EMAIL` is not set |
| Ari Cruz | None | Ari is for manual testing only |

The unit tests (TC_002–TC_020) and the health check (TC_001) do not log in at all.

**After `npm test`, run `npm run seed` again.** The two-user tests delete the friendship between Sam and Mika when they finish.

### Manual UI tests

| Test case | Screen | Sam | Mika | Ari |
|---|---|---|---|---|
| TC_259 | Sign up | | | |
| TC_260 | Log in, stay logged in | Yes | | |
| TC_261 | Log out | Yes | | |
| TC_262 | Reset password | (needs an inbox you can open) | | |
| TC_263 | Today | Yes | | Yes (empty state) |
| TC_264 | Subjects and Topics | Yes | | Yes (empty state) |
| TC_265 | Insights → Analytics | Yes | | Yes (empty state) |
| TC_266 | Insights → History | Yes | | |
| TC_267 | Insights → Reports | Yes | | Yes (empty state) |
| TC_268 | Socials | Yes | Yes | Yes (pending request, empty feed) |
| TC_269 | Profile | Yes (full stats) | | Yes (zero stats, empty calendar) |
| TC_270 | Profile → edit name | Yes (re-seed after) | | |
| TC_271 | Profile → change password | | | |
| TC_272 | Profile → delete account | | | |
| TC_273 | Socials → friends' streak | Yes | | Yes (pending request, no streak) |
| TC_274 | Phone layout 320/360/390 px | Yes | | |

TC_259, TC_271 and TC_272 use a new account made for the test, never a demo account. TC_262 sends a real email, so it needs an account whose inbox the tester can open. The sample accounts may use addresses that cannot receive mail; if so, run TC_262 with the account made in TC_259.

---

## 3. Suggested order for a grader

1. Log in as **Ari**. Visit every tab to see the empty states. On Socials, see the pending request to Sam. Log out.
2. Log in as **Sam**. Check Today (streak 6, plan for today), Subjects and Topics, the three Insights tabs, Profile (longest streak 9, calendar). On Socials, see Ari's incoming request and Mika's shared sessions with reactions.
3. Log in as **Mika** in a second browser or private window. Check that Sam's shared sessions appear in the feed and his unshared ones do not. React to one.
4. When done, run `npm run seed` to reset the accounts.
