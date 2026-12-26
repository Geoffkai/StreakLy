<a id="readme-top"></a>

<p align="center">
  <a href="https://streakly-ashen-two.vercel.app/"><img src="client/public/logo.svg" alt="StreakLy logo" width="88" height="88"></a>
</p>

<h1 align="center">StreakLy</h1>

<p align="center">
  <b>Every day you show up counts.</b>
  <br>
  <sub>Plan, time and track your study sessions · streaks · estimate vs actual · friends-only feed</sub>
</p>

<p align="center">
  <a href="https://streakly-ashen-two.vercel.app/"><strong>Open the app »</strong></a>
  <br>
  <br>
  <a href="#getting-started">Getting started</a>
  ·
  <a href="docs/requirements.md">Requirements</a>
  ·
  <a href="docs/submission/TEST-SPECIFICATION.md">Test specification</a>
  ·
  <a href="https://github.com/Geoffkai/StreakLy/issues">Report a bug</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F26B2E?style=flat-square" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite_8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Node.js_22.13%2B-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22.13+">
  <img src="https://img.shields.io/badge/Express_5-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5">
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
  <img src="https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel">
  <img src="https://img.shields.io/badge/Render-000000?style=flat-square&logo=render&logoColor=white" alt="Render">
</p>

<p align="center">
  <img src="docs/assets/readme/landing-desktop.png" alt="StreakLy landing page: the headline 'Every day you show up counts.' above a week of six filled study squares and today's open square" width="100%">
</p>

## About

Students often study in bursts and underestimate how long a topic will take. StreakLy is a web app for college students that counts every day you study, keeps your estimated hours next to the time you actually spent, and shares the sessions you choose only with friends you accept. A 20-minute day keeps the streak the same as a 4-hour day, and there is no public leaderboard.

> [!NOTE]
> StreakLy is a course project for CMSC 128, Introduction to Software Engineering. It was built solo with an Agile process in three cycles (Core Tracking, Peer Accountability, Reporting and Refinement) from 28 user stories, with requirements gathered from a student user.

<details>
  <summary><b>Table of contents</b></summary>

