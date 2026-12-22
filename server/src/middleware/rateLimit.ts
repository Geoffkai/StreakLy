import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

// tests set RATE_LIMIT=off; read at request time so a test can switch it back on
const off = () => process.env.RATE_LIMIT === "off";

// replies with the same { message } body the client already shows for errors
const tooMany =
  (message: string): RequestHandler =>
  (_req, res) => {
    res.status(429).json({ message });
  };

const base = { standardHeaders: "draft-8", legacyHeaders: false } as const;

/** Limits per logged-in user. Mount after requireAuth, which sets res.locals.userId. */
export function userLimiter(opts: {
  windowMs: number;
  limit: number;
  message: string;
  methods?: string[]; // only these methods are counted; default is all
}): RequestHandler {
  return rateLimit({
    ...base,
    windowMs: opts.windowMs,
    limit: opts.limit,
    keyGenerator: (_req, res) => {
      // a limiter mounted before requireAuth must fail loudly, not share one bucket
      if (!res.locals.userId) throw new Error("userLimiter must be mounted after requireAuth");
      return String(res.locals.userId);
    },
    skip: (req) => off() || (opts.methods !== undefined && !opts.methods.includes(req.method)),
    handler: tooMany(opts.message),
  });
}

const isHealth = (path: string) => path === "/health" || path === "/health/db";

/** Broad per-ip cap. Health checks are exempt so uptime pings never get blocked. */
export function makeIpLimiter(limit: number): RequestHandler {
  return rateLimit({
    ...base,
    windowMs: 15 * 60 * 1000,
    limit,
    skip: (req) => off() || isHealth(req.path),
    handler: tooMany("Too many requests, please try again later"),
  });
}

export const ipLimiter = makeIpLimiter(3000);

export const writeLimiter = userLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: "Too many changes, please slow down",
  methods: ["POST", "PUT", "PATCH", "DELETE"],
});

export const searchLimiter = userLimiter({
  windowMs: 60 * 1000,
  limit: 30,
  message: "Too many searches, please wait a minute",
});

export const friendRequestLimiter = userLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: "Too many friend requests, please try again later",
});
