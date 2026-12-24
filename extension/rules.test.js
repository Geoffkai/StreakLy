import assert from "node:assert/strict";
import { test } from "node:test";
import { allow, countTime, dayOf, giveMore, patternFor, pauseFor, readSession, siteFrom, siteOf, studying, usageOn, validLimit } from "./rules.js";

const MIN = 60_000;
const NOW = new Date(2026, 11, 24, 15, 0).getTime();
const APP = "https://streakly-ashen-two.vercel.app";
const timer = (start = NOW, more = {}) => JSON.stringify({ topicId: "t1", topicName: "Limits", startedAt: new Date(start).toISOString(), ...more });
const pomodoro = (start = NOW, more = {}) => JSON.stringify({ topicId: "t1", topicName: "Limits", phase: "focus", phaseStart: start, ...more });
const state = (more = {}) => ({ sessions: {}, allowed: {}, limit: null, usage: null, ...more });

test("siteFrom reads what people type", () => {
  for (const typed of ["youtube.com", " https://www.YouTube.com/watch?v=1 ", "http://youtube.com:8080", "youtube.com.", "www.youtube.com"])
    assert.equal(siteFrom(typed), "youtube.com", typed);
  assert.equal(siteFrom("m.facebook.com"), "m.facebook.com");
  assert.equal(siteFrom("bücher.de"), "xn--bcher-kva.de");
  assert.equal(siteFrom("127.0.0.1.nip.io"), "127.0.0.1.nip.io");
});

test("siteFrom refuses what isn't a site, and StreakLy itself", () => {
  for (const typed of ["", "youtube", "com", "you tube.com", "192.168.1.1", "[::1]", "chrome://settings", "file:///c:/a", "javascript:alert(1)", "*.com", "a..b", APP, "vercel.app", "localhost:5173"])
    assert.equal(siteFrom(typed), null, typed);
});

test("a site covers its subdomains and nothing that only looks like it", () => {
  assert.equal(patternFor("youtube.com"), "*://*.youtube.com/*");
  const sites = ["youtube.com", "x.com"];
  assert.equal(siteOf("https://m.youtube.com/a", sites), "youtube.com");
  assert.equal(siteOf("https://x.com/", sites), "x.com");
  for (const url of ["https://notyoutube.com/", "https://netflix.com/", "https://youtube.com.evil.io/", "about:blank", undefined])
    assert.equal(siteOf(url, sites), null, String(url));
});

test("readSession takes the app's timers and drops anything broken", () => {
  assert.deepEqual(readSession(timer(), null), { kind: "timer", start: NOW, topicId: "t1", topic: "Limits" });
  assert.deepEqual(readSession(null, pomodoro()), { kind: "pomodoro", start: NOW, topicId: "t1", topic: "Limits" });
  assert.equal(readSession(timer(NOW, { topicName: undefined }), null).topic, "");
  assert.equal(readSession(timer(NOW, { topicId: "x".repeat(999) }), null).topicId.length, 64);
  assert.equal(readSession(timer(NOW, { topicId: { toString: 1, valueOf: 1 } }), null), null);
  for (const [a, b] of [[null, null], ["{", null], ["5", null], [timer(NOW, { startedAt: "x" }), null], [null, pomodoro(NOW, { phase: "break" })], [null, pomodoro("5")], [{}, 7]])
    assert.equal(readSession(a, b), null);
});

test("a stopwatch counts for 4 hours and a Pomodoro block for 25 minutes", () => {
  const t = { [APP]: readSession(timer(), null) };
  assert.ok(studying(t, NOW + 239 * MIN));
  assert.equal(studying(t, NOW + 240 * MIN), null);
  const p = { [APP]: null, other: readSession(null, pomodoro()) };
  assert.ok(studying(p, NOW + 25 * MIN - 1));
  assert.equal(studying(p, NOW + 25 * MIN), null);
});

test("a session that starts in the future isn't one", () => {
  assert.equal(studying({ [APP]: readSession(timer(NOW + 5 * MIN), null) }, NOW), null);
});

test("a listed site pauses during a session until it is allowed", () => {
  const sessions = { [APP]: readSession(timer(), null) };
  const session = sessions[APP];
  assert.equal(pauseFor(state(), "youtube.com", NOW), null);
  assert.equal(pauseFor(state({ sessions }), "youtube.com", NOW), "studying");
  const allowed = allow({}, session, "youtube.com", NOW);
  assert.equal(pauseFor(state({ sessions, allowed }), "youtube.com", NOW), null);
  assert.equal(pauseFor(state({ sessions, allowed }), "x.com", NOW), "studying");
  const both = allow(allow(allowed, session, "x.com", NOW), session, "x.com", NOW);
  assert.deepEqual(Object.values(both).map((a) => a.sites), [["youtube.com", "x.com"]]);
  // the next session asks again
  const next = { [APP]: readSession(timer(NOW + 60 * MIN), null) };
  assert.equal(pauseFor(state({ sessions: next, allowed }), "youtube.com", NOW + 60 * MIN), "studying");
});

