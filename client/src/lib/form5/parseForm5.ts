// one positioned string on a PDF page (points, y grows upward)
export type TextItem = { text: string; x: number; y: number };
export type Form5Course = { code: string; units: number | null };

// items of one table row differ by up to 1pt in y, and rows are about 10pt apart
const ROW = 4;
// "3.0", or "(2.0)" for PE and NSTP; a lab row has "---" instead
const UNITS = /^(\d+(\.\d+)?|\(\d+(\.\d+)?\))$/;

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
  const end = page.find((i) => i.text.includes("TOTAL NUMBER OF UNITS"));
  if (!end) return null;
  const rows = page.filter((i) => i.y < subjects.y - ROW && i.y > end.y + ROW);
  const codes = rows
    .filter((i) => i.x < (subjects.x + sec.x) / 2 && /[a-z]/i.test(i.text) && /\d/.test(i.text))
    .sort((a, b) => b.y - a.y);

  // half the SEC-to-UNITS gap: a numeric section must not pass for the units
  const reach = (units.x - sec.x) / 2;
  const courses = new Map<string, Form5Course>();
  for (const code of codes) {
    const [cell] = rows
      .filter(
        (i) => Math.abs(i.y - code.y) <= ROW && Math.abs(i.x - units.x) < reach && UNITS.test(i.text),
      )
      .sort((a, b) => Math.abs(a.x - units.x) - Math.abs(b.x - units.x));
    const value = cell ? Number(cell.text.replace(/[()]/g, "")) : null;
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
