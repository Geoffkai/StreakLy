import { describe, expect, test } from "vitest";
import { rankTopics } from "./priority";

const TODAY = "2026-12-22";
type Topic = Parameters<typeof rankTopics>[0][number];

// one unfinished 2h topic of a 3-unit subject with no exam, never studied
function topic(name: string, subject: string, over: Partial<Topic> = {}): Topic {
  return {
    topic_id: `${subject}-${name}`,
    topic_name: name,
    subject_id: subject,
    subject_name: subject,
    estimated_hours: 2,
    actual_seconds: 0,
    units: 3,
    exam_date: null,
    last_studied: null,
    study_url: null,
    next_note: null,
    next_note_at: null,
    ...over,
  };
}

const subjects = (topics: Topic[]) => rankTopics(topics, TODAY).map((r) => r.topic.subject_name);
const scoreOf = (topics: Topic[]) => rankTopics(topics, TODAY)[0].score;

describe("score", () => {
  test("adds up exam nearness, pace, units and neglect", () => {
    // 50 * (1 - 15/30) + 25 * (30h / 15 days) / 3 + 15 * 5/5 + 10 * 7/14
    const t = topic("A", "Math", {
      estimated_hours: 30,
      units: 5,
      exam_date: "2027-01-06",
      last_studied: "2026-12-15",
    });
    expect(scoreOf([t])).toBeCloseTo(25 + 50 / 3 + 15 + 5);
  });

  test("caps pace at 3h a day and units at 5", () => {
    // 0 exam + 25 (600h over 30 days) + 15 + 10 (never studied)
    expect(scoreOf([topic("A", "Math", { estimated_hours: 600, units: 9 })])).toBeCloseTo(50);
  });

  test("treats missing fields like an unset subject (older API)", () => {
    const old = topic("A", "Math", { units: undefined, exam_date: undefined, last_studied: undefined });
    const unset = topic("A", "Math", { units: null });
    expect(scoreOf([old])).toBeCloseTo(scoreOf([unset]));
    expect(scoreOf([unset])).toBeCloseTo(scoreOf([topic("A", "Math")]));
  });

  test("never counts a future study date against the subject", () => {
    const t = topic("A", "Math", { last_studied: "2026-12-30", actual_seconds: 60 });
    expect(scoreOf([t])).toBeCloseTo(scoreOf([{ ...t, last_studied: TODAY }]));
  });

  test("an exam date 60 days out never lowers a score", () => {
    for (const estimated_hours of [1, 40, 300]) {
      const without = topic("A", "Math", { estimated_hours });
      expect(scoreOf([{ ...without, exam_date: "2027-02-20" }])).toBeGreaterThanOrEqual(scoreOf([without]));
    }
  });
});

describe("order of subjects", () => {
  test("a near exam beats a bigger workload", () => {
    expect(
      subjects([
        topic("A", "Big", { estimated_hours: 60 }),
        topic("A", "Soon", { exam_date: "2026-12-27" }),
      ]),
    ).toEqual(["Soon", "Big"]);
  });

  test("an exam today with 1h left beats an exam in 10 days with 30h left", () => {
    expect(
      subjects([
        topic("A", "Later", { exam_date: "2027-01-01", estimated_hours: 30, units: 5 }),
        topic("A", "Now", { exam_date: TODAY, estimated_hours: 1, units: 1, last_studied: TODAY }),
      ]),
    ).toEqual(["Now", "Later"]);
  });

  test("exams 0 to 3 days away go soonest first, whatever the score", () => {
    expect(
      subjects([
        topic("A", "Three", { exam_date: "2026-12-25", estimated_hours: 100, units: 5 }),
        topic("A", "One", { exam_date: "2026-12-23", units: 1, last_studied: TODAY }),
      ]),
    ).toEqual(["One", "Three"]);
  });

  test("a past exam counts for nothing", () => {
    const past = topic("A", "Past", { exam_date: "2026-12-21" });
    expect(scoreOf([past])).toBeCloseTo(scoreOf([topic("A", "Past")]));
    expect(subjects([past, topic("A", "Coming", { exam_date: "2027-01-10" })])).toEqual(["Coming", "Past"]);
  });

  test("with no exams or units, ties go by subject name whatever the input order", () => {
    const list = [topic("A", "Subject 10", { units: null }), topic("A", "Subject 2", { units: null })];
    expect(subjects(list)).toEqual(["Subject 2", "Subject 10"]);
    expect(subjects([...list].reverse())).toEqual(["Subject 2", "Subject 10"]);
  });
});

