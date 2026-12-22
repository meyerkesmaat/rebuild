import { daysBetween } from "./dates.ts";
import { lastWaist } from "./body.ts";
import { dayDef, dayKey, sessionPlan } from "./program.ts";
import type { Ctx } from "./types.ts";

export type TodoKind = "bw" | "ex" | "food" | "checkin";
export interface Todo { kind: TodoKind; title: string; detail: string }

export function todoItems(ctx: Ctx, date: string, checkinDue = false): Todo[] {
  const { profile, body, sessions } = ctx, items: Todo[] = [], e = body[date] || { date };
  if (!e.w) items.push({ kind: "bw", title: "Weigh in", detail: "Morning, after the toilet, before food" });
  const dk = dayKey(profile, date);
  if (profile.clearance && date >= profile.clearance && dayDef(profile, dk) && !dayDef(profile, dk).optional) {
    const s = sessions[`s-${date}-${dk}`], pl = sessionPlan(profile, date, dk, s).filter(p => !p.skipped);
    const tot = pl.reduce((a, p) => a + p.sets, 0), dn = s ? pl.reduce((a, p) => a + Math.min(p.sets, (s.sets[p.id] || []).filter(x => x.done).length), 0) : 0;
    if (dn < tot && !s?.finishedAt) items.push({ kind: "ex", title: `${dayDef(profile, dk).name}: ${tot - dn} set${tot - dn === 1 ? "" : "s"} to log`, detail: dn ? "Keep going" : "Today's workout" });
  }
  if (checkinDue) items.push({ kind: "checkin", title: "Weekly check-in", detail: "Review last week and set your calories" });
  if (!e.kcal) items.push({ kind: "food", title: "Calories", detail: "Your total for the day, before bed" });
  if (!e.p && !e.pOk) items.push({ kind: "food", title: "Protein", detail: "Grams, or tick the 120 g check" });
  const lw = lastWaist(body, date);
  if (profile.waistOn && (!lw || daysBetween(lw, date) >= 7)) items.push({ kind: "food", title: "Waist", detail: "Weekly measurement at the navel" });
  return items;
}
