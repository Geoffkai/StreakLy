# Deployment

The app runs on three services. Deploy the API first, since the client needs its URL.

**API on Render** (web service)

- Root directory: `server`
- Build command: `npm install --include=dev && npm run build`. The build needs `typescript`, a dev dependency, and `--include=dev` installs it even when `NODE_ENV` is `production`.
- Start command: `npm start`
- Environment: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `CLIENT_ORIGIN` set to the Vercel production URL (`https://<your-app>.vercel.app`, no trailing slash). Render provides `PORT`. Optional: `TRUST_PROXY_HOPS` (proxies in front of the API, default 1 on Render; to check it, temporarily log `req.ip` and `req.headers["x-forwarded-for"]` in one request on Render, compare them with your public IP, then remove the log).

**Client on Vercel**

- Root directory: `client` (Vite preset)
- `client/vercel.json` rewrites every path to `index.html`, so refreshing a page such as `/login` does not return 404.
- Environment: `VITE_API_URL` set to the Render URL (`https://<your-api>.onrender.com`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

**Supabase Auth**

- Under Authentication → URL Configuration, set the Site URL to `https://<your-app>.vercel.app`.
- Add `https://<your-app>.vercel.app/reset-password` to the Redirect URLs so password reset emails link back to the app. Add `http://localhost:5173/reset-password` too for local testing.

> [!TIP]
> On Render's free plan the API sleeps after a while without traffic. The first request after a pause can take up to a minute while it wakes up. Open `https://<your-api>.onrender.com/health` before a demo.

## Migrations

`npm run migrate` (in `server`) is a dry run by default: it lists what would be applied. Add `--apply` to run it, and always pass `--env prod` or `--env test` with `--apply`. See [db/README.md](../db/README.md).

### Release order

The production database already has `001`–`004` applied by hand. Migrate before you deploy the API:

1. `npm run migrate -- --env prod` (dry run: check the target host and the pending list)
2. Baseline once: `npm run migrate -- --env prod --baseline 004_profile_name_rules.sql --apply`
3. `npm run migrate -- --env prod --apply` (applies `005` and `006`)
4. Only then merge and deploy the API.

Why this order: the new decline code writes status `declined`, which `006` allows. Deploying first makes every decline a 500. Applying `005` and `006` before the deploy is safe with the old code.

`007` (subject units and exam date) follows the same rule: apply it to production **before** the branch that needs it is merged, or every subjects query and `GET /progress/topics` fail. It only adds nullable columns, so the old code is fine with it.

1. `npm run migrate -- --env prod` (dry run: `007` should be the only pending file)
2. `npm run migrate -- --env prod --apply`
3. Only then merge and deploy the API.

## Test database

Integration tests need their own database, never the production one.

1. Create a second Supabase project.
2. Copy `server/.env.test.example` to `server/.env.test` and fill it in.
3. `npm run migrate -- --env test --apply`
4. `npm run test:integration`

## CI

`.github/workflows/ci.yml` runs on every push and pull request: client lint, tests and build, and server type check and unit tests. No secrets are needed.

The integration job is off by default and runs only on pushes to `main`, one at a time. To turn it on, set the repository variable `RUN_INTEGRATION` to `true` and add a secret `SERVER_ENV_TEST` containing the full contents of `server/.env.test`.

## Vercel build note

The client build reads `server/src/contract/api.ts` for its API types. Keep "Include files outside the root directory in the Build Step" enabled in the Vercel project settings, or the build fails.