describe("which topic", () => {
  test("one entry per subject, skipping finished topics", () => {
    const ranked = rankTopics(
      [
        topic("A", "Math", { actual_seconds: 7200 }),
        topic("B", "Math"),
        topic("C", "Math"),
        topic("A", "Bio", { actual_seconds: 9000 }),
      ],
      TODAY,
    );
    expect(ranked.map((r) => r.topic.topic_name)).toEqual(["B"]);
  });

  test("a started topic goes before one not started", () => {
    const ranked = rankTopics([topic("A", "Math"), topic("B", "Math", { actual_seconds: 60 })], TODAY);
    expect(ranked[0].topic.topic_name).toBe("B");
  });

  test("names sort naturally", () => {
    const ranked = rankTopics([topic("Topic 10", "Math"), topic("Topic 2", "Math")], TODAY);
    expect(ranked[0].topic.topic_name).toBe("Topic 2");
  });

  test("an exam in 0 to 3 days keeps a finished subject, to review", () => {
    const done = { actual_seconds: 7200, exam_date: "2026-12-23" };
    const [first] = rankTopics([topic("Topic 10", "Math", done), topic("Topic 2", "Math", done)], TODAY);
    expect(first.topic.topic_name).toBe("Topic 2");
    expect(first.reason).toBe("Exam tomorrow · Estimate reached, review");
    expect(rankTopics([topic("A", "Math", { ...done, exam_date: "2026-12-26" })], TODAY)).toEqual([]);
  });

  test("returns nothing for no topics", () => {
    expect(rankTopics([], TODAY)).toEqual([]);
  });
});

describe("reason", () => {
  const reason = (over: Partial<Topic>) => rankTopics([topic("A", "Math", over)], TODAY)[0].reason;

  test("leads with an upcoming exam, then the subject's time left", () => {
    const left = { estimated_hours: 5, actual_seconds: 1800 };
    expect(reason({ ...left, exam_date: TODAY })).toBe("Exam today · 4h 30m left");
    expect(reason({ ...left, exam_date: "2026-12-23" })).toBe("Exam tomorrow · 4h 30m left");
    expect(reason({ ...left, exam_date: "2026-12-27" })).toBe("Exam in 5 days · 4h 30m left");
  });

  test("adds up the time left over the subject's topics", () => {
    const [first] = rankTopics(
      [topic("A", "Math"), topic("B", "Math", { actual_seconds: 3600, last_studied: TODAY }), topic("C", "Math", { actual_seconds: 9999 })],
      TODAY,
    );
    expect(first.reason).toBe("3h 00m left");
  });

  test("without an upcoming exam says how long it has been", () => {
    expect(reason({})).toBe("Not started yet · 2h 00m left");
    expect(reason({ exam_date: "2026-12-01" })).toBe("Not started yet · 2h 00m left");
    expect(reason({ last_studied: "2026-12-13", actual_seconds: 3600 })).toBe("Last studied 9 days ago · 1h 00m left");
    expect(reason({ last_studied: "2026-12-21", actual_seconds: 3600 })).toBe("1h 00m left");
    expect(reason({ last_studied: TODAY, actual_seconds: 3600 })).toBe("1h 00m left");
  });

  test("uses the latest study date of any topic in the subject", () => {
    const [first] = rankTopics(
      [topic("A", "Math"), topic("B", "Math", { actual_seconds: 7200, last_studied: "2026-12-19" })],
      TODAY,
    );
    expect(first.reason).toBe("Last studied 3 days ago · 2h 00m left");
  });

  test("never says not started when there is studied time but no date (older API)", () => {
    expect(reason({ actual_seconds: 3600, last_studied: undefined })).toBe("1h 00m left");
  });

  test("counts days across a month and year end", () => {
    expect(reason({ exam_date: "2027-03-29" })).toBe("Exam in 97 days · 2h 00m left");
  });
});

describe("skipped topics (already planned)", () => {
  const skip = (...ids: string[]) => new Set(ids);

  test("only limits which topic is picked", () => {
    const list = [topic("A", "Math"), topic("B", "Math")];
    const [first] = rankTopics(list, TODAY, skip("Math-A"));
    expect(first.topic.topic_name).toBe("B");
    expect(first.score).toBeCloseTo(scoreOf(list));
  });

  test("the reason counts skipped topics", () => {
    const [first] = rankTopics(
      [topic("A", "Math", { actual_seconds: 3600, last_studied: "2026-12-19" }), topic("B", "Math")],
      TODAY,
      skip("Math-A"),
    );
    expect(first.reason).toBe("Last studied 3 days ago · 3h 00m left");
  });

  test("drops a subject whose only unfinished topics are skipped, rather than pick a finished one", () => {
    const list = [topic("A", "Math"), topic("B", "Math", { actual_seconds: 7200 })];
    expect(rankTopics(list, TODAY, skip("Math-A"))).toEqual([]);
  });

  test("an urgent subject reviews a topic that is not skipped", () => {
    const soon = { exam_date: "2026-12-23" };
    const list = [topic("A", "Math", { ...soon, actual_seconds: 7200 }), topic("B", "Math", { ...soon, actual_seconds: 7200 })];
    expect(rankTopics(list, TODAY, skip("Math-A"))[0].topic.topic_name).toBe("B");
  });

  test("drops an urgent subject with every topic skipped", () => {
    const list = [topic("A", "Math", { exam_date: TODAY }), topic("A", "Bio")];
    expect(rankTopics(list, TODAY, skip("Math-A")).map((r) => r.topic.subject_name)).toEqual(["Bio"]);
  });
});

// estimates are stored to 0.01 h, so a few seconds can be left over after the whole estimate is studied
test("counts a topic with under 30 seconds left as done", () => {
  const t = (actual_seconds: number) => topic("A", "Math", { estimated_hours: 1.17, actual_seconds });
  expect(rankTopics([t(4200)], TODAY)).toEqual([]);
  expect(rankTopics([t(4182)], TODAY)).toHaveLength(1);
});