test("allowing lasts across Pomodoro blocks on the same topic that day", () => {
  const block = (start, more) => ({ [APP]: readSession(null, pomodoro(start, more)) });
  const allowed = allow({}, block(NOW)[APP], "youtube.com", NOW);
  const later = NOW + 30 * MIN;
  assert.equal(pauseFor(state({ sessions: block(later), allowed }), "youtube.com", later), null);
  assert.equal(pauseFor(state({ sessions: block(later, { topicId: "t2" }), allowed }), "youtube.com", later), "studying");
  const tomorrow = NOW + 24 * 60 * MIN;
  assert.equal(pauseFor(state({ sessions: block(tomorrow), allowed }), "youtube.com", tomorrow), "studying");
});

test("allowing a site for one topic keeps it allowed for another, and yesterday's are dropped", () => {
  const block = (topicId, start = NOW) => readSession(null, pomodoro(start, { topicId }));
  let allowed = allow({}, block("t1"), "youtube.com", NOW);
  allowed = allow(allowed, block("t2"), "youtube.com", NOW);
  assert.equal(pauseFor(state({ sessions: { [APP]: block("t1") }, allowed }), "youtube.com", NOW), null);
  const tomorrow = NOW + 24 * 60 * MIN;
  assert.equal(Object.keys(allow(allowed, block("t1", tomorrow), "x.com", tomorrow)).length, 1);
});

test("a stopwatch running past midnight keeps what was allowed before it", () => {
  const start = new Date(2026, 11, 24, 23, 30).getTime();
  const session = readSession(timer(start), null);
  let allowed = allow({}, session, "youtube.com", start);
  allowed = allow(allowed, session, "x.com", start + 60 * MIN);
  assert.equal(pauseFor(state({ sessions: { [APP]: session }, allowed }), "youtube.com", start + 60 * MIN), null);
});

test("the newest session counts when two StreakLy addresses have one", () => {
  const old = readSession(timer(NOW - 180 * MIN, { topicName: "Old" }), null);
  const fresh = readSession(null, pomodoro());
  assert.equal(studying({ other: old, [APP]: fresh }, NOW).topic, "Limits");
  assert.equal(studying({ [APP]: fresh, other: old }, NOW).topic, "Limits");
});

test("a limit is whole minutes within a day, or none", () => {
  for (const ok of [null, 1, 1440]) assert.ok(validLimit(ok), String(ok));
  for (const bad of [0, 1441, 1.5, NaN, "30", undefined]) assert.ok(!validLimit(bad), String(bad));
});

test("time counts between check-ins only, once for two windows, and starts over each day", () => {
  let usage = countTime(null, NOW);
  assert.equal(usage.ms, 0);
  usage = countTime(usage, NOW + 5000);
  usage = countTime(usage, NOW + 7000); // a second window
  usage = countTime(usage, NOW + 10_000);
  assert.equal(usage.ms, 10_000);
  usage = countTime(usage, NOW + 60 * MIN); // away or asleep
  assert.equal(usage.ms, 10_000);
  usage = countTime(usage, NOW + 59 * MIN); // the clock went back
  assert.equal(usage.ms, 10_000);
  assert.equal(usageOn(usage, NOW + 24 * 60 * MIN).ms, 0);
});

test("the limit pauses when used up, and 5 more minutes is 5 more minutes", () => {
  const usage = { day: dayOf(NOW), ms: 30 * MIN, extraMs: 0, at: NOW };
  assert.equal(pauseFor(state({ usage }), "x.com", NOW), null);
  assert.equal(pauseFor(state({ usage, limit: 31 }), "x.com", NOW), null);
  assert.equal(pauseFor(state({ usage, limit: 30 }), "x.com", NOW), "limit");
  assert.equal(pauseFor(state({ usage, limit: 30 }), "x.com", NOW + 24 * 60 * MIN), null);
  const more = giveMore(usage, 10, NOW); // the limit was lowered to below what is used
  assert.equal(pauseFor(state({ usage: more, limit: 10 }), "x.com", NOW), null);
  assert.equal(pauseFor(state({ usage: { ...more, ms: 35 * MIN }, limit: 10 }), "x.com", NOW), "limit");
});

test("a site allowed for studying isn't held to the limit during the session", () => {
  const sessions = { [APP]: readSession(timer(), null) };
  const allowed = allow({}, sessions[APP], "youtube.com", NOW);
  const usage = { day: dayOf(NOW), ms: 99 * MIN, extraMs: 0, at: NOW };
  assert.equal(pauseFor(state({ sessions, allowed, usage, limit: 30 }), "youtube.com", NOW), null);
});
