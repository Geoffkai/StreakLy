import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { pool } from "./config/db";
import { requireAuth } from "./middleware/requireAuth";
import subjectsRouter from "./subjects/subjects.routes";
import topicsRouter from "./topics/topics.routes";
import sessionsRouter from "./sessions/sessions.routes";
import progressRouter from "./progress/progress.routes";
import reportsRouter from "./reports/reports.routes";
import plansRouter from "./plans/plans.routes";
import friendsRouter from "./friends/friends.routes";
import feedRouter from "./feed/feed.routes";

export const app = express(); //create the app

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  }),
);
app.use(express.json()); //let it read JSON request bodies

app.get("/me", requireAuth, async (_req, res) => {
  try {
    const userId = res.locals.userId;
    const result = await pool.query("SELECT name FROM profiles WHERE id = $1", [
      userId,
    ]);

    if (!result.rows[0]) {
      return res.status(404).json({ message: "Profile not found" });
    }

    return res.status(200).json({ profile: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
});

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

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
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
  (err: { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === "entity.parse.failed") {
      return res.status(422).json({ message: "Body must be valid JSON" });
    }
    console.error(err);
    return res
      .status(500)
      .json({ ok: false, message: "Internal Server Error" });
  },
);
