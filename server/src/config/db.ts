import { Pool } from "pg";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing in .env");
}

// NOTE: This connects directly, not through the Supabase API, so Row Level
// Security does not protect these queries. Always filter by res.locals.userId.

/**
 * Shared PostgreSQL pool. A pool reuses open connections instead of
 * opening a new one for every query.
 *
 * @throws If DATABASE_URL is missing from server/.env.
 */
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
