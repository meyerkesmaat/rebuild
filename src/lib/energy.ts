// The calorie engine: how much you burn (maintenance), and what to eat for your goal.
//
// Built on the approach MacroFactor describes publicly, plus one thing it doesn't use: your training.
//  - Maintenance is solved from what you actually ate and what your weight trend actually did
//    ("adherence-neutral": it never matters whether you hit your target, only what happened).
//  - It updates every day and moves gradually, so one odd week can't swing your target.
//  - Days without a food log are filled in from your other days (weekends from weekends), and the estimate
//    pauses instead of guessing when more than 3 of the last 7 days are missing.
//  - The target is maintenance plus a small surplus that scales with the pace you chose. No "catching up".
//  - Ours: the weekly advice also looks at whether your lifts are going up (and your waist, when you measure it).
import { addDays, daysBetween, wdIdx } from "./dates.ts";
import { trendMap, verdictAt, targetRate, weighCount, lastWaist } from "./body.ts";
import { dayDef, dayKey, EX, phase, thaiDay } from "./program.ts";
import { e1, goodSet } from "./progression.ts";
import type { BodyEntry, Profile, Session } from "./types.ts";
import type { GhData } from "./ghParse.ts";

type Body = Record<string, BodyEntry>;
const WINDOW = 21, MIN_WINDOW = 14;
/** Energy in a kilo of body-weight change, used to read your maintenance from your trend (the classic 3,500 kcal per lb). */
export const KCAL_PER_KG = 7700;
/** Energy to budget per kilo you want to gain: lower, because lean tissue holds far less energy than fat. */
export const KCAL_PER_KG_GAIN = 5500;
const r50 = (x: number) => Math.round(x / 50) * 50;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export type Confidence = "none" | "low" | "medium" | "high";
export interface Expenditure {
  /** Smoothed maintenance, kcal a day. Null until there is enough data. */
  v: number | null;
  conf: Confidence;
  /** Food-logged days and weigh-ins in the last 21 days. */
  logged: number; weighed: number;
  /** More than 3 of the last 7 days have no food log: the estimate is held, not updated. */
  paused: boolean;
  /** One value per day, for the chart. */
  series: [string, number][];
}

/** Average intake over a window, filling unlogged days from your logged ones (weekend days from weekend days). */
function windowIntake(body: Body, end: string, n: number): { avg: number; logged: number } | null {
  const wk: number[] = [], we: number[] = [], miss: boolean[] = [];
  for (let i = 0; i < n; i++) { const d = addDays(end, -i), k = body[d]?.kcal, weekend = wdIdx(d) >= 5; if (k) (weekend ? we : wk).push(+k); else miss.push(weekend); }
  const all = [...wk, ...we];
  if (all.length < 8) return null;
  const mAll = mean(all), mWk = wk.length ? mean(wk) : mAll, mWe = we.length >= 2 ? mean(we) : mAll;
  const total = all.reduce((a, b) => a + b, 0) + miss.reduce((a, weekend) => a + (weekend ? mWe : mWk), 0);
  return { avg: total / n, logged: all.length };
}

/** Your maintenance calories, re-estimated every day from intake and weight trend and smoothed so it moves gradually. */
export function expenditure(body: Body, today: string, prior?: number | null): Expenditure {
  const tm = trendMap(body, today), first = Object.keys(tm).sort()[0];
  const series: [string, number][] = [];
  let v: number | null = null, paused = false;
  if (first) for (let d = addDays(first, MIN_WINDOW); d <= today; d = addDays(d, 1)) {
    const w = Math.min(WINDOW, daysBetween(first, d)), a = tm[addDays(d, -w)], b = tm[d];
    const intake = windowIntake(body, d, w);
    let last7 = 0; for (let i = 0; i < 7; i++) if (body[addDays(d, -i)]?.kcal) last7++;
    paused = last7 < 4;
    if (intake && a != null && b != null && !paused) {
      const raw = intake.avg - ((b - a) * KCAL_PER_KG) / w;
      if (v === null) v = prior ? (prior + raw) / 2 : raw;
      else v += Math.max(-30, Math.min(30, 0.12 * (raw - v))); // gradual: at most 30 kcal a day
    }
    if (v !== null) series.push([d, Math.round(v)]);
  }
  let logged = 0; for (let i = 0; i < WINDOW; i++) if (body[addDays(today, -i)]?.kcal) logged++;
  const weighed = weighCount(body, today, WINDOW);
  const conf: Confidence = v === null ? "none" : logged >= 17 && weighed >= 12 ? "high" : logged >= 10 && weighed >= 7 ? "medium" : "low";
  return { v, conf, logged, weighed, paused, series };
}

