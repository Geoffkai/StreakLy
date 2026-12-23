// one positioned string on a PDF page (points, y grows upward)
export type TextItem = { text: string; x: number; y: number };
export type Form5Course = { code: string; units: number | null };

// items of one table row differ by up to 1pt in y, and rows are about 10pt apart
const ROW = 4;
// "3.0", or "(2.0)" for PE and NSTP; a lab row has "---" instead
const UNITS = /^(\d+(\.\d+)?|\(\d+(\.\d+)?\))$/;
const NO_UNITS = /^-+$/;
// "CMSC 198.1", "CMSC 190-1", "PE 2 SWIM", "NSTP 1 (CWTS)": letters, a short number, at most a short suffix.
// an address or a birth date in the code column must not pass for a course
const CODE = /^[a-z][a-z .&/-]*\d{1,3}([.-]\d{1,2})?([ -]?([a-z]{1,5}|\([a-z]{1,5}\)))?$/i;

/**
 * Reads the courses off one page of a UP Form 5. Columns are found from the table's
 * headers, so the fee tables beside it are ignored.
 *
 * @returns One entry per course code, or null if the page is not a Form 5 with a whole table.
 */
export function parseForm5(items: TextItem[]): Form5Course[] | null {
  // control characters go: Postgres refuses a NUL, which would fail the whole import
  const page = items
    .map((i) => ({ ...i, text: i.text.replace(/\p{Cc}/gu, "").trim() }))
    .filter((i) => i.text);

  const subjects = page.find((i) => i.text === "SUBJECTS");
  if (!subjects || !page.some((i) => /FORM ?5/i.test(i.text))) return null;
  const header = (text: string) =>
    page.find((i) => i.text === text && Math.abs(i.y - subjects.y) <= ROW);
  const sec = header("SEC");
  const units = header("UNITS");
  if (!sec || !units) return null;

  // without the end of the table, other text on the page (personal details) could pass for courses
  const below = page.filter((i) => i.y < subjects.y - ROW);
  // the nearest total under the header, not the first in the PDF's own order
  const [end] = below.filter((i) => i.text.includes("TOTAL NUMBER OF UNITS")).sort((a, b) => b.y - a.y);
  if (!end) return null;
  const rows = below.filter((i) => i.y > end.y + ROW);
  const codes = rows
    .filter((i) => i.x < (subjects.x + sec.x) / 2 && CODE.test(i.text))
    .sort((a, b) => b.y - a.y);

  // half the SEC-to-UNITS gap: a numeric section must not pass for the units
  const reach = (units.x - sec.x) / 2;
  const courses = new Map<string, Form5Course>();
  for (const code of codes) {
    const [cell] = rows
      .filter(
        (i) =>
          Math.abs(i.y - code.y) <= ROW &&
          Math.abs(i.x - units.x) < reach &&
          (UNITS.test(i.text) || NO_UNITS.test(i.text)),
      )
      .sort((a, b) => Math.abs(a.x - units.x) - Math.abs(b.x - units.x));
    // every course row fills its UNITS cell, with a number or dashes
    if (!cell) continue;
    // rounded like the server does, so the list shows what will be saved
    const value = UNITS.test(cell.text) ? Math.round(Number(cell.text.replace(/[()]/g, "")) * 10) / 10 : null;
    // the server takes units above 0 and up to 30
    const found = value !== null && value > 0 && value <= 30 ? value : null;

    // a lecture row and its lab row are one course: keep the units whichever row has them
    const key = code.text.toLowerCase();
    const course = courses.get(key);
    if (!course) courses.set(key, { code: code.text, units: found });
    else course.units ??= found;
  }
  return [...courses.values()];
}
