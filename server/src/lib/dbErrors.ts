import { DatabaseError } from "pg";

// 23505 = unique violation, e.g. this user already has a subject with this name.
export function isDuplicate(value: unknown): boolean {
  return value instanceof DatabaseError && value.code === "23505";
}

// 22P02 = invalid UUID text (/subjects/abc). Callers treat it like an id that doesn't exist (404).
export function isInvalidId(value: unknown): boolean {
  return value instanceof DatabaseError && value.code === "22P02";
}