export type StrengthState = "up" | "flat" | "down";
/** Are your big lifts moving? Best estimated 1RM of the last 2 weeks against the 2 weeks before, over every big lift you did in both. */
export function strengthTrend(profile: Profile, sessions: Record<string, Session>, date: string): { state: StrengthState; pct: number; lifts: number } | null {
  const a0 = addDays(date, -14), b0 = addDays(date, -28), now: Record<string, number> = {}, before: Record<string, number> = {};
  for (const s of Object.values(sessions)) {
    if (s.date > date || s.date <= b0 || phase(profile, s.date).deload) continue;
    for (const [id, sets] of Object.entries(s.sets || {})) {
      if (!EX[id]?.c || EX[id].bw || s.flags?.[id]) continue;
      const best = Math.max(0, ...sets.filter(goodSet).map(x => e1(Math.max(+x.w, 1), +x.r)));
      if (!best) continue;
      const bucket = s.date > a0 ? now : before; bucket[id] = Math.max(bucket[id] ?? 0, best);
    }
  }
  const changes = Object.keys(now).filter(id => before[id]).map(id => now[id] / before[id] - 1).sort((x, y) => x - y);
  if (changes.length < 3) return null;
  const med = changes[Math.floor(changes.length / 2)];
  return { state: med >= 0.01 ? "up" : med <= -0.01 ? "down" : "flat", pct: Math.round(med * 1000) / 10, lifts: changes.length };
}

/** Waist up by 1 cm or more over the last 3–6 weeks (only when you measure it). */
export function waistRising(profile: Profile, body: Body, date: string): boolean {
  if (!profile.waistOn) return false;
  const last = lastWaist(body, date); if (!last || daysBetween(last, date) > 14) return false;
  const prev = Object.keys(body).filter(d => body[d].waist && d <= addDays(last, -21) && d >= addDays(last, -45)).sort().pop();
  return !!prev && body[last].waist! - body[prev].waist! >= 1;
}

export interface CalorieAdvice {
  target: number | null;
  /** tdee: from your measured maintenance · start: from your own estimate (not enough data yet) · none */
  src: "tdee" | "start" | "none";
  tdee?: number; conf?: Confidence; paused?: boolean;
  /** Food-logged days in the last 21. */
  n: number;
  /** Daily surplus for your pace, and the correction from the strength / waist check. */
  surplus: number; adj: number;
  /** What the weekly check-in says, in one or two sentences. */
  note: string;
  strength?: StrengthState | null;
}

/** The surplus for your pace: kilos per week times the energy to budget per kilo. */
export const surplusFor = (rateKgWk: number) => Math.round((rateKgWk * KCAL_PER_KG_GAIN) / 7);

