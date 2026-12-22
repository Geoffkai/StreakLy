# Deployment

The app runs on three services. Deploy the API first, since the client needs its URL.

**API on Render** (web service)

- Root directory: `server`
- Build command: `npm install --include=dev && npm run build`. The build needs `typescript`, a dev dependency, and `--include=dev` installs it even when `NODE_ENV` is `production`.
- Start command: `npm start`
- Environment: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `CLIENT_ORIGIN` set to the Vercel production URL (`https://<your-app>.vercel.app`, no trailing slash). Render provides `PORT`. Optional: `TRUST_PROXY_HOPS` (proxies in front of the API, default 1 on Render; check `req.ip` if rate limits look shared between users).

**Client on Vercel**

- Root directory: `client` (Vite preset)
- `client/vercel.json` rewrites every path to `index.html`, so refreshing a page such as `/login` does not return 404.
- Environment: `VITE_API_URL` set to the Render URL (`https://<your-api>.onrender.com`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

**Supabase Auth**

- Under Authentication → URL Configuration, set the Site URL to `https://<your-app>.vercel.app`.
- Add `https://<your-app>.vercel.app/reset-password` to the Redirect URLs so password reset emails link back to the app. Add `http://localhost:5173/reset-password` too for local testing.

> [!TIP]
> On Render's free plan the API sleeps after a while without traffic. The first request after a pause can take up to a minute while it wakes up. Open `https://<your-api>.onrender.com/health` before a demo.
