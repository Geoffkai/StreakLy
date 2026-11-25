import { DatabaseError } from "pg";

export function isDuplicate(value: unknown): boolean {
  return value instanceof DatabaseError && value.code === "23505";
}

//Not a valid uuid code (/subjects/abc)
export function isInvalidId(value: unknown): boolean {
  return value instanceof DatabaseError && value.code === "22P02";
}
