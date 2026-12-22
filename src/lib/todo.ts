// What's on today's list. One source for both the Today card on Home and the badge on the Home tab,
// so the two can never disagree.
import { addDays } from "./dates.ts";
import { dayDef, dayKey, phase, sessionPlan, thaiDay, thaiSwap } from "./program.ts";
import type { Ctx } from "./types.ts";

export type TodayKey = "w" | "ex" | "recovery" | "rest" | "thai" | "thaiy" | "arms" | "food" | "checkin";
export interface TodayRow {
  key: TodayKey; done: boolean;
  /** Rows that are offers, not obligations (rest-day mobility, lifting on a skipped Muay Thai day): never counted as open. */
  optional?: boolean;
}
export interface TodayState { rows: TodayRow[]; dk: string; sets: { done: number; total: number }; finished: boolean; open: number }

export function todayState(ctx: Ctx, date: string, checkinDue = false): TodayState {
  const { profile, body, sessions } = ctx, e = body[date] || { date };
  const ph = phase(profile, date), dk = dayKey(profile, date), day = dayDef(profile, dk), s = sessions[`s-${date}-${dk}`];
  const pl = day && ph.key !== "recovery" ? sessionPlan(profile, date, dk, s).filter(p => !p.skipped) : [];
  const total = pl.reduce((a, p) => a + p.sets, 0), done = s ? pl.reduce((a, p) => a + Math.min(p.sets, (s.sets[p.id] || []).filter(x => x.done).length), 0) : 0;
  const finished = !!s?.finishedAt, thai = thaiDay(profile, date), yd = addDays(date, -1);
  const rows: TodayRow[] = [{ key: "w", done: !!e.w }];
  if (ph.key === "recovery") rows.push({ key: "recovery", done: true });
  else if (day && total > 0) rows.push({ key: "ex", done: finished || done >= total });
  else if (dk !== "mt") rows.push({ key: "rest", done: false, optional: true });
  // Muay Thai today, unless you swapped it for lifting (then it's already logged as skipped).
  if (thai && !thaiSwap(profile, date, dk)) rows.push({ key: "thai", done: !!e.thai });
  if (dk === "mt" && e.thai === "skip") rows.push({ key: "arms", done: false, optional: true });
  if (!thai && thaiDay(profile, yd) && !body[yd]?.thai) rows.push({ key: "thaiy", done: false });
  rows.push({ key: "food", done: !!e.kcal && !!(e.p || e.pOk) });
  if (checkinDue) rows.push({ key: "checkin", done: false });
  return { rows, dk, sets: { done, total }, finished, open: rows.filter(r => !r.done && !r.optional).length };
}
