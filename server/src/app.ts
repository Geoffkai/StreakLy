/**
 * StreakLy API app. index.ts starts it; tests import it directly.
 *
 * Every route that reads user data must use requireAuth, which sets
 * res.locals.userId from the verified token.
 */
import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { pool } from "./config/db";
import { requestLog } from "./middleware/requestLog";
import { ipLimiter } from "./middleware/rateLimit";
import subjectsRouter from "./subjects/subjects.routes";
import topicsRouter from "./topics/topics.routes";
import sessionsRouter from "./sessions/sessions.routes";
import progressRouter from "./progress/progress.routes";
import reportsRouter from "./reports/reports.routes";
import plansRouter from "./plans/plans.routes";
import friendsRouter from "./friends/friends.routes";
import feedRouter from "./feed/feed.routes";
import profileRouter from "./profile/profile.routes";

export const app = express(); //create the app
app.disable("x-powered-by"); // don't tell scanners which framework this is
// Render sits behind proxies; without this every client looks like the proxy ip
const rawHops = (process.env.TRUST_PROXY_HOPS ?? "").trim();
const hops = Number(rawHops);
app.set("trust proxy", rawHops && Number.isInteger(hops) && hops >= 0 ? hops : 1);

app.use(requestLog); // first, so every request is logged

// Only the frontend may call this API from a browser.
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  }),
);
// after cors so a 429 still carries the CORS header and the browser can read it
app.use(ipLimiter);
app.use(express.json()); //let it read JSON request bodies

app.use("/me", profileRouter);

//Subjects Handler
app.use("/subjects", subjectsRouter);

//Topic Handler
app.use("/topics", topicsRouter);

//Sessions Handler
app.use("/sessions", sessionsRouter);

//Progress Handler
app.use("/progress", progressRouter);
app.use("/reports", reportsRouter);
app.use("/plans", plansRouter);
app.use("/friends", friendsRouter);
app.use("/feed", feedRouter);

/** GET /health — confirms the server is running. */
app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
/** GET /health/db — server can reach the database. */
app.get("/health/db", async (_req, res) => {
  try {
    await pool.query("select 1");
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
});

// last stop for errors passed to next(): Express's default page is HTML with a stack trace
app.use(
  (err: { type?: string }, req: Request, res: Response, _next: NextFunction) => {
    if (err.type === "entity.parse.failed") {
      return res.status(422).json({ message: "Body must be valid JSON" });
    }
    // express.json() rejects bodies over 100kb
    if (err.type === "entity.too.large") {
      return res.status(413).json({ message: "Request body is too large" });
    }
    console.error(req.method, req.originalUrl.split("?")[0], err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  },
);
