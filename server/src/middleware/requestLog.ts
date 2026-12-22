import type { RequestHandler } from "express";

/** One JSON line per request. Logs the path only, never the query string (may hold tokens). */
export const requestLog: RequestHandler = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const path = req.originalUrl.split("?")[0];
    // health checks poll constantly and would drown the real traffic
    if (path === "/health" || path === "/health/db") return;
    console.log(
      JSON.stringify({
        method: req.method,
        path,
        status: res.statusCode,
        ms: Date.now() - start,
        user: res.locals.userId ?? null,
      }),
    );
  });
  next();
};
