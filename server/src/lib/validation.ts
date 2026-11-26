export function parseName(value: unknown): string | null {
  const parsedNamed = typeof value === "string" ? value.trim() : null;
  const returnedNamed = parsedNamed === "" ? null : parsedNamed;

  return returnedNamed;
}

export function parseHours(value: unknown): number | null {
  // hours must fit numeric(5,2) and be above zero (NFR_3)
  if (typeof value !== "number") {
    return null;
  }

  //TypeScript knows 'value' is a number from here on
  if (value <= 0 || value > 999.99) {
    return null;
  }

  return value;
}
