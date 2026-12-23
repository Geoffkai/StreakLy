# API overview

Every route except `/health` and `/health/db` needs an `Authorization: Bearer <Supabase access token>` header.

| Prefix | Purpose |
|---|---|
| `/me` | Read the profile and all-time stats, rename, delete the account |
| `/subjects` | List, add, rename and archive subjects; import a course list (`POST /import`); set or clear an exam date (`PATCH /:id/exam-date`) |
| `/topics` | List, add, edit and archive topics with estimated hours |
| `/sessions` | Log, list, filter and delete sessions; toggle sharing; upload, attach and remove proof photos |
| `/progress` | Current and longest streak, study calendar, estimate vs actual per topic |
| `/reports` | Weekly report and estimation trend |
| `/plans` | Read a day's plan and add or remove its topics |
| `/friends` | Search users, list friends and requests, send and answer requests, remove a friend |
| `/feed` | Friends' shared sessions; add or remove a reaction |
| `/health` | API status (`/health/db` also checks the database). No token needed |