1. [About](#about)
2. [Features](#features)
3. [Screenshots](#screenshots)
4. [Built with](#built-with)
5. [Architecture](#architecture)
6. [Getting started](#getting-started)
7. [Running tests](#running-tests)
8. [Project structure](#project-structure)
9. [Deployment](#deployment)
10. [Documentation](#documentation)
11. [License](#license)
12. [Author](#author)
13. [Acknowledgements](#acknowledgements)

</details>

## Features

The first three groups follow the [requirements](docs/requirements.md), with a few extras such as streak milestones and Spotify. The last one covers how the app runs on phones and laptops.

### Core tracking

- **Accounts.** Sign up, log in, stay logged in between visits, and log out. Reset a forgotten password from an email link. Change your password (other devices are signed out) or delete your account from Profile.
- **Subjects and topics.** Group topics by course and give each topic an estimate in hours. Subjects and topics are archived, not deleted, so past sessions and weekly reports stay correct. A topic can hold a link to its online notes, and "Open notes" opens it in a new tab while the timer keeps running. After a session, leave yourself a note on where to pick up; it shows on Today until your next session on that topic.
- **Form 5 import.** Pick your UP Form 5 PDF, check the courses read from it, and add them as subjects. The file is read in your browser; only course codes and units are saved.
- **Exam dates and study priorities.** Set a subject's exam date, and Today ranks what to study next from how near the exam is, the hours left, the units and how long since you studied it. Only subjects with topics are ranked.
- **Daily plan.** Pick the topics for today and see the total planned time next to what you have done so far. With no topics yet, name one on Today and start studying right away.
- **Session timer.** Time a topic with a stopwatch or a Pomodoro (25 minutes of focus, 5 of break), or log a past session by its start and end time. A running session survives a refresh, shows on every page of the app and puts its time in the browser tab's title. If you left the timer on too long, use "Adjust time" after saving to shorten the session. In desktop browsers that support it, such as Chrome and Edge, "Float timer" keeps a small clock on top of your other windows.
- **Study time.** Write when and where you plan to study, and add a repeating reminder to Google Calendar or any calendar app that opens .ics files. Your calendar sends the reminder; StreakLy sends no notifications.
- **Focus audio.** Play brown noise, pink noise, rain, wind or ocean, all generated in the browser. Start from one of three presets or set each level in the mixer.
- **Sound effects.** Bells mark the end of each Pomodoro focus block and break, and a short tone confirms other saved sessions. One switch turns them off.
- **Spotify.** Pick one of three playlists or paste a playlist, album or track link, then play it in Spotify's embedded player or open it in Spotify.
- **Streaks and calendar.** See your current and longest streak. Any session counts the day. One missed day in any 7 is covered by a spare day, so it doesn't end the streak, but it doesn't add to the count either. Milestones at 1, 3, 7, 14, 30, 100, 200 and 365 days light up more squares on your streak badge. Tap the badge on Today to see them all. A study calendar on Profile marks the days you studied.
- **Analytics.** See this week's time, days studied and subject balance, plus estimated against actual hours for each active subject. Open a subject to compare its topics.

### Peer accountability

- **Friends.** Search for classmates by name, send a request, accept or decline incoming ones, and remove a friend.
- **Friends' feed.** Read the sessions your friends chose to share and react with a spark, clap or heart. Friends also see each other's current streak.
- **Sharing control.** Each session has its own share toggle. Sessions you keep private never reach the feed.
- **Proof photos.** Attach a photo to a session. The app shrinks it to a JPEG of at most 1600 px before uploading it. Photos sit in a private bucket and are shown only through short-lived signed links.

### Reporting

- **Weekly summary.** Step through past weeks to see time studied, days studied and hours per day, and export a week as a CSV file.
- **Estimation trend.** For each active subject, see how long each topic you have studied took compared with your estimate, oldest first.
- **History and export.** List every session, filter by subject and date range, and export your history as CSV.

### Phone and laptop

- **Installable app.** Install StreakLy from Profile or the landing page and open it in its own window. On Android and computers, the install button appears in browsers that support it, such as Chrome and Edge. On iPhone and iPad, it shows the Share → Add to Home Screen steps. The app still needs an internet connection.
- **Laptop layout.** On a laptop-width screen with a mouse or trackpad, a sidebar replaces the bottom tab bar and pages use the extra width.
- **Focus extension.** A [browser extension](extension/README.md) for Chrome and Edge pauses the sites you list while a session runs, with an optional daily limit for them. You install it from source.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Screenshots

Phone screens (390 × 844) from the seeded demo account, Sam Reyes.

<table>
  <tr>
    <td align="center" valign="top"><img src="docs/assets/readme/today.png" alt="Today screen" width="200"><br><sub><b>Today</b><br>Streak, week strip and today's plan</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/subjects.png" alt="Subjects screen" width="200"><br><sub><b>Subjects</b><br>Courses with topic counts and an archive</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/topics.png" alt="Topics screen for CMSC 128" width="200"><br><sub><b>Topics</b><br>Estimate vs actual for each topic</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/insights-analytics.png" alt="Insights analytics tab" width="200"><br><sub><b>Analytics</b><br>This week and subject balance</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/assets/readme/insights-reports.png" alt="Insights weekly summary report" width="200"><br><sub><b>Weekly summary</b><br>Daily hours and CSV export</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/insights-estimation-trend.png" alt="Insights estimation trend report" width="200"><br><sub><b>Estimation trend</b><br>How each topic compared with its estimate</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/socials.png" alt="Socials screen" width="200"><br><sub><b>Socials</b><br>Friend requests, feed and reactions</sub></td>
    <td align="center" valign="top"><img src="docs/assets/readme/profile.png" alt="Profile screen" width="200"><br><sub><b>Profile</b><br>Streaks, all-time stats and calendar</sub></td>
  </tr>
</table>

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Built with

| Layer | Technology |
| --- | --- |
| Front end | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Phosphor Icons |
| Back end | Node.js 22.13+, Express 5, TypeScript, `pg` (node-postgres) |
| Database, auth and storage | Supabase: PostgreSQL, Supabase Auth, Supabase Storage |
| Hosting | Vercel (client), Render (API), Supabase (database, auth, storage) |
| Testing | Vitest and Supertest (API tests against the real database), Vitest (client unit tests) |
| Tooling | ESLint (client), Husky and commitlint (Conventional Commits on every commit message) |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React app on Vercel"]
    A["Express API<br/>on Render"]
    AU["Supabase Auth"]
    DB[("Supabase Postgres")]
    ST["Supabase Storage<br/>private proofs bucket"]

    B -->|"sign up, log in, reset password"| AU
    B -->|"Bearer token"| A
    A -->|"checks the token"| AU
    A -->|"SQL"| DB
    A -->|"service role key"| ST
    B -.->|"signed upload and view links"| ST
```

Only the API talks to the database. [DATA-MANAGEMENT.md](docs/submission/DATA-MANAGEMENT.md) has the full security model.

- The API checks the Supabase token on every request except the two health checks (`/health` and `/health/db`).
- The user id comes only from the token.
- Row Level Security is on, with no public access.
- Proof photos stay in a private bucket behind short-lived signed links.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting started

You need [Node.js](https://nodejs.org/) 22.13 or a later LTS version, and a [Supabase](https://supabase.com/) project.

### Local setup

1. Clone the repository and install dependencies.

   ```bash
   git clone https://github.com/Geoffkai/StreakLy.git
   cd StreakLy
   npm install
   cd server
   npm install
   cd ../client
   npm install
   cd ..
   ```

2. In the Supabase SQL editor, run the files in `db/` in order (001 to 009). To test sign-up and password reset locally, also add `http://localhost:5173/today` and `http://localhost:5173/reset-password` to the Redirect URLs (Authentication → URL Configuration).

3. Copy the example env files and fill them in (see [Environment variables](#environment-variables)).

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

4. Create test users 1 and 2 in Supabase (Authentication → Users → Add user, Auto Confirm User ticked), add their logins to `server/.env`, then seed:

   ```bash
   cd server
   npm run seed
   ```

   The seed also creates test user 3 if its login is in `server/.env`. The seeded dates count back from today, so run it on the day you test. [SAMPLE-LOGINS.md](docs/submission/SAMPLE-LOGINS.md) lists the accounts.

   Optional: to show the streak milestones, give test user 3 a long streak. This needs user 3's login in `server/.env` and one seed run first. From `server/`, pass a whole number of days up to 800 (0 removes the streak).

   ```bash
   npm run streak -- 100
   ```

   The streak ends yesterday, so logging a session today makes it 101. Running the seed again removes it.

5. Start the API and the client in two terminals from the repository root.

   ```bash
   cd server
   npm run dev   # API on port 3000
   ```

   ```bash
   cd client
   npm run dev   # client on port 5173
   ```

   Open <http://localhost:5173>. To check the API, visit <http://localhost:3000/health/db>.

### Environment variables

The server does not start without `DATABASE_URL` and the three `SUPABASE_` values.

| Variable | Where | Purpose |
| --- | --- | --- |
| `PORT` | `server/.env` | API port (default 3000) |
| `CLIENT_ORIGIN` | `server/.env` | Site allowed to call the API (default `http://localhost:5173`) |
| `DATABASE_URL` | `server/.env` | Postgres connection string (Project Settings → Database, pooler) |
| `SUPABASE_URL` | `server/.env` | Project URL (Project Settings → API) |
| `SUPABASE_ANON_KEY` | `server/.env` | Public anon key, used to check login tokens |
| `SUPABASE_SERVICE_ROLE_KEY` | `server/.env` | Storage and Auth admin access |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | `server/.env` | Test user 1 (Sam), for tests and the seed |
| `TEST_USER2_EMAIL`, `TEST_USER2_PASSWORD` | `server/.env` | Test user 2 (Mika), for tests and the seed |
| `TEST_USER3_EMAIL`, `TEST_USER3_PASSWORD` | `server/.env` | Test user 3 (Ari), optional. Needed for `npm run streak` |
| `VITE_API_URL` | `client/.env` | API base URL |
| `VITE_SUPABASE_URL` | `client/.env` | Same as `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | `client/.env` | Same as `SUPABASE_ANON_KEY` |

> [!WARNING]
> `SUPABASE_SERVICE_ROLE_KEY` has full access to Storage and the Auth admin API. Keep it in `server/.env` and the Render dashboard only. Never put it in a `VITE_` variable (the browser can read those) or commit a `.env` file.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Running tests

The client, the server and the extension each have their own test suite. Run them from the repository root.

**Client.** 192 unit tests for the focus audio, timer title, floating timer, time adjustment, study link, calendar reminder, streak milestone, API reply cache, page reload, Form 5 reading and study priority logic. They do not use the database.

```bash
npm test --prefix client
```

**Server.** `npm test` runs the unit tests only and needs no setup. The API (integration) tests need `server/.env.test`, which must point at a separate Supabase project and never the production one; they refuse to run otherwise. See "Test database" in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

```bash
npm test --prefix server               # same as test:unit
npm run test:integration --prefix server
```

**Extension.** 15 unit tests for the pause and daily limit rules. They need no setup and nothing to install.

```bash
npm test --prefix extension
```

All client tests passed on 2026-12-23. The last recorded full server run, on 2026-12-06, also passed.

The [test specification](docs/submission/TEST-SPECIFICATION.md) describes 274 cases, automated and manual, with the status of each. It was written before the client tests and some of the server tests were added, so its count differs from the totals above.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Project structure

```text
StreakLy/
├── client/                  React app (Vercel)
├── server/                  Express API (Render), one folder per feature
├── extension/               focus extension for Chrome and Edge
├── db/                      SQL migrations 001 to 009
├── docs/                    requirements, guides and submission docs
├── .husky/                  commit-msg hook (commitlint)
└── LICENSE
```

[CODE-GUIDE.md](docs/CODE-GUIDE.md) explains how the main pieces connect and walks through the core files.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Deployment

The client runs on Vercel, the API on Render, and the database, auth and photo storage on Supabase. [DEPLOYMENT.md](docs/DEPLOYMENT.md) has the settings for each service. On Render's free plan the API sleeps when idle, so the first request after a quiet spell can take up to a minute.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Documentation

- [requirements.md](docs/requirements.md): user stories, use cases and traceability
- [PRODUCT.md](docs/PRODUCT.md): users and product principles
- [CODE-GUIDE.md](docs/CODE-GUIDE.md): how the code fits together, with notes on the core files
- [API.md](docs/API.md): API routes
- [DEPLOYMENT.md](docs/DEPLOYMENT.md): Render, Vercel and Supabase Auth settings
- [STREAKLY-DEVLOG.md](docs/STREAKLY-DEVLOG.md): build log and design decisions
- [VITEST-CHEATSHEET.md](docs/VITEST-CHEATSHEET.md): writing and running tests
- [TEST-SPECIFICATION.md](docs/submission/TEST-SPECIFICATION.md): 274 test cases and their status
- [SAMPLE-LOGINS.md](docs/submission/SAMPLE-LOGINS.md): sample accounts
- [TEST-DATASETS.md](docs/submission/TEST-DATASETS.md): what the seed creates
- [DATA-MANAGEMENT.md](docs/submission/DATA-MANAGEMENT.md): data handling, access control and secrets
- [DEMO-SCRIPT.md](docs/submission/DEMO-SCRIPT.md): script for the demo videos

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## License

Distributed under the MIT License. See [LICENSE](LICENSE).

## Author

**Geoffrey Adam A. Tomagan**\
CMSC 128, Introduction to Software Engineering\
GitHub: [@Geoffkai](https://github.com/Geoffkai)

## Acknowledgements

- [Supabase](https://supabase.com/) for the database, authentication and storage
- [Phosphor Icons](https://phosphoricons.com/) for the interface icons
- [Google Fonts](https://fonts.google.com/) for Bricolage Grotesque and Plus Jakarta Sans
- [Spotify](https://open.spotify.com/) for the embedded player
- [Vercel](https://vercel.com/) and [Render](https://render.com/) for hosting
- [Shields.io](https://shields.io/) for the badges

<p align="right">(<a href="#readme-top">back to top</a>)</p>
