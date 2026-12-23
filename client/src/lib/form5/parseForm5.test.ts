import { describe, expect, it } from "vitest";
import { parseForm5, type TextItem } from "./parseForm5";

// invented courses and names, laid out like a Form 5 (PDF points, y grows upward)
const item = (text: string, x: number, y: number): TextItem => ({ text, x, y });

const head = [
  item("UP FORM5. CERTIFICATE OF REGISTRATION", 87, 532),
  item("SUBJECTS", 56, 458),
  item("SEC", 140, 458),
  item("UNITS", 187, 458),
  item("DAYS", 248, 458),
];
const total = [item("TOTAL NUMBER OF UNITS", 19, 240), item("14.0", 280, 232)];

function row(y: number, code: string, section: string, units: string) {
  return [item(code, 18, y), item(section, 143, y), item(units, 191, y), item("T F", 227, y + 1)];
}

const parse = (...rows: TextItem[][]) => parseForm5([...head, ...rows.flat(), ...total]);

describe("parseForm5", () => {
  it("reads each course code with its units", () => {
    expect(parse(row(444, "BIO 101", "A", "3.0"), row(434, "KAS 1", "E", "3.0"))).toEqual([
      { code: "BIO 101", units: 3 },
      { code: "KAS 1", units: 3 },
    ]);
  });

  it("merges a lecture row and its lab row, in either order", () => {
    const merged = [
      { code: "BIO 101", units: 3 },
      { code: "MATH 21", units: 5 },
    ];
    expect(
      parse(
        row(444, "BIO 101", "A", "3.0"),
        row(434, "BIO 101", "A1", "---"),
        row(424, "MATH 21", "Hy", "---"),
        row(414, "MATH 21", "K", "5.0"),
      ),
    ).toEqual(merged);
  });

  it("does not take a numeric section as the units of a lab row", () => {
    expect(parse(row(444, "BIO 101", "1", "---"))).toEqual([{ code: "BIO 101", units: null }]);
  });

  it("allows the items of one row to differ by 1pt in y", () => {
    const jittered = [item("BIO 101", 18, 444), item("A", 143, 445), item("3.0", 191, 443)];
    expect(parse(jittered, row(434, "KAS 1", "E", "2.0"))).toEqual([
      { code: "BIO 101", units: 3 },
      { code: "KAS 1", units: 2 },
    ]);
  });

  it("accepts a section starting left of the SEC header", () => {
    const early = [item("BIO 101", 18, 444), item("B12", 139, 444), item("3.0", 191, 444)];
    expect(parse(early)).toEqual([{ code: "BIO 101", units: 3 }]);
  });

  it("takes the number nearest the UNITS header", () => {
    const stray = item("9", 170, 444);
    expect(parse([stray], row(444, "BIO 101", "A", "3.0"))).toEqual([{ code: "BIO 101", units: 3 }]);
  });

  it("merges codes that differ only in case", () => {
    expect(parse(row(444, "BIO 101", "A", "3.0"), row(434, "Bio 101", "A1", "---"))).toEqual([
      { code: "BIO 101", units: 3 },
    ]);
  });

  it("rounds units to one decimal like the server, dropping what rounds to 0", () => {
    expect(parse(row(444, "BIO 101", "A", "1.25"), row(434, "KAS 1", "E", "0.04"))).toEqual([
      { code: "BIO 101", units: 1.3 },
      { code: "KAS 1", units: null },
    ]);
  });

  it("reads units written in parentheses (PE, NSTP)", () => {
    expect(parse(row(444, "PE 2", "GAx", "(2.0)"))).toEqual([{ code: "PE 2", units: 2 }]);
  });

  it("ignores the fee table on the same rows", () => {
    const fees = [item("Lab fee 2", 572, 444), item("700.00", 670, 444), item("5", 640, 444)];
    expect(parse(row(444, "BIO 101", "A1", "---"), fees)).toEqual([
      { code: "BIO 101", units: null },
    ]);
  });

  it("reads nothing past TOTAL NUMBER OF UNITS", () => {
    expect(parse(row(444, "BIO 101", "A", "3.0"), row(200, "REV 2", "A", "1.0"))).toEqual([
      { code: "BIO 101", units: 3 },
    ]);
  });

  it("finds the columns from the headers, wherever the table sits", () => {
    const shifted = [...head, ...row(444, "BIO 101", "A", "3.0"), ...total].map((i) =>
      item(i.text, i.x + 90, i.y - 37),
    );
    expect(parseForm5(shifted)).toEqual([{ code: "BIO 101", units: 3 }]);
  });

  it("strips control characters", () => {
    expect(parse(row(444, "BIO\u0000 101\u0007", "A", "3.0\u0000"))).toEqual([
      { code: "BIO 101", units: 3 },
    ]);
  });

  it("leaves out units the server would refuse", () => {
    expect(parse(row(444, "BIO 101", "A", "0.0"), row(434, "KAS 1", "E", "99"))).toEqual([
      { code: "BIO 101", units: null },
      { code: "KAS 1", units: null },
    ]);
  });

  it("returns an empty list for a Form 5 with no courses", () => {
    expect(parse()).toEqual([]);
  });

  it("drops a row with nothing in the UNITS column", () => {
    expect(parse([item("BIO 101", 18, 444), item("A", 143, 444)])).toEqual([]);
  });

  it("accepts the shapes a UP course code takes", () => {
    const codes = [
      "CMSC 128",
      "CMSC 198.1",
      "PE 2",
      "KAS 1",
      "NSTP 1 (CWTS)",
      "STS 1",
      "Math 21",
      "PI 100",
      "CMSC 190-1",
      "PE 2 SWIM",
    ];
    const rows = codes.map((code, n) => row(444 - n * 10, code, "A", "3.0"));
    expect(parse(...rows)?.map((c) => c.code)).toEqual(codes);
  });

  it("drops text that isn't shaped like a course code, even beside a number", () => {
    expect(
      parse(row(444, "Blk 5 Lot 2 Sample St", "A", "3.0"), row(434, "Born Jan 5 2001", "A", "3.0")),
    ).toEqual([]);
  });

  it("ends the table at the nearest total below its header, whatever the stream order", () => {
    // a second form lower on the same page, its total first in the stream
    const lower = [...row(150, "REV 2", "A", "1.0"), item("TOTAL NUMBER OF UNITS", 19, 100)];
    expect(parseForm5([...lower, ...head, ...row(444, "BIO 101", "A", "3.0"), ...total])).toEqual([
      { code: "BIO 101", units: 3 },
    ]);
  });

  it("returns null when the page is not a Form 5", () => {
    const rows = row(444, "BIO 101", "A", "3.0");
    // no Form 5 title
    expect(parseForm5([...head.slice(1), ...rows, ...total])).toBeNull();
    // title but no table
    expect(parseForm5([head[0], ...rows, ...total])).toBeNull();
    // no end marker: whatever sits below the table could pass for courses
    expect(parseForm5([...head, ...rows])).toBeNull();
  });
});
