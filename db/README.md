# Database migrations

Plain SQL files, applied in name order by `server/src/scripts/migrate.ts`. Each applied file is recorded
(with a checksum) in `public.schema_migrations`; editing an applied file makes the runner refuse to continue.

## Add a migration

Create the next numbered file (`006_what_it_does.sql`). Do not add `begin;` / `commit;`: the runner wraps
each file in its own transaction and refuses to apply a new file that has them. (Only 001-004 are exempt; they keep theirs and are only baselined or run once on a fresh database.)

## Apply

Run from `server/`. A dry run is the default: it prints the target host and the pending files, and changes nothing.
Add `--apply` to actually run; `--apply` needs an explicit `--env`.

- Fresh test project: `npm run migrate -- --env test --apply`
- Production (already has 001-004, applied by hand): record them first, then apply the rest
  1. `npm run migrate -- --env prod --baseline 004_profile_name_rules.sql --apply`
  2. `npm run migrate -- --env prod --apply`

`--env prod` (default for a dry run) reads `server/.env`; `--env test` reads `server/.env.test`.
