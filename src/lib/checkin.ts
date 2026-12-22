import { addDays, monday } from "./dates.ts";
import { protHit, trendMap, verdictAt } from "./body.ts";
import { calorieAdvice, currentKcalTarget } from "./energy.ts";
import { dayDef, dayKey } from "./program.ts";
import type { Ctx, WeeklyCheckin } from "./types.ts";

/** Review of the week before the current one. */
export function weeklyReview(ctx: Ctx): WeeklyCheckin {
  const { profile, body, sessions, today } = ctx;
  const m = monday(today), start = addDays(m, -7), end = addDays(m, -1);
  let workouts = 0, planned = 0, weighins = 0, foodDays = 0, proteinDays = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const dk = dayKey(profile, d);
    const must = !!profile.clearance && d >= profile.clearance && !!dayDef(profile, dk) && !dayDef(profile, dk).optional;
    const trained = Object.values(sessions).some(s => s.date === d && Object.values(s.sets || {}).some(a => a.some(x => x.done)));
    if (must || trained) planned++; // same counting as the week card and the Sunday recap
    if (trained) workouts++;
    const e = body[d];
    if (e?.w) weighins++;
    if (e?.kcal) foodDays++;
    if (protHit(body, d)) proteinDays++;
  }
  const tm = trendMap(body, today), v = verdictAt(profile, body, tm, end), adv = calorieAdvice(profile, body, today, sessions);
  return {
    id: m, created: Date.now(), rate: v?.r ?? null, verdict: v?.k ?? null,
    workouts, workoutsPlanned: planned, weighins, foodDays, proteinDays,
    kcalOld: currentKcalTarget(profile, body, today, sessions), kcalNew: adv.target, tdee: adv.tdee ?? null, note: adv.note, applied: false
  };
}

/** Due once per week, from Monday, when last week has enough data to say something. */
export function checkinDue(ctx: Ctx, done: Record<string, WeeklyCheckin>) {
  const m = monday(ctx.today);
  if (done[m]) return false;
  let w = 0; for (let i = 1; i <= 7; i++) if (ctx.body[addDays(m, -i)]?.w) w++;
  return w >= 3;
}
