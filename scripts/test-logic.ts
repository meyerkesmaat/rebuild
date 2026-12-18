// Logic checks for the program, progression and body engines. Run: npm test
import assert from "node:assert/strict";
import { basePlan, dayKey, missedDay, nextFreeDay, phase, sessionPlan } from "../src/lib/program.ts";
import { plan, sessionPRs } from "../src/lib/progression.ts";
import { calorieAdvice, trendMap, verdictAt } from "../src/lib/body.ts";
import { DEFAULT_PROFILE, type Ctx, type Profile, type Session } from "../src/lib/types.ts";
import { addDays } from "../src/lib/dates.ts";
import { reminderMessage } from "../src/lib/reminders.ts";

const profile: Profile = { ...DEFAULT_PROFILE, setupDone: true, clearance: "2026-12-15", holdKg: 67 };
const ctx = (over: Partial<Ctx> = {}): Ctx => ({ profile, sessions: {}, body: {}, today: "2027-01-20", ...over });
const ses = (date: string, day: string, sets: Record<string, [number, number, number?][]>, extra: Partial<Session> = {}): Session => ({
  id: `s-${date}-${day}`, date, day, swaps: {}, notes: {}, flags: {}, skipped: {},
  sets: Object.fromEntries(Object.entries(sets).map(([id, a]) => [id, a.map(([w, r, rpe]) => ({ w: String(w), r: String(r), rpe: rpe == null ? "" : String(rpe), done: true }))])),
  ...extra
});
let n = 0; const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok -", name); };

