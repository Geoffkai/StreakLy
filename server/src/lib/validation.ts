export function parseName(value: unknown): string | null {
  const parsedNamed = typeof value === "string" ? value.trim() : null;
  const returnedNamed = parsedNamed === "" ? null : parsedNamed;

  return returnedNamed;
}
