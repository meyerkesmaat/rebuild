// Logic checks for the program, progression and body engines. Run: npm test
import assert from "node:assert/strict";
import { basePlan, dayKey, missedDay, nextFreeDay, phase, sessionPlan } from "../src/lib/program.ts";
import { plan, sessionPRs } from "../src/lib/progression.ts";
import { trendMap, verdictAt } from "../src/lib/body.ts";
import { calorieAdvice } from "../src/lib/energy.ts";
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
t("the built-in plan never uses equipment the first gym lacked", () => {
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
import { blockProgress, coachLine, milestones, weekDots } from "../src/lib/home.ts";
t("home: coach line, milestones, block progress", () => {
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
import { fatigue } from "../src/lib/progression.ts";
t("smarter progression: live back-off, small lifts, layoff, fatigue", () => {
  // live back-off: planned 72.5 / 65, but today's top set was much stronger than planned -> back-off goes up too
  const c = ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 10, 10], [62.5, 9, 10]] }) } });
  const item = basePlan(profile, "2027-01-11", "pull")[0];
  const asPlanned = plan(c, item, "2027-01-11", ses("2027-01-11", "pull", { latpd: [[72.5, 8]] }));
  assert.equal(asPlanned.ws[1], 65); assert.ok(!asPlanned.live);
  const strong = plan(c, item, "2027-01-11", ses("2027-01-11", "pull", { latpd: [[77.5, 9]] }));
  assert.ok(strong.live && +strong.ws[1] > 65 && +strong.ws[1] < 77.5, String(strong.ws[1]));
  const weak = plan(c, item, "2027-01-11", ses("2027-01-11", "pull", { latpd: [[72.5, 5]] }));
  assert.ok(weak.live && +weak.ws[1] < 65, String(weak.ws[1]));
  // small lifts: 6 kg with 1 kg steps is a 17% jump -> first build reps past the range
  const lat = basePlan(profile, "2027-01-12", "push").find(x => x.id === "lat")!;
  const p15 = plan(ctx({ sessions: { a: ses("2027-01-05", "push", { lat: [[6, 15], [6, 13]] }) } }), lat, "2027-01-12");
  assert.equal(p15.badge, "hold"); assert.equal(p15.ws[0], 6); assert.equal(p15.reps[0], "16");
  const p17 = plan(ctx({ sessions: { a: ses("2027-01-05", "push", { lat: [[6, 17], [6, 15]] }) } }), lat, "2027-01-12");
  assert.equal(p17.badge, "up"); assert.equal(p17.ws[0], 7);
  // layoff: 3 weeks without back training -> 10% lighter
  const off = plan(ctx({ sessions: { a: ses("2027-01-04", "pull", { latpd: [[70, 9, 10], [62.5, 9, 10]] }) } }), basePlan(profile, "2027-01-25", "pull")[0], "2027-01-25");
  assert.equal(off.badge, "ease"); assert.equal(off.ws[0], 62.5);
  // fatigue: three big lifts down in one week
  const wk1 = [ses("2027-01-11", "pull", { latpd: [[70, 9]], mroww: [[60, 9]] }), ses("2027-01-13", "legsB", { smithsq: [[80, 8]] })];
  const wk2 = [ses("2027-01-18", "pull", { latpd: [[70, 7]], mroww: [[60, 7]] }), ses("2027-01-20", "legsB", { smithsq: [[80, 6]] })];
  const all = Object.fromEntries([...wk1, ...wk2].map(s => [s.id, s]));
  assert.equal(fatigue(ctx({ sessions: all }), "2027-01-21").length, 3);
  assert.equal(fatigue(ctx({ sessions: all, profile: { ...profile, deloads: ["2027-01-18"] } }), "2027-01-21").length, 0);
  assert.equal(phase({ ...profile, deloads: ["2027-01-18"] }, "2027-01-21").deload, true);
});
import { dayMinutes, DEFAULT_ANSWERS, generate, sequence, weeklySets } from "../src/lib/generator.ts";
import { dayDef } from "../src/lib/program.ts";
t("program generator", () => {
  assert.deepEqual(sequence("auto", 3), ["full", "full", "full"]); assert.deepEqual(sequence("auto", 4), ["upper", "lower", "upper", "lower"]);
  assert.deepEqual(sequence("auto", 5), ["push", "pull", "legs", "upper", "lower"]); assert.equal(sequence("ppl", 6).length, 6);
  const pr = { ...profile, mt: true, unavailable: { hack: true } };
  for (const level of ["beginner", "intermediate", "advanced"] as const) for (const split of ["auto", "full", "ul", "ppl"] as const) for (const days of [[0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]]) for (const minutes of [45, 60, 75] as const) {
    const g = generate(pr, { level, days, focus: ["Back", "Biceps"], split, minutes }, "2027-03-01", "2027-02-20");
    const keys = g.schedule.filter(k => g.days[k]);
    assert.equal(keys.length, days.length, g.name);
    for (const k of keys) {
      const d = g.days[k], ids = d.items.map(i => i.m);
      assert.ok(d.items.length >= 3 && dayMinutes(d) <= minutes + 6, `${g.name} ${d.name}: ${dayMinutes(d)} min`);
      assert.equal(new Set(ids).size, ids.length); assert.ok(!ids.includes("hack"));
      for (const it of d.items) assert.ok((it.s ?? EX[it.m].s) <= 2 && EX[it.m]);
    }
  }
  const base = generate(pr, { ...DEFAULT_ANSWERS, focus: [] }, "2027-03-01", "2027-02-20"), foc = generate(pr, { ...DEFAULT_ANSWERS, focus: ["Biceps"] }, "2027-03-01", "2027-02-20");
  assert.ok(weeklySets(foc).Biceps! > weeklySets(base).Biceps!, `${weeklySets(foc).Biceps} vs ${weeklySets(base).Biceps}`);
  assert.equal(base.schedule[3], "mt"); assert.equal(base.schedule[6], "rest");
  // the app runs on it: day lookup, phase and plan from its start date; the built-in split before that
  const p2 = { ...pr, program: foc };
  assert.equal(dayKey(p2, "2027-02-22"), "pull"); assert.equal(dayKey(p2, "2027-03-01"), foc.schedule[0]);
  assert.equal(phase(p2, "2027-03-01").name, "Block 1"); assert.equal(phase(p2, "2027-04-05").deload, true);
  const pl = basePlan(p2, "2027-03-01", foc.schedule[0]);
  assert.ok(pl.length >= 3 && dayDef(p2, foc.schedule[0]).name === "Push" && EX[pl[0].id]);
  assert.ok(JSON.stringify(foc).indexOf("[[") < 0, "no nested arrays (Firestore)");
});
import { FIG_OF, FIGS } from "../src/lib/figures.ts";
t("library: every exercise has a drawing; lower-back lifts are never picked automatically", () => {
  for (const id of Object.keys(EX)) assert.ok(FIGS[FIG_OF[id]], "no figure for " + id);
  for (const id of Object.keys(FIG_OF)) assert.ok(EX[id], "figure for unknown exercise " + id);
  assert.ok(Object.keys(EX).length >= 120);
  // every back exercise but the lower-back ones marked unavailable: the fallback must not land on bent-over rows or deadlifts
  const un = Object.fromEntries(Object.keys(EX).filter(id => EX[id].m === "Back" && !EX[id].lb && id !== "invrow").map(id => [id, true]));
  const ids = basePlan({ ...profile, unavailable: un }, "2027-01-11", "pull").map(x => x.id);
  assert.ok(ids.includes("invrow") && !ids.some(id => EX[id].lb), ids.join());
  const g = generate({ ...profile }, { ...DEFAULT_ANSWERS, focus: ["Back", "Hamstrings", "Quads"] }, "2027-03-01", "2027-02-20");
  assert.ok(!Object.values(g.days).some(d => d.items.some(i => EX[i.m].lb || (i.a && EX[i.a].lb))));
});
import { judge, statusText } from "../src/lib/version.ts";
t("version check", () => {
  const m = { version: "19", url: "x", nativeApi: 4 };
  assert.equal(judge("19", 4, m).state, "current"); assert.equal(judge("18", 4, m).state, "ready"); assert.equal(judge("dev", 4, m).state, "ready");
  assert.deepEqual(judge("18", 3, m), { state: "needs-app", latest: "19", needsApi: 4 });
  assert.equal(judge("19", 5, m).state, "current");
  assert.match(statusText("needs-app", "19", true, 4), /needs iPhone app 4/); assert.match(statusText("ready", "19", true), /Restart/);
});
import { dayTargets, expenditure, kcalForDay, strengthTrend, surplusFor } from "../src/lib/energy.ts";
import { targetRate } from "../src/lib/body.ts";
t("calorie engine: maintenance, pace, strength-aware advice, day targets", () => {
  const end = "2027-02-28", mkBody = (kcal: number, perDay: number, skip: (i: number) => boolean = () => false) => {
    const b: Ctx["body"] = {}; for (let i = 41; i >= 0; i--) { const d = addDays(end, -i); b[d] = { date: d, w: 67 + (41 - i) * perDay, ...(skip(i) ? {} : { kcal }) }; } return b; };
  // steady weight at 2600 kcal -> maintenance about 2600
  const flat = expenditure(mkBody(2600, 0), end);
  assert.ok(Math.abs(flat.v! - 2600) < 30 && flat.conf === "high", String(flat.v));
  // gaining 0.1 kg a week at 2800 -> maintenance about 2800 - 0.1*7700/7 = 2690
  const gain = expenditure(mkBody(2800, 0.1 / 7), end);
  assert.ok(Math.abs(gain.v! - 2690) < 40, String(gain.v));
  // a third of the days unlogged: still close; a week with almost nothing logged: paused
  const holes = expenditure(mkBody(2600, 0, i => i % 3 === 0), end);
  assert.ok(Math.abs(holes.v! - 2600) < 40 && !holes.paused, String(holes.v));
  assert.equal(expenditure(mkBody(2600, 0, i => i < 6), end).paused, true);
  // pace: share of bodyweight per month; surplus scales with it
  assert.ok(Math.abs(targetRate({ ...profile, pace: "steady" }, end, 70) - 0.0806) < 0.002);
  assert.ok(surplusFor(targetRate({ ...profile, pace: "lean" }, end, 70)) < surplusFor(targetRate({ ...profile, pace: "fast" }, end, 70)));
  assert.equal(targetRate(profile, "2026-12-20", 70), 0); // before the first build block: maintenance
  // strength: lifts up vs flat over 4 weeks
  const wk = (d: string, w: number) => [ses(d, "pull", { latpd: [[w, 8]], mroww: [[w - 10, 8]] }), ses(addDays(d, 2), "legsA", { hack: [[w + 30, 8]] })];
  const up = Object.fromEntries([...wk("2027-02-02", 70), ...wk("2027-02-09", 70), ...wk("2027-02-16", 72.5), ...wk("2027-02-23", 75)].map(s => [s.id, s]));
  const same = Object.fromEntries([...wk("2027-02-02", 70), ...wk("2027-02-09", 70), ...wk("2027-02-16", 70), ...wk("2027-02-23", 70)].map(s => [s.id, s]));
  assert.equal(strengthTrend(profile, up, end)!.state, "up"); assert.equal(strengthTrend(profile, same, end)!.state, "flat");
  // advice: flat weight + flat lifts -> eat more; flat weight + lifts up -> no forced jump; fast gain + flat lifts -> less
  const a1 = calorieAdvice(profile, mkBody(2600, 0), end, same), a2 = calorieAdvice(profile, mkBody(2600, 0), end, up);
  assert.equal(a1.adj, 100); assert.match(a1.note, /both flat/); assert.equal(a2.adj, 0); assert.match(a2.note, /progressing/);
  const a3 = calorieAdvice(profile, mkBody(3200, 0.5 / 7), end, same);
  assert.equal(a3.adj, -100); assert.ok(a3.target! < 3200);
  // a check-in never moves the target more than 150 kcal
  assert.equal(calorieAdvice({ ...profile, kcalTarget: 2000 }, mkBody(2600, 0), end, same).target, 2150);
  // day targets: same weekly total, more on training days
  const dt = dayTargets({ ...profile, mt: true }, end, 2700), vals = Object.values(dt);
  assert.ok(Math.abs(vals.reduce((x, y) => x + y, 0) / 7 - 2700) <= 25 && Math.max(...vals) > Math.min(...vals), JSON.stringify(dt));
  assert.equal(kcalForDay(profile, end, 2700), 2700); assert.notEqual(kcalForDay({ ...profile, mt: true, kcalCycle: true }, "2027-02-23", 2700), 2700);
});
import { doubleDay, isShort, thaiDays } from "../src/lib/program.ts";
t("muay thai: your own days, skipped day gives Arms back, short session on double days", () => {
  const mt = { ...profile, mt: true };
  // default Tuesday + Thursday: Tuesday keeps Push (double day), Thursday's optional Arms becomes Muay Thai
  assert.deepEqual(thaiDays(mt), [1, 3]); assert.deepEqual(thaiDays(profile), []);
  assert.equal(dayKey(mt, "2027-01-12"), "push"); assert.equal(dayKey(mt, "2027-01-14"), "mt"); assert.equal(dayKey(profile, "2027-01-14"), "arms");
  // other days: Monday + Wednesday -> both double days, Thursday is Arms again
  const mw = { ...mt, mtDays: [0, 2] };
  assert.equal(dayKey(mw, "2027-01-11"), "pull"); assert.equal(dayKey(mw, "2027-01-14"), "arms"); assert.ok(thaiDay(mw, "2027-01-13") && !thaiDay(mw, "2027-01-14"));
  assert.equal(dayKey({ ...mt, mtDays: [6] }, "2027-01-17"), "mt"); // a free Sunday becomes a Muay Thai day
  // skipped Thursday: one override gives the Arms session back
  const back = { ...mt, overrides: { "2027-01-14": "arms" } };
  assert.equal(dayKey(back, "2027-01-14"), "arms"); assert.ok(basePlan(back, "2027-01-14", "arms").length >= 3);
  assert.ok(!doubleDay(back, "2027-01-14", "arms") && !isShort(back, "2027-01-14", "arms")); // lifting instead of Muay Thai is a normal, full session
  // double day: short by default, the full session when you choose it or turn the setting off
  assert.ok(doubleDay(mt, "2027-01-12", "push") && !doubleDay(mt, "2027-01-11", "pull"));
  assert.equal(isShort(mt, "2027-01-12", "push"), true); assert.equal(isShort({ ...mt, mtShort: false }, "2027-01-12", "push"), false);
  assert.equal(isShort(mt, "2027-01-12", "push", ses("2027-01-12", "push", {}, { short: false })), false);
  const shortPl = sessionPlan(mt, "2027-01-12", "push"), fullPl = sessionPlan(mt, "2027-01-12", "push", ses("2027-01-12", "push", {}, { short: false }));
  assert.ok(shortPl.some(x => x.dropped) && !fullPl.some(x => x.dropped) && estMinutes(shortPl.filter(x => !x.skipped)) <= SHORT_MIN);
  assert.ok(!sessionPlan(mt, "2027-01-11", "pull").some(x => x.dropped)); // a normal day is never shortened by itself
  // a generated program follows the chosen days too
  const g = generate(mw, { ...DEFAULT_ANSWERS, days: [1, 3, 4] }, "2027-03-01", "2027-02-20"), p2 = { ...mw, program: g };
  assert.equal(dayKey(p2, "2027-03-01"), "mt"); assert.equal(dayKey({ ...p2, mtDays: [5] }, "2027-03-01"), "rest"); assert.equal(dayKey({ ...p2, mtDays: [5] }, "2027-03-06"), "mt");
});
import { DAYS, ssOf } from "../src/lib/program.ts";
t("short session: every muscle keeps a set, sets go before exercises, priority muscles last", () => {
  const dates: Record<string, string> = { pull: "2027-01-11", push: "2027-01-12", legsB: "2027-01-13", arms: "2027-01-14", upper: "2027-01-15", legsA: "2027-01-16" };
  const per = (pl: ReturnType<typeof sessionPlan>) => { const o: Record<string, number> = {}; for (const x of pl.filter(y => !y.skipped)) o[x.ex.m] = (o[x.ex.m] ?? 0) + x.sets; return o; };
  for (const dk of Object.keys(DAYS)) {
    const d = dates[dk], full = sessionPlan(profile, d, dk, ses(d, dk, {}, { short: false })), sh = sessionPlan(profile, d, dk, ses(d, dk, {}, { short: true }));
    const f = per(full), s2 = per(sh);
    assert.ok(estMinutes(sh.filter(x => !x.skipped)) <= SHORT_MIN, `${dk} ${estMinutes(sh.filter(x => !x.skipped))} min`);
    for (const m of Object.keys(f)) assert.ok(s2[m] >= 1, `${dk}: ${m} has no work left`);        // no muscle is zeroed out
    for (const m of Object.keys(f)) assert.ok(s2[m] <= f[m]);
    for (const x of sh.filter(y => y.dropped)) assert.ok(full.filter(y => y.ex.m === x.ex.m).length > 1, `${dk}: dropped the only ${x.ex.m} exercise`); // only duplicates are dropped
    for (const x of sh.filter(y => ssOf(y) && !y.skipped)) assert.ok(sh.some(y => y.id === ssOf(x) && !y.skipped) || x.ex.ss, "superset partner present");
  }
  // Tuesday Push: triceps and side delts stay trained, chest gives up its extra sets
  const push = per(sessionPlan(profile, "2027-01-12", "push", ses("2027-01-12", "push", {}, { short: true })));
  assert.ok(push.Triceps >= 2 && push.Shoulders >= 2 && push.Chest === 2, JSON.stringify(push));
  // Upper: back, the top priority, keeps two sets
  assert.equal(per(sessionPlan(profile, "2027-01-15", "upper", ses("2027-01-15", "upper", {}, { short: true }))).Back, 2);
  // an exercise you already did is never cut below what you logged
  const started = sessionPlan(profile, "2027-01-12", "push", ses("2027-01-12", "push", { incdb: [[22, 9], [20, 9]], fly: [[12, 12]] }, { short: true }));
  assert.equal(started.find(x => x.id === "incdb")!.sets, 2); assert.ok(!started.find(x => x.id === "fly")!.skipped);
});
import { switchProgram, programFor, thaiSwap } from "../src/lib/program.ts";
import { todayState } from "../src/lib/todo.ts";
t("audit fixes: stable short session, program history, one to-do count, weekly counts", () => {
  // the short plan must not reshuffle when you log a set (Legs B and Upper contain a superset)
  for (const [dk, d] of [["legsB", "2027-01-13"], ["upper", "2027-01-15"], ["pull", "2027-01-11"]] as const) {
    const before = sessionPlan(profile, d, dk, ses(d, dk, {}, { short: true }));
    const first = before.find(x => !x.skipped)!;
    const after = sessionPlan(profile, d, dk, ses(d, dk, { [first.id]: [[50, 8]] }, { short: true }));
    const shape = (pl: typeof before) => pl.map(x => `${x.id}:${x.skipped ? "x" : x.sets}:${ssOf(x) ?? ""}`).join("|");
    assert.equal(shape(after), shape(before), dk);
  }
  // changing or removing a generated program keeps the weeks you already trained on it
  const g1 = generate(profile, DEFAULT_ANSWERS, "2027-03-01", "2027-02-20"), on = { ...profile, program: g1 }, trained = "2027-03-08";
  const k1 = dayKey(on, trained);
  const g2 = generate(profile, { ...DEFAULT_ANSWERS, split: "full", days: [0, 2, 4] }, "2027-03-22", "2027-03-17");
  const changed = { ...on, ...switchProgram(on, g2, "2027-03-17") };
  assert.equal(dayKey(changed, trained), k1); assert.equal(dayKey(changed, "2027-03-17"), dayKey(on, "2027-03-17"));
  assert.equal(phase(changed, "2027-03-17").name, phase(on, "2027-03-17").name); assert.equal(dayDef(changed, k1).name, dayDef(on, k1).name);
  assert.equal(programFor(changed, "2027-03-22"), g2); assert.equal(phase(changed, "2027-03-22").wk, 1);
  const back = { ...on, ...switchProgram(on, null, "2027-03-17") };
  assert.equal(dayKey(back, trained), k1); assert.equal(dayKey(back, "2027-03-17"), dayKey(on, "2027-03-17")); // this week stays
  assert.equal(dayKey(back, "2027-03-22"), "pull");                                                              // built-in from next Monday
  assert.equal(switchProgram(profile, g1, "2027-02-20").pastPrograms, undefined);                                 // nothing to keep when none was active
  // one count for the Today list and the tab badge
  const mt = { ...profile, mt: true }, tue = "2027-01-12";
  const s0 = todayState(ctx({ profile: mt, today: tue }), tue, true);
  assert.deepEqual(s0.rows.map(r => r.key), ["w", "ex", "thai", "food", "checkin"]); assert.equal(s0.open, 5);
  const s1 = todayState(ctx({ profile: mt, today: tue, body: { [tue]: { date: tue, w: 67, kcal: 2600, pOk: true, thai: "hard" } } }), tue);
  assert.equal(s1.open, 1); // only the workout is left
  const thu = "2027-01-14", skip = ctx({ profile: mt, today: thu, body: { [thu]: { date: thu, w: 67, kcal: 2600, p: 130, thai: "skip" } } });
  assert.deepEqual(todayState(skip, thu).rows.map(r => r.key), ["w", "thai", "arms", "food"]); assert.equal(todayState(skip, thu).open, 0);
  // a missed workout moved onto a Muay Thai day is a double day; the Arms swap is not
  const moved = { ...mt, overrides: { [thu]: "pull" } }, swap = { ...mt, overrides: { [thu]: "arms" } };
  assert.ok(doubleDay(moved, thu, "pull") && isShort(moved, thu, "pull")); assert.ok(thaiSwap(swap, thu, "arms") && !doubleDay(swap, thu, "arms"));
  // weekly counts: the optional Arms day counts as planned once you train it, so done never exceeds planned
  const wk = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15", "2027-01-16"].map(d => ses(d, dayKey(profile, d), { [basePlan(profile, d, dayKey(profile, d))[0].id]: [[40, 8]] }));
  const all = Object.fromEntries(wk.map(s => [s.id, s])), dots = weekDots(ctx({ sessions: all, today: "2027-01-17" }));
  assert.equal(dots.filter(d => d.did).length, 6); assert.equal(dots.filter(d => d.planned).length, 6);
  const rc = weekRecap(ctx({ sessions: all }), "2027-01-17"); assert.equal(rc.workouts, 6); assert.equal(rc.planned, 6);
});
console.log(`${n} checks passed (incl. Google Health parsing)`);