t("phases", () => {
  assert.equal(phase(profile, "2026-12-14").key, "recovery");
  assert.equal(phase(profile, "2026-12-15").name, "Re-entry");
  assert.equal(phase(profile, "2027-01-04").name, "Build 1");
  assert.equal(phase(profile, "2027-02-08").deload, true);
  assert.equal(phase(profile, "2027-02-15").name, "Build 2");
});
t("low volume: never more than 2 sets", () => {
  for (let d = "2026-12-15"; d < "2027-04-01"; d = addDays(d, 1)) for (const it of basePlan(profile, d, dayKey(profile, d))) assert.ok(it.sets <= 2, `${d} ${it.id} ${it.sets}`);
});
t("no missing equipment in the plan", () => {
  for (let d = "2027-01-04"; d < "2027-04-01"; d = addDays(d, 1)) for (const it of basePlan(profile, d, dayKey(profile, d))) assert.ok(!["belt", "pendulum", "tbar", "sealrow"].includes(it.id));
});
t("weight up when top set hits the top of the range", () => {
  const c = ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 10, 10], [62.5, 9, 10]] }) } });
  const p = plan(c, basePlan(profile, "2027-01-11", "pull")[0], "2027-01-11");
  assert.equal(p.badge, "up"); assert.equal(p.ws[0], 72.5); assert.equal(p.ws[1], 65);
});
t("custom weight step is used", () => {
  const c = ctx({ profile: { ...profile, steps: { latpd: 5 } }, sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 10, 10], [62.5, 9, 10]] }) } });
  const p = plan(c, basePlan(c.profile, "2027-01-11", "pull")[0], "2027-01-11");
  assert.equal(p.ws[0], 75);
});
t("hold and beat reps in between", () => {
  const c = ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 9, 10], [62.5, 10, 10]] }) } });
  const p = plan(c, basePlan(profile, "2027-01-11", "pull")[0], "2027-01-11");
  assert.equal(p.badge, "hold"); assert.equal(p.ws[0], 70); assert.equal(p.ws[1], 65); assert.equal(p.reps[0], "10");
});
t("drop when below the range", () => {
  const c = ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 6, 10]] }) } });
  assert.equal(plan(c, basePlan(profile, "2027-01-11", "pull")[0], "2027-01-11").badge, "down");
});
t("pain flag makes it one step lighter", () => {
  const c = ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 10, 10]] }, { flags: { latpd: true } }) } });
  const p = plan(c, basePlan(profile, "2027-01-11", "pull")[0], "2027-01-11");
  assert.equal(p.badge, "flag"); assert.equal(p.ws[0], 67.5);
});
t("re-entry chest cap allows one step", () => {
  const c = ctx({ sessions: { a: ses("2026-12-15", "push", { mpress: [[20, 12, 5], [20, 12, 5]] }) } });
  const p = plan(c, basePlan(profile, "2026-12-22", "push")[0], "2026-12-22");
  assert.equal(p.ws[0], 22.5);
});
t("light day drops back-off sets", () => {
  const s = ses("2027-01-11", "pull", {}, { light: true });
  assert.equal(sessionPlan(profile, "2027-01-11", "pull", s)[0].sets, 1);
});
t("order and skip", () => {
  const s = ses("2027-01-11", "pull", {}, { order: ["wrist", "latpd"], skipped: { sacr: true } });
  const pl = sessionPlan(profile, "2027-01-11", "pull", s);
  assert.equal(pl[0].id, "wrist"); assert.equal(pl.find(x => x.id === "sacr")!.skipped, true);
});
t("your own replacement for a 'not in my gym' exercise is used", () => {
  const pr = { ...profile, unavailable: { latpd: true }, replacements: { latpd: "mrow" } };
  assert.equal(basePlan(pr, "2027-01-11", "pull")[0].id, "mrow");
});
t("missed day detection and free day", () => {
  const m = missedDay(profile, {}, "2027-01-13");
  assert.deepEqual(m, { date: "2027-01-11", dk: "pull" });
  assert.equal(nextFreeDay(profile, "2027-01-13"), "2027-01-14");
});
t("PRs", () => {
  const a = ses("2027-01-04", "pull", { latpd: [[70, 9]] }), b = ses("2027-01-11", "pull", { latpd: [[72.5, 8]] });
  assert.equal(sessionPRs({ a, b }, b)[0].kind, "weight");
});
t("body trend, verdict and calories", () => {
  const body: Ctx["body"] = {};
  for (let i = 27; i >= 0; i--) { const d = addDays("2027-01-20", -i); body[d] = { date: d, w: 67 + (27 - i) * 0.035, kcal: 2600 }; }
  const tm = trendMap(body, "2027-01-20");
  const v = verdictAt(profile, body, tm, "2027-01-20");
  assert.ok(v && v.k === "ok", JSON.stringify(v));
  const ca = calorieAdvice(profile, body, "2027-01-20");
  assert.equal(ca.src, "tdee"); assert.ok(ca.target! > 2000 && ca.target! < 3000);
});
t("reminders fire only when something is open", () => {
  const date = "2027-01-11"; // a Monday, Pull day
  const empty = ctx({ today: date });
  assert.ok(reminderMessage("weigh", empty, {}, date));
  assert.equal(reminderMessage("weigh", ctx({ body: { [date]: { date, w: 67 } } }), {}, date), null);
  assert.equal(reminderMessage("workout", empty, {}, date)!.title, "Pull day");
  assert.equal(reminderMessage("workout", ctx({ sessions: { [`s-${date}-pull`]: ses(date, "pull", { latpd: [[70, 9]] }) } }), {}, date), null);
  assert.equal(reminderMessage("workout", empty, {}, "2027-01-17"), null); // Sunday rest
  assert.ok(reminderMessage("food", ctx({ body: { [date]: { date, kcal: 2500 } } }), {}, date)!.body.includes("protein"));
  const body: Ctx["body"] = {}; for (let i = 1; i <= 4; i++) { const d = addDays(date, -i); body[d] = { date: d, w: 67 }; }
  assert.ok(reminderMessage("streak", ctx({ body }), {}, date)!.title.includes("4-day"));
  assert.ok(reminderMessage("checkin", ctx({ body }), {}, date));
  assert.equal(reminderMessage("checkin", ctx({ body }), { [date]: { id: date } as never }, date), null);
});
console.log(`\n${n} checks passed`);
// Google Health parsing, against the response shapes in Google's docs (aggregate-data, reference).
import { dateOf, firstNumber, rhrDelta, sleepScore, fmtSleep } from "../src/lib/ghParse.ts";
t("google health parsing", () => {
  assert.equal(dateOf({ date: { year: 2026, month: 2, day: 6 } }), "2026-02-06");      // civilStartTime in dailyRollUp
  assert.equal(dateOf({ year: 2026, month: 12, day: 1 }), "2026-12-01");               // dailyRestingHeartRate.date
  assert.equal(dateOf("2026-03-04T07:12:00"), "2026-03-04");                           // civil time as string
  assert.equal(firstNumber({ countSum: "3822" }), 3822);                               // steps rollup
  assert.equal(firstNumber({ kcalSum: 412.5 }), 412.5);                                // calories rollup (name undocumented)
  assert.equal(sleepScore(407), 3); assert.equal(fmtSleep(407), "6h 47m");
  const days: Record<string, { rhr?: number }> = {}; for (let i = 1; i <= 7; i++) days[addDays("2026-12-08", -i)] = { rhr: 56 };
  days["2026-12-08"] = { rhr: 62 };
  assert.equal(rhrDelta({ days, syncedAt: 0 }, "2026-12-08"), 6);
});
import { estMinutes, SHORT_MIN, thaiDay } from "../src/lib/program.ts";
import { stalled } from "../src/lib/progression.ts";
import { weekRecap } from "../src/lib/recap.ts";
import { CUES } from "../src/lib/cues.ts";
import { EX } from "../src/lib/program.ts";
t("short on time keeps the big lifts and fits ~30 min", () => {
  const date = "2027-01-11", full = sessionPlan(profile, date, "pull", ses(date, "pull", {}));
  const short = sessionPlan(profile, date, "pull", ses(date, "pull", {}, { short: true }));
  const kept = short.filter(x => !x.skipped);
  assert.ok(estMinutes(full) > SHORT_MIN && estMinutes(kept) <= SHORT_MIN, `${estMinutes(full)} → ${estMinutes(kept)}`);
  assert.ok(kept.some(x => x.id === "latpd") && short.some(x => x.dropped));
  // an exercise you already started is never dropped
  const started = sessionPlan(profile, date, "pull", ses(date, "pull", { hammer: [[16, 10]] }, { short: true }));
  assert.equal(started.find(x => x.id === "hammer")!.skipped, false);
});
t("stall detector", () => {
  const mk = (w: number, r: number, i: number) => ses(addDays("2027-01-04", i * 7), "pull", { latpd: [[w, r]] });
  const flat = [mk(70, 9, 0), mk(70, 9, 1), mk(70, 8, 2), mk(70, 9, 3)];
  assert.equal(stalled(ctx({ sessions: Object.fromEntries(flat.map(s => [s.id, s])) }), "latpd", "2027-02-15"), 3);
  const moving = [mk(70, 9, 0), mk(70, 9, 1), mk(70, 8, 2), mk(72.5, 9, 3)];
  assert.equal(stalled(ctx({ sessions: Object.fromEntries(moving.map(s => [s.id, s])) }), "latpd", "2027-02-15"), null);
});
t("muay thai days and weekly recap", () => {
  const pr = { ...profile, mt: true };
  assert.ok(thaiDay(pr, "2027-01-12") && thaiDay(pr, "2027-01-14") && !thaiDay(pr, "2027-01-13"));
  const s1 = ses("2027-01-11", "pull", { latpd: [[70, 9], [62.5, 10]] }), s0 = ses("2027-01-04", "pull", { latpd: [[67.5, 9]] });
  const r = weekRecap(ctx({ profile: pr, sessions: { [s0.id]: s0, [s1.id]: s1 }, body: { "2027-01-12": { date: "2027-01-12", thai: "hard" } } }), "2027-01-17",
    { syncedAt: 0, days: { "2027-01-12": { sleepMin: 420, steps: 9000 }, "2027-01-13": { sleepMin: 480, steps: 11000 } } });
  assert.equal(r.workouts, 1); assert.equal(r.sets, 2); assert.equal(r.planned, 5); assert.equal(r.thai, 1);
  assert.equal(r.prs[0].id, "latpd"); assert.equal(r.sleepMin, 450); assert.equal(r.steps, 10000);
});
t("every exercise has form cues", () => { for (const id of Object.keys(EX)) assert.ok(CUES[id]?.length >= 2, id); });
import { blockProgress, coachLine, homeOrder, milestones, weekDots } from "../src/lib/home.ts";
t("home: coach line, milestones, block progress, order", () => {
  const date = "2027-01-11"; // Monday, Build 1 week 2, Pull
  const c0 = ctx({ today: date, sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 10, 10], [62.5, 9, 10]] }) } });
  assert.match(coachLine(c0), /Lat pulldown, neutral grip is ready to go up/);
  assert.match(coachLine(c0, { syncedAt: 0, days: { [date]: { sleepMin: 300 } } }), /Short night \(5h 00m\)/);
  assert.match(coachLine(ctx({ today: "2027-01-17" })), /Rest day/);
  const sess: Record<string, Session> = {};
  for (let i = 0; i < 10; i++) { const x = ses(addDays("2027-01-04", i), "legsA", { hack: [[i < 9 ? 75 : 80, 8]] }); sess[x.id] = x; }
  const ids = milestones(ctx({ sessions: sess })).map(m => m.id);
  assert.ok(ids.includes("w1") && ids.includes("w10") && ids.includes("r-hack-80") && !ids.includes("w25"), ids.join());
  assert.deepEqual(blockProgress(ctx({ today: date })), { label: "Build 1 · week 2 of 6", detail: "Deload in 4 weeks", total: 6, done: 2 });
  assert.equal(weekDots(ctx({ today: date })).filter(d => d.planned).length, 5);
  assert.deepEqual(homeOrder(8, false, false)[0], "body"); assert.deepEqual(homeOrder(14, true, false)[0], "today");
});
import { sumNutrition } from "../src/lib/ghParse.ts";
t("fitbit food log adds up per day", () => {
  const log = (date: string, kcal: number, protein?: number) => ({ nutritionLog: { interval: { civilStartTime: { date: { year: 2026, month: +date.slice(5, 7), day: +date.slice(8) }, time: { hours: 12 } } }, energy: { kcal }, nutrients: protein ? [{ nutrient: "SODIUM", quantity: { grams: 1 } }, { nutrient: "PROTEIN", quantity: { grams: protein } }] : [] } });
  const r = sumNutrition([log("2026-12-10", 650.4, 45), log("2026-12-10", 820, 52.6), log("2026-12-11", 300), log("2026-11-30", 999, 99), { steps: {} }], "2026-12-01");
  assert.deepEqual(r, { "2026-12-10": { kcal: 1470, protein: 98 }, "2026-12-11": { kcal: 300, protein: 0 } });
});
import { e1Trend, prBoard } from "../src/lib/progression.ts";
import { monthRecap } from "../src/lib/recap.ts";
t("PR board, trend and monthly summary", () => {
  const a = ses("2026-10-20", "legsA", { hack: [[90, 8]] }), b = ses("2026-11-03", "legsA", { hack: [[100, 6], [90, 10]] }), c = ses("2026-11-17", "legsA", { hack: [[100, 8]] });
  const all = { [a.id]: a, [b.id]: b, [c.id]: c };
  const row = prBoard(all).find(r => r.id === "hack")!;
  assert.deepEqual(row.heaviest, { w: 100, r: 8, date: "2026-11-17" }); assert.equal(row.best.date, "2026-11-17");
  assert.equal(e1Trend(all, "hack", "2026-11-30").length, 3);
  const body: Ctx["body"] = { "2026-11-02": { date: "2026-11-02", w: 67, waist: 80 }, "2026-11-28": { date: "2026-11-28", w: 68, waist: 80.5 } };
  const m = monthRecap(ctx({ sessions: all, body }), "2026-11");
  assert.equal(m.workouts, 2); assert.ok(m.prs >= 1); assert.equal(m.waist, 0.5); assert.ok(m.trend! > 0);
  assert.deepEqual(m.lifts, [{ id: "hack", from: 114, to: 127 }]);
});
console.log(`${n} checks passed (incl. Google Health parsing)`);