export function calorieAdvice(p: Profile, body: Body, today: string, sessions: Record<string, Session> = {}): CalorieAdvice {
  const tm = trendMap(body, today), bw = tm[today] ?? p.holdKg ?? 70;
  const rate = targetRate(p, today, bw), surplus = surplusFor(rate), building = rate > 0;
  const ex = expenditure(body, today, p.kcalStart), v = verdictAt(p, body, tm, today);
  const st = building ? strengthTrend(p, sessions, today) : null, s = st?.state ?? null, waist = waistRising(p, body, today);
  const notUp = s === "flat" || s === "down";

  // The pace is already handled by maintenance + surplus. The strength check only corrects the cases weight alone gets wrong.
  let adj = 0, note = "";
  if (!building) note = v?.k === "fast" ? "Your weight is drifting up. Calories come down a little." : v?.k === "slow" ? "Your weight is drifting down. Calories go up a little." : "Holding steady.";
  else if (!v) note = "Weigh in most days and the app can judge your pace.";
  else if (v.k === "fast") { if (notUp) { adj = -100; note = "Weight is rising faster than your lifts, so the extra is mostly fat. Calories come down."; } else note = s === "up" ? "Gaining a bit fast, but your lifts are rising too. A small step down." : "Gaining faster than planned. Calories come down a little."; }
  else if (v.k === "slow") { if (s === "up") note = "Weight is flat but your lifts keep going up. You're progressing, so only a small increase."; else if (notUp) { adj = 100; note = "Weight and lifts are both flat. You need more food."; } else note = "Gaining slower than planned. Calories go up a little."; }
  else note = s === "up" ? "On pace and getting stronger. Keep going." : notUp ? "Weight is on pace but your lifts aren't moving. More food won't fix that: look at sleep, recovery or a deload." : "On pace.";
  if (building && waist && v?.k !== "slow" && s !== "up") { adj -= 50; note += " Your waist is growing along with it."; }

  const cur = p.kcalTarget;
  if (ex.v) {
    let t = ex.v + surplus + adj;
    if (building && v?.k === "slow" && s === "up" && cur) t = Math.min(t, cur + 50);
    t = r50(t);
    if (cur) t = Math.max(cur - 150, Math.min(cur + 150, t)); // gradual: at most 150 kcal per check-in, no catching up
    return { target: t, src: "tdee", tdee: r50(ex.v), conf: ex.conf, paused: ex.paused, n: ex.logged, surplus, adj, note, strength: s };
  }
  const startK = cur ?? p.kcalStart;
  if (startK) {
    const vPrev = verdictAt(p, body, tm, addDays(today, -7)), both = v && vPrev && v.k === vPrev.k && v.k !== "ok";
    const nudge = both ? (v!.k === "fast" ? -150 : 150) : 0;
    return { target: r50(+startK + (cur ? 0 : surplus) + nudge), src: "start", n: ex.logged, surplus, adj: nudge, note: note || "Log your food for two weeks and the app learns your real maintenance.", strength: s };
  }
  return { target: null, src: "none", n: ex.logged, surplus, adj: 0, note: "Enter your usual calories to get a target.", strength: s };
}
/** The calorie target to show: the one approved in a check-in, else the advice. */
export function currentKcalTarget(p: Profile, body: Body, today: string, sessions: Record<string, Session> = {}) {
  return p.kcalTarget ?? calorieAdvice(p, body, today, sessions).target;
}

export type DayType = "rest" | "lift" | "mt" | "both";
export const dayType = (p: Profile, date: string, body?: Body): DayType => {
  const lift = !!dayDef(p, dayKey(p, date)) && (!p.clearance || date >= p.clearance), mt = thaiDay(p, date) && body?.[date]?.thai !== "skip";
  return lift && mt ? "both" : lift ? "lift" : mt ? "mt" : "rest";
};
const DEFAULT_BONUS: Record<DayType, number> = { rest: 0, lift: 100, mt: 150, both: 250 };

/**
 * Day-specific calories: more on training and Muay Thai days, less on rest days, the same weekly total.
 * With Fitbit data the differences follow your measured active calories per kind of day; without it, fixed steps.
 */
export function dayTargets(p: Profile, date: string, target: number, gh?: GhData | null, body?: Body): Record<string, number> {
  const bonus = { ...DEFAULT_BONUS };
  if (gh) {
    const by: Record<DayType, number[]> = { rest: [], lift: [], mt: [], both: [] };
    for (const [d, v] of Object.entries(gh.days)) if (v.kcal && d < date && d >= addDays(date, -28)) by[dayType(p, d, body)].push(v.kcal);
    if (by.rest.length >= 2) { const base = mean(by.rest); for (const k of ["lift", "mt", "both"] as DayType[]) if (by[k].length >= 2) bonus[k] = Math.max(0, Math.min(400, Math.round(mean(by[k]) - base))); }
  }
  const mon = addDays(date, -wdIdx(date)), days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const avg = mean(days.map(d => bonus[dayType(p, d, body)]));
  return Object.fromEntries(days.map(d => [d, r50(target + bonus[dayType(p, d, body)] - avg)]));
}
/** Today's number: the day-specific one when that setting is on, otherwise the plain target. */
export function kcalForDay(p: Profile, date: string, target: number | null, gh?: GhData | null, body?: Body): number | null {
  if (!target || !p.kcalCycle) return target;
  return dayTargets(p, date, target, gh, body)[date] ?? target;
}
