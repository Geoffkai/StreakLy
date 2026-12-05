import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";

/**
 * Express middleware: only lets requests with a valid Supabase token through.
 *
 * Expects `Authorization: Bearer <access_token>`. On success, sets
 * `res.locals.userId` for the route handler.
 *
 * @returns 401 if the header is missing or the token is invalid or expired.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  //1. Expected format: "Bearer <token>".
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];

  //2. Reject if the header missing, not "Bearer", or has no token
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return res
      .status(401)
      .json({ message: "Missing or invalid Authorization header" });
  }

  try {
    // Asks Supabase instead of only checking the signature locally, so a
    // deleted user or ended session is rejected before the token expires.
    const { data, error } = await supabase.auth.getUser(token);

    if (!data.user || error) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }

    res.locals.userId = data.user.id;
    next();
  } catch (err) {
    console.error(err);
    next(err);
  }
}
