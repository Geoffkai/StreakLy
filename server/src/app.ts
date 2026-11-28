import "dotenv/config";
import cors from "cors";
import express from "express";
import { pool } from "./config/db";
import { requireAuth } from "./middleware/requireAuth";
import subjectsRouter from "./subjects/subjects.routes";
import topicsRouter from "./topics/topics.routes";
import sessionsRouter from "./sessions/sessions.routes";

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
