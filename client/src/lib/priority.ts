import type { Json, TopicProgressResponse } from "../../../server/src/contract/api";
import { formatDuration } from "./dates";

// what to study next: one suggested topic per subject, most pressing subject first.
// a subject scores 0-100: exam nearness, workload pace, units and neglect

type Topic = Json<TopicProgressResponse>["topics"][number];

const EXAM_POINTS = 50;
const EXAM_HORIZON_DAYS = 30; // an exam further off scores nothing; also the pace window without one
const URGENT_DAYS = 3; // exams this close go first, whatever the score
const PACE_POINTS = 25;
const PACE_CAP_HOURS = 3; // hours a day that already counts as the heaviest load
const UNIT_POINTS = 15;
const UNIT_CAP = 5;
const DEFAULT_UNITS = 3; // for subjects without units
const NEGLECT_POINTS = 10;
const NEGLECT_CAP_DAYS = 14; // also what a never-studied subject counts as

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
// estimates are stored to 0.01 h (36 s), so under 30 s left counts as done
const secondsLeft = (t: Topic) => {
  const left = t.estimated_hours * 3600 - t.actual_seconds;
  return left < 30 ? 0 : left;
};

// both "YYYY-MM-DD" parse as UTC midnight, so a daylight-saving change can't shift a day
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

function examLabel(days: number) {
  if (days === 0) return "Exam today";
  return days === 1 ? "Exam tomorrow" : `Exam in ${days} days`;
}

// null when the subject has nothing to suggest. skipped topics still count in every figure
function rankSubject(topics: Topic[], today: string, skip?: ReadonlySet<string>) {
  const { exam_date, units } = topics[0]; // the same on every topic of a subject
  const examDays = exam_date == null ? -1 : daysBetween(today, exam_date);
  const daysLeft = examDays >= 0 ? examDays : null; // a passed exam is no exam
  const urgent = daysLeft !== null && daysLeft <= URGENT_DAYS;

  const pickable = skip ? topics.filter((t) => !skip.has(t.topic_id)) : topics;
  const unfinished = pickable.filter((t) => secondsLeft(t) > 0);
  // a started topic first, then by name. with nothing left to do, an exam this close still gets a review
  const [topic] = (unfinished.length > 0 ? unfinished : urgent ? [...pickable] : []).sort(
    (a, b) => Number(b.actual_seconds > 0) - Number(a.actual_seconds > 0) || byName(a.topic_name, b.topic_name),
  );
  if (!topic) return null;

  const left = topics.reduce((sum, t) => sum + secondsLeft(t), 0);
  const lastStudied = topics.reduce((latest, t) => ((t.last_studied ?? "") > latest ? t.last_studied! : latest), "");
  const daysAgo = lastStudied ? Math.max(0, daysBetween(lastStudied, today)) : null;

  const paceDays = Math.max(1, Math.min(daysLeft ?? EXAM_HORIZON_DAYS, EXAM_HORIZON_DAYS));
  const score =
    (daysLeft === null ? 0 : EXAM_POINTS * (1 - Math.min(daysLeft, EXAM_HORIZON_DAYS) / EXAM_HORIZON_DAYS)) +
    PACE_POINTS * (Math.min(left / 3600 / paceDays, PACE_CAP_HOURS) / PACE_CAP_HOURS) +
    UNIT_POINTS * (Math.min(units ?? DEFAULT_UNITS, UNIT_CAP) / UNIT_CAP) +
    NEGLECT_POINTS * (Math.min(daysAgo ?? NEGLECT_CAP_DAYS, NEGLECT_CAP_DAYS) / NEGLECT_CAP_DAYS);

  const parts: string[] = [];
  if (daysLeft !== null) parts.push(examLabel(daysLeft));
  else if (daysAgo === null) {
    // an older api sends no date, so studied time also rules "not started" out
    if (topics.every((t) => t.actual_seconds === 0)) parts.push("Not started yet");
  } else if (daysAgo > 1) parts.push(`Last studied ${daysAgo} days ago`);
  parts.push(left > 0 ? `${formatDuration(left)} left` : "Estimate reached, review");

  return { topic, score, reason: parts.join(" · "), urgentDays: urgent ? daysLeft : Infinity };
}

export function rankTopics(
  topics: Topic[],
  today: string,
  skip?: ReadonlySet<string>,
): { topic: Topic; score: number; reason: string }[] {
  const bySubject = new Map<string, Topic[]>();
  for (const t of topics) bySubject.set(t.subject_id, [...(bySubject.get(t.subject_id) ?? []), t]);

  return [...bySubject.values()]
    .map((group) => rankSubject(group, today, skip))
    .filter((ranked) => ranked !== null)
    .sort(
      (a, b) =>
        // Infinity - Infinity is NaN, which falls through to the score like a 0
        a.urgentDays - b.urgentDays ||
        b.score - a.score ||
        byName(a.topic.subject_name, b.topic.subject_name),
    )
    .map(({ topic, score, reason }) => ({ topic, score, reason }));
}
