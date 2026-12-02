// The Sunday recap: how the week went, in one card.
import { addDays, monday } from "./dates.ts";
import { DAYS, dayKey } from "./program.ts";
import { goodSet, sessionPRs } from "./progression.ts";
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
    if (profile.clearance && d >= profile.clearance && DAYS[dk] && !DAYS[dk].optional) planned++;
    for (const s of Object.values(sessions)) {
      if (s.date !== d) continue;
      const n = Object.values(s.sets || {}).flat().filter(goodSet).length;
      if (!n) continue;
      workouts++; sets += n;
      for (const r of sessionPRs(sessions, s)) prs.push({ id: r.id, set: r.set });
    }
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
