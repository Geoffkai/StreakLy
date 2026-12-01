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
| **What is there** | 5 subjects (1 archived), 14 topics (1 archived), sessions over ~6 weeks, a 6-day current streak and a 9-day longest streak, a plan for today, shared sessions with reactions, friend: Mika Santos, incoming request from Ari Cruz (being added) |
| **Use it for** | Every screen with data: Today, Subjects, Topics, Insights (all three tabs), Socials, Profile |

### Mika Santos: friend who shares sessions

| | |
|---|---|
| **Role** | Sam's friend. Shares every session, reacts to Sam's posts |
| **Email / password** | Provided in the submission form |
| **Env variables** | `TEST_USER2_EMAIL`, `TEST_USER2_PASSWORD` |
| **What is there** | 2 subjects, 3 topics, 8 sessions (all shared), a 4-day streak, friendship with Sam, reactions to Sam's shared sessions |
| **Use it for** | Seeing the feed from the other side: Sam's shared sessions appear, his unshared ones do not. Two-user friends and feed tests |

### Ari Cruz: new user (being added)

| | |
|---|---|
| **Role** | A student who has just signed up |
| **Email / password** | Provided in the submission form |
| **Env variables** | `TEST_USER3_EMAIL`, `TEST_USER3_PASSWORD` |
| **What is there** | No subjects, topics, sessions or friends. One pending friend request from Ari to Sam |
| **Use it for** | Every empty state ("No subjects yet", "No topics yet", "No sessions yet", "No trend yet", "No friends yet", "No shared sessions yet"). The outgoing side of a pending request; Sam sees it as incoming and can accept or decline it |

The Ari account is being added to `server/src/scripts/seed.ts` on 2026-12-02. If `TEST_USER3_EMAIL` is not set, the seed prints a note and skips Ari.

To test sign-up (TC_215), use a new email address, not one of these accounts.

---

## 2. Test cases covered by each account

Test case IDs are from `TEST-SPECIFICATION.md`.

### Automated tests

| Account | Test cases | How it is used |
|---|---|---|
| Sam Reyes | TC_001–TC_214 (every API test logs in as test user 1) | Each test file creates its own temporary subjects in Sam's account (names like "Sessions Test Subject") and deletes them at the end. Test data uses dates in 2020–2021, so it does not mix with the seed data |
| Mika Santos | TC_135–TC_148 (friends between two users), TC_161–TC_170 (feed between two users), TC_201–TC_205 (proof photos between two users), TC_214 (estimation trend between two users) | Logs in as test user 2. These tests are skipped if `TEST_USER2_EMAIL` is not set |
| Ari Cruz | None | Ari is for manual testing only |

The unit tests (TC_002–TC_018) do not log in at all.

**After `npm test`, run `npm run seed` again.** The two-user tests delete the friendship between Sam and Mika when they finish.

### Manual UI tests

| Test case | Screen | Sam | Mika | Ari |
|---|---|---|---|---|
| TC_215 | Sign up | | | |
| TC_216 | Log in, stay logged in | Yes | | |
| TC_217 | Log out | Yes | | |
| TC_218 | Reset password | (needs an inbox you can open) | | |
| TC_219 | Today | Yes | | Yes (empty state) |
| TC_220 | Subjects and Topics | Yes | | Yes (empty state) |
| TC_221 | Insights → Analytics | Yes | | Yes (empty state) |
| TC_222 | Insights → History | Yes | | |
| TC_223 | Insights → Reports | Yes | | Yes (empty state) |
| TC_224 | Socials | Yes | Yes | Yes (pending request, empty feed) |
| TC_225 | Profile | Yes | | Yes (zeros, empty calendar) |

TC_215 uses a new email. TC_218 sends a real email, so it needs an account whose inbox the tester can open. The sample accounts may use addresses that cannot receive mail; if so, run TC_218 with the account made in TC_215.

---

## 3. Suggested order for a grader

1. Log in as **Ari**. Visit every tab to see the empty states. On Socials, see the pending request to Sam. Log out.
2. Log in as **Sam**. Check Today (streak 6, plan for today), Subjects and Topics, the three Insights tabs, Profile (longest streak 9, calendar). On Socials, see Ari's incoming request and Mika's shared sessions with reactions.
3. Log in as **Mika** in a second browser or private window. Check that Sam's shared sessions appear in the feed and his unshared ones do not. React to one.
4. When done, run `npm run seed` to reset the accounts.
