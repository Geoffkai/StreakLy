# StreakLy Demo Script (Checklist F)

| | |
|---|---|
| **Project** | StreakLy, CMSC 128 |
| **Version / date** | Draft, 2026-12-02 |
| **Status** | Draft. Videos not recorded yet |
| **Related docs** | `SAMPLE-LOGINS.md` (accounts), `TEST-DATASETS.md` (seed numbers), `TEST-SPECIFICATION.md` section 6 (TC_259 to TC_274), `docs/requirements.md` (SID, UC, FT, GS) |

This is a shot-by-shot script for the demo videos. There are two options:

- **Option A: one combined walkthrough**, about 9 to 10 minutes (section 3). Use it if the course needs only one video.
- **Option B: six short videos**, one per storyboard group GS_1 to GS_6 (section 4). About 15 to 16 minutes in all.

Both options use the same shots. The combined video reuses shots from the short videos, so you can also record Option B and cut Option A from it.

The accounts are **Sam**, **Mika** and **Ari**. Their emails and passwords are not in this file: see `SAMPLE-LOGINS.md`.

---

## 1. Before you record

Do these on the recording day, in this order.

- [ ] **Seed the data the same day.** In `server/`, run `npm run seed`. The seed's dates are relative to the day it runs (`TEST-DATASETS.md`, section 2). If it ran yesterday, Sam's 6-day streak has already broken and the plan belongs to yesterday.
- [ ] **Do not run `npm test` after seeding.** The tests remove the Sam and Mika friendship. If you did, run `npm run seed` again.
- [ ] **Wake the server.** Open the deployed app once and log in, then wait. The Render free tier sleeps, and the first request can take about 50 seconds. Record only after a page loads quickly.
- [ ] **Use a phone-sized window for app screens.** In Chrome DevTools, use device mode at about 390 x 844 (for example "iPhone 12 Pro"). The landing page can be shown wider first, then switch to phone size.
- [ ] **Clean screen.** Close other tabs. Turn on Do Not Disturb. Hide bookmarks and browser extensions. Zoom at 100%.
- [ ] **Throwaway inbox.** Get an email address whose inbox you can open on camera, such as a temporary inbox service or a spare Gmail. It is used for sign-up, the password reset, change password and delete account. Never use it for Sam, Mika or Ari.
- [ ] **Proof photo.** Save one photo on the computer: notes or a textbook on a desk. No faces, names or school IDs.
- [ ] **Second browser for Mika.** Use a private window or a second browser, so Sam stays logged in.
- [ ] **Spreadsheet app ready** (Excel, Sheets or LibreOffice) to open the CSV export.
- [ ] **Record in order.** Videos V1 to V6 depend on each other (V3 adds today's sessions, V5 changes friends, V6 deletes the throwaway account). Do not re-seed between them.
- [ ] **After the last video**, run `npm run seed` again to restore all three accounts.

**Numbers you should see** (from `TEST-DATASETS.md`): Sam's streak 6 (longest 9), today's plan of 3 topics and 7h 30m, 4 active subjects plus PE 2 archived, 29 sessions, "25h 30m" all time, friend Mika with a 4-day streak, an incoming request from Ari. After V3, Sam's streak shows 7 and the all-time numbers go up a little. This is expected.

**Recording tips.** Move the mouse slowly. Pause one second on each result before the next click. Cut long waits (the timer minute, the email arriving) in editing. Voice-over lines are optional; you can also add captions instead.

---

## 2. Video list

| Video | Storyboard | Target length | Account(s) |
|---|---|---|---|
| Option A | All (GS_1 to GS_6) | 9 to 10 min | Throwaway, Sam, Mika |
| V1 | GS_1 Authentication | 2:30 | Throwaway, then Sam |
| V2 | GS_2 Subjects & Topics | 2:00 | Sam |
| V3 | GS_3 Daily Study | 3:00 | Sam |
| V4 | GS_4 Insights | 2:30 | Sam |
| V5 | GS_5 Socials | 3:00 | Sam, Mika (Ari optional) |
| V6 | GS_6 Profile | 2:30 | Sam, then the throwaway |

Total for Option B: about 15 min 30 s of finished video.

---

## 3. Option A: combined walkthrough (about 9:45)

One continuous story: a new student signs up, then we follow Sam, a student who has used StreakLy for five weeks. Each segment uses shots from section 4. Times are targets for the finished cut.

| Time | Segment | Shots to use | Account |
|---|---|---|---|
| 0:00 to 0:20 | Title card: "StreakLy: plan, time and track your study." Then the landing page | V1.1 | Logged out |
| 0:20 to 1:50 | Sign up, reset password, log in, stay logged in | V1.2, V1.3, V1.5 to V1.10 (skip V1.4 and V1.8 voice-over) | Throwaway, then Sam |
| 1:50 to 2:55 | Subjects and topics | V2.1, V2.2, V2.3, V2.5, V2.6, V2.7, V2.8, V2.10 | Sam |
| 2:55 to 4:55 | Today: plan, timer, share, proof, Pomodoro, audio, past session | V3.1 to V3.8 | Sam |
| 4:55 to 6:40 | Insights: analytics, history, filters, CSV, weekly report, trend | V4.1 to V4.4, V4.5 (share toggle only), V4.7, V4.8, V4.10 | Sam |
| 6:40 to 8:30 | Socials: requests, remove, search, feed, reactions, Mika's view | V5.2 to V5.9 | Sam, then Mika |
| 8:30 to 9:35 | Profile: streak cards, calendar, edit name, log out | V6.1 to V6.5 | Sam |
| 9:35 to 9:45 | Account settings on the throwaway: change password, delete account (fast cut) and closing line | V6.6 to V6.8 | Throwaway |

Closing voice-over (optional): "That is StreakLy. Plan a little, show up each day, and let your friends keep you company."

---

## 4. Option B: one video per storyboard

Shot IDs are written as V*n*.*shot* (for example V3.5). The "Covers" column lists the user story (SID), use case (UC) and feature (FT) the shot shows.

### V1. GS_1 Authentication (2:30)

**Account:** a new throwaway account (your throwaway inbox), then Sam.
**Start:** logged out, on the deployed app's home page. Wide window for shot 1, then phone size.

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | Open the home page. Scroll slowly past the hero and "How it works". | Landing page with "Every day you show up counts." and the header links **How it works**, **Friends**, **Log in**, **Sign up**. | Context (GS_1) | "StreakLy helps college students plan, time and track their study. It rewards showing up, not grinding." |
| 2 | Click **Sign up**. Enter a name (for example "Demo Student"), the throwaway email, and a 7-character password. Click **Create account**. | The "Create account" form. The browser refuses the short password. The hint under the field says "At least 8 characters". | SID_1, UC_1, FT_1, NFR_3 | "A password needs at least eight characters." |
| 3 | Change the password to 8 or more characters. Click **Create account**. | The app opens **Today** with the empty state "No topics yet" and **Go to Subjects**. (If email confirmation is on, the form says "Check your email to confirm". Confirm from the inbox, then log in.) | SID_1, UC_1, FT_1 | "The account is ready. A new student starts with a clean page." |
| 4 | Tap the **Profile** tab. Scroll to **Account**. Tap **Log out**, then the **Log out** button in the panel. | Back on the landing page. (Log out is shown fully in V6.) | SID_3, UC_3, FT_3 | "Log out for now." |
| 5 | Click **Log in**, then **Forgot password?** Enter the throwaway email. Click **Send reset link**. | "Forgot password" page. Message: "If an account exists for that email, we sent a reset link." | SID_4, UC_4, FT_4 | "Forgot your password? Ask for a reset link by email." |
| 6 | Switch to the throwaway inbox. Open the reset email and click the link. (Cut the wait.) | The email, then the "Reset password" page with "Choose a new password for your account." | SID_4, UC_4, FT_4 | "The link opens a page to choose a new password." |
| 7 | Enter a new password (8+ characters). Click **Save new password**. | The "Log in" page with the banner "Password changed. Log in with your new one." | SID_4, UC_4, FT_4 | "Saved. Now log in with the new one." |
| 8 | Log in with the throwaway email and the new password. Then log out off camera (cut). | Today opens for the throwaway account. Keep this account for V6. | SID_4, SID_2, UC_2, FT_2 | "The new password works." |
| 9 | On **Log in**, enter Sam's email (see `SAMPLE-LOGINS.md`) and a wrong password. Click **Log in**. Then enter the right password and click **Log in**. | First an error message under the button, still on Log in. Then **Today** with Sam's streak badge showing 6. | SID_2, UC_2, FT_2 | "A wrong password shows a short message. The right one opens Today." |
| 10 | Close the tab. Open a new tab and go to the app's address again. | Today opens straight away. No login page. | SID_2, UC_2, FT_2 | "Close the tab and come back later. You are still logged in, so you can start studying right away." |

### V2. GS_2 Subjects & Topics (2:00)

**Account:** Sam. **Start:** on Today, phone size.

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | Tap the **Subjects** tab. | "Subjects", "Group your topics by course." Under **Your subjects**: CMSC 128, Math 55, Physics 71, STAT 105. Below: **Archived subjects (1)**. | SID_5, UC_5, FT_5 | "Subjects group topics by course. Sam has four this semester." |
| 2 | In **Subject name**, type "Demo Subject". Tap **Add**. | "Demo Subject" appears in the list. | SID_5, UC_5, FT_5 | "Adding a subject takes one line." |
| 3 | Type "CMSC 128" again. Tap **Add**. | Error: "Subject already exists". The list does not change. | SID_5, UC_5, FT_5, NFR_3 | "Each subject name is used once." |
| 4 | Tap **Edit**. Tap the pencil next to Demo Subject (**Rename Demo Subject**). Change it to "Demo Subject 2". Tap **Save**, then **Done**. | The new name in the list. | SID_5, UC_5, FT_5 | "Names can change as the course does." |
| 5 | Tap **Edit**, then the archive icon next to Demo Subject 2. Open **Archived subjects (2)**. Tap **Unarchive**. Then archive it again to keep Sam's list tidy. | "Archived Demo Subject 2." with **Undo**. The subject moves to the Archived section and back. | SID_5, UC_5, FT_5 | "Archive a subject when the course ends. Its history stays, and it can come back." |
| 6 | Tap **CMSC 128**. | The topic list with an "Estimated vs actual" bar per topic and status tags such as "On target" and "Over by". **Archived topics (1)** at the bottom. | SID_6, UC_6, FT_6, SID_13 | "Each topic has an estimate, so you can see how long it really takes." |
| 7 | Tap **Topic** (the add button). Type "Design Patterns". Set **Hours** 1 and **Minutes** 30. Tap **Save**. | The new topic with "1h 30m" estimate and no time yet. | SID_6, UC_6, FT_6 | "A new topic and a guess of an hour and a half." |
| 8 | Tap **Topic** again. Type any name with Hours 0 and Minutes 0. Tap **Save**. Then **Cancel**. | Error: "Estimated time must be more than 0m." | SID_6, UC_6, FT_6, NFR_3 | "An estimate has to be more than zero." |
| 9 | Tap **Edit**. Tap the pencil (**Edit Design Patterns**), change the minutes, **Save**. Then tap the archive icon for Design Patterns. | Updated estimate. Then "Archived Design Patterns." with **Undo**, and the topic under Archived topics. | SID_6, UC_6, FT_6 | "Topics can be edited or archived the same way." |
| 10 | Tap **Back to subjects**. Open **Math 55**. | Three tags side by side: Limits and Continuity "Over by 1h 30m", Partial Derivatives "On target", Multiple Integrals "Not started". | SID_6, SID_13, UC_6, FT_6 | "Here the first topic ran over, and the next one landed on target." |
| 11 | *Optional.* In a private window, log in as Ari and open **Subjects**. | Empty state "No subjects yet". | SID_5 (empty state) | "A new student sees a simple empty state." |

### V3. GS_3 Daily Study (3:00)

**Account:** Sam. **Start:** on Today, phone size. Have the proof photo ready.

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | Show the top of **Today**. Hold for two seconds. | The date line, "Today", the streak badge **6**. The week strip with the last 6 days lit and "6 days in a row. Still time today to keep it going." | SID_11, UC_10, FT_10 | "Sam has studied six days in a row. Today is still open." |
| 2 | Scroll to **Today's plan**. Tap **Edit plan**. Remove Probability Rules (the X). In **Add a topic to today's plan**, pick it again and tap **Add**. Tap **Done editing**. | Three topics. The line "0m done of 7h 30m planned" changes to 5h 30m, then back to 7h 30m. | SID_7, UC_7, FT_7 | "Pick the topics for today. The plan adds up their estimates." |
| 3 | Scroll up to the "Next up: Partial Derivatives" card. Tap **Start session**. | The dark "Focus session" screen, **Timer** selected, the clock counting from 0:00, the topic name and its estimate squares. | SID_8, UC_8, FT_8, NFR_2 | "One tap starts the timer on the next topic." |
| 4 | Turn on **Share to friends' feed**. | The toggle is on. Hint: "Only friends see the sessions you share." | SID_25, UC_8, FT_18 | "Sharing is a choice for each session. Only friends can see it." |
| 5 | Wait just over 1 minute (cut the wait). Tap **Stop & save**. | Back on Today. Message "Logged: 1m on Partial Derivatives. Today counts." The badge shows **7**. Today is lit in the week strip: "7 days in a row. Today already counts." | SID_8, SID_12, SID_11, UC_8, FT_8, FT_10, NFR_2 | "Stop and save. Today counts, and the streak goes on." |
| 6 | In the card above the plan, tap **Add proof photo**. Pick the desk photo. | "Uploading photo…", then a thumbnail with "Replace proof photo" and "Added to Partial Derivatives". | SID_22, UC_8, FT_17 | "A photo can be added as proof. It is optional." |
| 7 | Tap **Pomodoro**. Turn on **Focus sounds** ("Generated, no lyrics"; on a fresh browser it starts on the **Deep brown** preset). Tap **Start focus**. Let it run just over 1 minute (cut). Turn **Focus sounds** off. Tap **Stop & save**. | "Focus session" with **Pomodoro** selected, "Focus 25 min" and "Break 5 min", the countdown. Brown noise plays and stops (the mixer with Brown, Pink, Rain, Wind and Ocean sliders shows while it is on). Then the "Logged:" message on Today. | SID_15, UC_12, FT_12, SID_17, UC_8, FT_20 | "Pomodoro gives 25 minutes of focus and a 5-minute break. Focus sounds are made in the browser, and you can mix them." |
| 8 | Tap **Log past session**. Set **Start time** 09:00 and **End time** 08:30. Tap **Save session**. Then set an end time later than now. Tap **Save session**. Then set 08:00 to 08:45 earlier today and tap **Save session**. Leave sharing off. | "Log a past session" form. First error: "End time needs to be after the start time." Second: "That session ends in the future. Pick a time that has already passed." Then "Logged: 45m on …". | SID_9, UC_8, FT_8, NFR_3 | "Studied without the timer? Log it afterwards. Times have to make sense." |
| 9 | *Optional.* In a private window, log in as Ari and open **Today**. | "No topics yet" with **Go to Subjects**. The week strip says "No days yet." | SID_7 (empty state) | "A new student is pointed to Subjects first." |

### V4. GS_4 Insights (2:30)

**Account:** Sam. **Start:** on Today, phone size. Record after V3, so today's sessions appear.

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | Tap the **Insights** tab (**Analytics** is selected). | "This week" with the total and one bar per subject. "Each bar is compared with your most-studied subject." Subjects with no time show "Not studied". | SID_14, UC_11, FT_11 | "This week at a glance: total time, and how it splits across subjects." |
| 2 | Scroll to **Estimated vs actual**. | Each subject with its topics' estimate and actual time, and tags like "over" and "On target". PE 2 (archived) is not listed. | SID_13, UC_11, FT_11 | "Estimated against actual, topic by topic. This is where planning gets more honest." |
| 3 | Tap the **History** tab. | "Session history", newest first. Today's sessions from V3 are at the top, one with the proof thumbnail and **Shared** on. | SID_10, UC_9, FT_9 | "Every session, newest first." |
| 4 | Set **Subject** to CMSC 128. Then set **From** and **To** to a one-week range. Tap **Clear filters**. | The list narrows to CMSC 128, then to that week, then shows all again. | SID_10, UC_9, FT_9 | "Filter by subject or by dates." |
| 5 | On an older unshared session, turn **Shared** on, then off. On the same session, tap the photo button (**Add photo**), pick the desk photo, then tap **Remove photo** and confirm with **Remove photo**. | The toggle changes. A thumbnail appears, then goes away after the confirm. | SID_25, FT_18, SID_22, FT_17 | "Sharing and photos can still be changed later." |
| 6 | On the 45-minute past session from V3.8, tap the delete icon. Tap **Delete**. | The session disappears. A status line says "Deleted the … session." | SID_10, UC_9, FT_9 | "A wrong entry can be removed." |
| 7 | Tap **Export CSV**. Open the file in the spreadsheet app. | A CSV download, then a sheet with one row per session. | SID_28, UC_17, FT_19 | "Export the whole history as a CSV file, to keep outside the app." |
| 8 | Tap the **Reports** tab (**Weekly summary**). Tap **Previous week** twice, then **Next week** twice. | The week label changes from "This week" to date ranges and back. Total time, days studied, and the subject grid ("Each square is 30 minutes"). | SID_26, SID_14, UC_17, FT_19 | "A weekly report for reflection. Step back through earlier weeks." |
| 9 | Tap **Export this week**. | "Downloads this week's sessions as a CSV file." A file downloads. | SID_26, SID_28, UC_17, FT_19 | "Each week can be exported too." |
| 10 | Tap **Estimation trend**. Pick CMSC 128 in **Subject**. Then pick Math 55. | One mark per studied topic, oldest first, a 1x "on estimate" line, and a one-line summary such as "Your newer topics are … your estimates, down from …". | SID_27, UC_17, FT_19 | "Over time, Sam's estimates for CMSC 128 got closer. The trend shows it without any judging." |
| 11 | *Optional.* As Ari, open **Insights** and each tab. | "No subjects yet", "No sessions yet", "No trend yet". | SID_13, SID_10, SID_27 (empty states) | "With no data yet, each tab says what to do first." |

### V5. GS_5 Socials (3:00)

**Account:** Sam in the main window, Mika in a private window. Ari optional. **Start:** on Today, phone size. Record after V3, so Sam has a shared session with a photo today.

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | *Optional, before shot 2.* In a private window, log in as Ari. Open **Socials**. Log out. | **Requests** with "Request sent" to Sam Reyes and **Cancel**. "No friends yet" and "No shared sessions yet". | SID_18, SID_21 (empty states) | "Ari is new and has sent Sam a request." |
| 2 | As Sam, tap the **Socials** tab. Hold on the top. | "Socials" and the note "Only friends see the sessions you share. Friends see your current streak, which counts every session, shared or not." **Requests** with Ari Cruz, **Accept** and **Decline**. **Friends · 1** with Mika Santos "4-day streak". | SID_21, SID_23, UC_16, FT_13, NFR_1 | "Socials is friends only. No public leaderboards." |
| 3 | Next to Ari Cruz, tap **Accept**. | Ari moves to Friends. **Friends · 2**. Ari shows "No streak right now". | SID_19, UC_14, FT_15 | "Sam decides who joins the circle. Accept, or decline." |
| 4 | Next to Ari Cruz, tap **Remove**, then **Confirm**. | Ari is gone. **Friends · 1**. | SID_20, UC_15, FT_16 | "A friend can be removed at any time." |
| 5 | Tap the add button (**Add a friend**). In **Search by name**, type "Mika", then "Ari". Next to Ari, tap **Add**. | Results show names only, no emails. Mika shows **Friends**. Ari shows **Add**, then **Pending · Cancel**. Ari appears in **Requests** as "Request sent". | SID_18, UC_13, FT_14, NFR_1 | "Search by name. Only names are shown. Send a request with one tap." |
| 6 | Scroll to **Friends' activity**. | Mika's shared sessions with topic, time and reaction counts. Her newest post shows a "4-day streak" chip. Older posts do not. | SID_21, SID_23, UC_16, FT_13 | "Friends' shared sessions show up here. Seeing them study is a quiet nudge." |
| 7 | On a post with no reaction from Sam, tap **Spark**. Tap **Clap** on the same post. Tap **Clap** again. | The count goes up, moves to Clap, then goes back down. | SID_24, UC_16, FT_13 | "A small reaction says keep going. It can be changed or taken back." |
| 8 | Switch to the private window. Log in as Mika. Open **Socials**. Hold on Sam's newest post. Tap **Heart** on it. | **Friends · 1**: Sam Reyes "7-day streak". The feed has Sam's shared posts, including today's Partial Derivatives session with the proof photo shown inside the post. The Heart count goes up. | SID_21, SID_22, SID_23, SID_24, UC_16, FT_13, FT_17 | "From Mika's side, Sam's shared sessions and his proof photo appear." |
| 9 | As Mika, scroll the feed. Compare with Sam's History (V4.3). | Only Sam's shared sessions. The unshared past session from V3.8 and his other unshared sessions never appear. | SID_25, FT_18, NFR_1 | "Sessions Sam kept private stay private." |
| 10 | *Optional.* In the Ari window, log in as Ari. Open **Socials**. Next to Sam Reyes in Requests, tap **Decline**, then **Confirm**. | The request goes away. | SID_19, UC_14, FT_15 | "Declining is just as easy." |

### V6. GS_6 Profile (2:30)

**Account:** Sam, then the throwaway account from V1. **Start:** Sam on Today, phone size. **Never delete Sam, Mika or Ari.**

| # | Action | What should be on screen | Covers | Voice-over (optional) |
|---|---|---|---|---|
| 1 | Tap the streak badge on Today. In the **Your streak** sheet, tap **Open profile**. | The sheet lists the streak milestones (One week is Current). Then Profile: name, email, **Edit profile**. Two cards: **Current streak** 7 and **Longest streak** 9. | SID_11, UC_10, FT_10 | "The current streak and the longest one, side by side." |
| 2 | Scroll to **All time**. | Time studied, Sessions, Subjects, Friends. (Slightly above the seed's "25h 30m" and 29 sessions, because of V3.) | SID_11, UC_10, FT_10 | "All-time totals, for perspective." |
| 3 | Scroll to **Study calendar**. Tap **Previous month**, then **Next month**. | Studied days are marked. Gap days are not. Today is marked after V3. | SID_16, UC_10, FT_10 | "The calendar shows consistency at a glance. Missed days are simply blank." |
| 4 | Tap **Edit profile**. Clear the name and tap **Save**. Then type "Sam R." and tap **Save**. Then change it back to "Sam Reyes" and **Save**. | "Enter a name." for the empty name. Then "Saved." and the new name. | SID_1, UC_1, FT_1 (closest match; see section 6) | "The display name can be changed. Friends see it in search." |
| 5 | Scroll to **Account**. Tap **Log out**, then the **Log out** button. Type `/today` at the end of the address and press Enter. | The landing page. Then the **Log in** page, because you are logged out. | SID_3, UC_3, FT_3 | "Log out on a shared computer. Your pages stay locked until you log in again." |
| 6 | Log in with the throwaway account from V1. Open **Profile**. | Current streak 0, Longest streak 0, "Your first session starts it.", zeros in All time, an empty calendar. | SID_11, SID_16 (empty state) | "A new account starts at zero. The first session starts the streak." |
| 7 | Tap **Change password**. Enter a 5-character password and tap **Save**. Then two passwords that do not match, **Save**. Then a valid password twice, **Save**. | "Use at least 8 characters." Then "The passwords don't match." Then "Password changed." | SID_1, SID_3 (closest match; see section 6) | "Passwords can be changed here, with the same 8-character rule." |
| 8 | Tap **Delete account**. Read the warning. Type DELETE. Tap **Delete account**. Then try to log in with that email and the new password. | "Delete your account?" and the list of what is removed. The app returns to the landing page. The login attempt shows an error. | SID_1, SID_3 (closest match; see section 6) | "Deleting the account removes all its data for good. It needs the word DELETE, so it never happens by accident." |

After V6, run `npm run seed` in `server/` to restore Sam, Mika and Ari.

---

## 5. Coverage: every user story

"Per-group" gives the shot in Option B. "Combined" gives the segment start in Option A. Every story appears at least once in each option.

| Story | Short name | Per-group shot(s) | Combined (Option A) |
|---|---|---|---|
| SID_1 | Register and log in | V1.2, V1.3 (also V6.4, V6.7, V6.8) | 0:20 |
| SID_2 | Stay logged in | V1.9, V1.10 | 0:20 |
| SID_3 | Log out | V6.5 (also V1.4, V6.7, V6.8) | 8:30 |
| SID_4 | Reset password by email | V1.5 to V1.8 | 0:20 |
| SID_5 | Add, edit, archive subjects | V2.1 to V2.5 | 1:50 |
| SID_6 | Topics with estimated hours | V2.6 to V2.10 | 1:50 |
| SID_7 | Plan the day, total hours | V3.2 | 2:55 |
| SID_8 | Start and stop a timer | V3.3, V3.5 | 2:55 |
| SID_9 | Manual past session | V3.8 | 2:55 |
| SID_10 | History with filters | V4.3, V4.4, V4.6 | 4:55 |
| SID_11 | Current and longest streak | V3.1, V3.5, V6.1, V6.2 | 2:55 and 8:30 |
| SID_12 | Streak continues after a session | V3.5 | 2:55 |
| SID_13 | Estimated vs actual per topic | V4.2 (also V2.6, V2.10) | 4:55 |
| SID_14 | Weekly totals and subject balance | V4.1, V4.8 | 4:55 |
| SID_15 | Pomodoro | V3.7 | 2:55 |
| SID_16 | Study calendar | V6.3 | 8:30 |
| SID_17 | Focus audio | V3.7 | 2:55 |
| SID_18 | Search and send a friend request | V5.5 | 6:40 |
| SID_19 | Accept or decline requests | V5.3 (decline: V5.10, optional) | 6:40 |
| SID_20 | Remove a friend | V5.4 | 6:40 |
| SID_21 | Feed of friends' sessions | V5.2, V5.6, V5.8 | 6:40 |
| SID_22 | Proof photo | V3.6, V5.8 (also V4.5) | 2:55 and 6:40 |
| SID_23 | View friends' sessions | V5.6, V5.8 | 6:40 |
| SID_24 | React to a session | V5.7, V5.8 | 6:40 |
| SID_25 | Choose to share each session | V3.4, V5.9 (also V4.5) | 2:55 and 6:40 |
| SID_26 | Weekly report | V4.8, V4.9 | 4:55 |
| SID_27 | Estimation trend | V4.10 | 4:55 |
| SID_28 | Export history | V4.7 (also V4.9) | 4:55 |

Use cases UC_1 to UC_17 and features FT_1 to FT_20 are all covered through these stories (see the "Covers" column in section 4).

---

## 6. Notes and limits

- **SID_12 is shown within one day.** The video shows the streak going from 6 to 7 when today's first session is saved (V3.5). It cannot show the next morning. The automated tests cover the day-to-day rule (TC_106 to TC_110).
- **SID_20, friend's posts vanishing.** V5.4 removes Ari, who has no shared posts, so no posts vanish on screen. Removing Mika would show it, but it breaks the rest of V5. If you want to show it, remove Mika as the very last shot of V5 and re-seed afterwards.
- **Profile edits, change password and delete account have no story of their own.** They are shown under SID_1 and SID_3 as the closest match, like in `TEST-SPECIFICATION.md` section 7.
- **SID_4 needs a real inbox.** The sample accounts may not receive mail, so the reset uses the throwaway account.
- **Streak numbers depend on the order.** If V3 is skipped or recorded on another day, Sam shows 6 instead of 7 in V5 and V6, and Mika sees "6-day streak". Both are correct; adjust the voice-over.

---

## 7. Links (fill in RTM section F)

Paste each video URL after upload. Make sure the link is viewable by anyone with the link.

| Video | Storyboard | Length | URL | Uploaded on |
|---|---|---|---|---|
| Option A: full walkthrough | GS_1 to GS_6 | | | |
| V1 Authentication | GS_1 | | | |
| V2 Subjects & Topics | GS_2 | | | |
| V3 Daily Study | GS_3 | | | |
| V4 Insights | GS_4 | | | |
| V5 Socials | GS_5 | | | |
| V6 Profile | GS_6 | | | |
