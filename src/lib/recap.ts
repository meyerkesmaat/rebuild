// The Sunday recap: how the week went, in one card.
import { addDays, monday } from "./dates.ts";
import { dayDef, dayKey, EX } from "./program.ts";
import { e1, goodSet, sessionPRs } from "./progression.ts";
import { trendMap } from "./body.ts";
import type { Ctx } from "./types.ts";
import type { GhData } from "./ghParse.ts";

export interface Recap {
  from: string; to: string;
  workouts: number; planned: number; sets: number;
  prs: { id: string; set: string }[];
  /** Change in trend weight over the week, kg. */
  trend: number | null;
  thai: number;
  sleepMin: number | null; steps: number | null;
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/** Monday up to and including `date` (the recap is shown on Sunday). */
export function weekRecap(ctx: Ctx, date: string, gh?: GhData | null): Recap {
  const { profile, sessions, body } = ctx, from = monday(date);
  let workouts = 0, planned = 0, sets = 0, thai = 0;
  const prs: Recap["prs"] = [], sleep: number[] = [], steps: number[] = [];
  for (let d = from; d <= date; d = addDays(d, 1)) {
    const dk = dayKey(profile, d);
    const must = !!profile.clearance && d >= profile.clearance && !!dayDef(profile, dk) && !dayDef(profile, dk).optional;
    let trained = false;
    for (const s of Object.values(sessions)) {
      if (s.date !== d) continue;
      const n = Object.values(s.sets || {}).flat().filter(goodSet).length;
      if (!n) continue;
      trained = true; workouts++; sets += n;
      for (const r of sessionPRs(sessions, s)) prs.push({ id: r.id, set: r.set });
    }
    if (must || trained) planned++; // an optional day you trained counts as planned too
    const t = body[d]?.thai;
    if (t === "light" || t === "hard") thai++;
    const g = gh?.days[d];
    if (g?.sleepMin) sleep.push(g.sleepMin);
    if (g?.steps) steps.push(g.steps);
  }
  const tm = trendMap(body, date), a = tm[addDays(from, -1)], b = tm[date];
  const sl = avg(sleep), st = avg(steps);
  return { from, to: date, workouts, planned, sets, prs, trend: a != null && b != null ? b - a : null, thai, sleepMin: sl && Math.round(sl), steps: st && Math.round(st) };
}

export interface MonthRecap {
  month: string; // "2026-11"
  workouts: number; prs: number;
  trend: number | null; waist: number | null;
  /** Strength change on your most-trained big lifts: best estimated 1RM this month vs the month before. */
  lifts: { id: string; from: number; to: number }[];
}
const monthOf = (d: string) => d.slice(0, 7);
const prevMonth = (m: string) => { const [y, mo] = m.split("-").map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`; };

/** Summary of a calendar month (shown on Home in the first days of the next month). */
export function monthRecap(ctx: Ctx, month: string): MonthRecap {
  const { sessions, body } = ctx, pm = prevMonth(month);
  const inM = Object.values(sessions).filter(s => monthOf(s.date) === month && Object.values(s.sets || {}).some(a => a.some(goodSet)));
  const prs = inM.reduce((a, s) => a + sessionPRs(sessions, s).length, 0);
  const days = Object.keys(body).filter(d => monthOf(d) === month).sort();
  const last = days[days.length - 1] ?? `${month}-28`, tm = trendMap(body, last);
  const tDays = days.filter(d => tm[d] != null), trend = tDays.length >= 2 ? tm[tDays[tDays.length - 1]] - tm[tDays[0]] : null;
  const wd = days.filter(d => body[d].waist), waist = wd.length >= 2 ? body[wd[wd.length - 1]].waist! - body[wd[0]].waist! : null;
  const best = (id: string, m: string) => Math.max(0, ...Object.values(sessions).filter(s => monthOf(s.date) === m).flatMap(s => (s.sets?.[id] || []).filter(goodSet).map(x => e1(Math.max(+x.w, 1), +x.r))));
  const count: Record<string, number> = {};
  for (const s of inM) for (const id of Object.keys(s.sets || {})) if (EX[id]?.c && !EX[id]?.bw && s.sets[id].some(goodSet)) count[id] = (count[id] ?? 0) + 1;
  const lifts = Object.keys(count).sort((a, b) => count[b] - count[a]).map(id => ({ id, from: Math.round(best(id, pm)), to: Math.round(best(id, month)) })).filter(l => l.from > 0 && l.to > 0).slice(0, 3);
  return { month, workouts: inM.length, prs, trend, waist, lifts };
}
