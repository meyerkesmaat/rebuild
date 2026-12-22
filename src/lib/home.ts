// Home screen logic: the daily coach line, milestones, block progress and which card goes first.
import { addDays, daysBetween, fmt, monday } from "./dates.ts";
import { buildStart, dayDef, dayKey, EX, phase, sessionPlan } from "./program.ts";
import { goodSet, plan, sessionPRs } from "./progression.ts";
import { streak } from "./body.ts";
import type { Ctx, Session } from "./types.ts";
import type { GhData } from "./ghParse.ts";

export const STEP_GOAL = 8000;
export const PROTEIN_GOAL = 120;

const trained = (s?: Session) => !!s && Object.values(s.sets || {}).some(a => a.some(goodSet));
const fmtMin = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;

/** One short, personal line under the greeting. */
export function coachLine(ctx: Ctx, gh?: GhData | null): string {
  const { profile, sessions, today } = ctx, ph = phase(profile, today), dk = dayKey(profile, today), day = dayDef(profile, dk);
  if (ph.key === "recovery") { const n = daysBetween(today, profile.clearance); return `${n} day${n === 1 ? "" : "s"} until you're cleared. Protein and walks for now.`; }
  const s = sessions[`s-${today}-${dk}`], sleep = gh?.days[today]?.sleepMin;
  if (day && s?.finishedAt) return "Workout done. Protein and sleep do the rest.";
  if (day) {
    if (sleep && sleep < 360) return `Short night (${fmtMin(sleep)}). Keep today's sets clean, no grinding.`;
    if (ph.deload) return "Deload week: easy sets, let the fatigue drop.";
    const items = sessionPlan(profile, today, dk, s).filter(p => !p.skipped);
    const up = items.find(p => plan(ctx, p, today).badge === "up");
    if (up && !trained(s)) return `${EX[up.id].n} is ready to go up today.`;
    if (trained(s)) return "Good start. Finish strong.";
    return ph.key === "re" ? `${day.name} day. Easy does it: stop ${[4, 3, 2][ph.wk - 1]} reps short.` : `${day.name} day. Every set to failure.`;
  }
  if (dk === "mt") return "Muay Thai today. Eat a proper meal two hours before.";
  const steps = gh?.days[today]?.steps;
  return steps != null && steps < STEP_GOAL ? `Rest day: ${(STEP_GOAL - steps).toLocaleString("en-GB")} steps to your goal.` : "Rest day: walk, eat your protein, sleep 8 hours.";
}

export interface Milestone { id: string; title: string; text: string }

const WORKOUT_MARKS = [1, 10, 25, 50, 100, 150, 200, 300, 400, 500];
const STREAK_MARKS = [7, 14, 30, 60, 100, 200, 365];
const PR_MARKS = [10, 25, 50, 100, 200];
const ROUND = 20; // round-number lifts: 60, 80, 100 … kg

/** Everything reached so far. Each has a stable id, so it's celebrated only once. */
export function milestones(ctx: Ctx): Milestone[] {
  const { sessions, body, today } = ctx, out: Milestone[] = [];
  const done = Object.values(sessions).filter(trained).sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const n of WORKOUT_MARKS) if (done.length >= n) out.push({ id: `w${n}`, title: n === 1 ? "First workout logged" : `${n} workouts`, text: n === 1 ? "The first one is the hardest. Welcome back." : `${n} sessions in the book. This is how muscle gets built.` });
  const st = streak(body, today);
  for (const n of STREAK_MARKS) if (st >= n) out.push({ id: `s${n}`, title: `${n}-day weigh-in streak`, text: "Daily weigh-ins make your trend and calorie target sharp." });
  let prs = 0; const best: Record<string, number> = {};
  for (const s of done) {
    prs += sessionPRs(sessions, s).length;
    for (const [id, sets] of Object.entries(s.sets || {})) {
      if (!EX[id]?.c || EX[id]?.bw) continue;
      const top = Math.max(0, ...sets.filter(goodSet).map(x => +x.w)), prev = best[id] ?? 0;
      const mark = Math.floor(top / ROUND) * ROUND;
      if (mark >= 60 && mark > Math.floor(prev / ROUND) * ROUND && prev > 0) out.push({ id: `r-${id}-${mark}`, title: `${mark} kg ${EX[id].n.split(",")[0].toLowerCase()}`, text: `First time at ${mark} kg. A new round number.` });
      best[id] = Math.max(prev, top);
    }
  }
  for (const n of PR_MARKS) if (prs >= n) out.push({ id: `p${n}`, title: `${n} personal records`, text: "Progressive overload, doing its job." });
  return out;
}

/** Where you are in the program, for the small progress line. */
export function blockProgress(ctx: Ctx): { label: string; detail: string; total: number; done: number } | null {
  const { profile, today } = ctx, ph = phase(profile, today);
  if (ph.key === "recovery" || !profile.clearance) return null;
  if (ph.key === "re") return { label: `Re-entry · week ${ph.wk} of 3`, detail: `Build starts ${fmt(buildStart(profile), { day: "numeric", month: "short" })}`, total: 3, done: ph.wk };
  const left = 6 - ph.wk;
  return { label: `${ph.name} · week ${ph.wk} of 6`, detail: ph.deload ? "Deload week" : left === 1 ? "Deload next week" : `Deload in ${left} weeks`, total: 6, done: ph.wk };
}

/** This week, Monday to Sunday: trained, rest, planned, and weigh-ins. */
export function weekDots(ctx: Ctx) {
  const { profile, sessions, body, today } = ctx, m = monday(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(m, i), dk = dayKey(profile, d);
    const did = Object.values(sessions).some(s => s.date === d && trained(s));
    const plannedDay = !!dayDef(profile, dk) && !dayDef(profile, dk).optional && !!profile.clearance && d >= profile.clearance;
    return { d, did, planned: plannedDay, mt: dk === "mt", weighed: !!body[d]?.w, future: d > today, today: d === today };
  });
}

export type HomeCard = "today" | "body" | "rings";
/** Smart order: weigh-in first in the morning, the workout during the day, food in the evening. */
export function homeOrder(hour: number, weighed: boolean, workoutDone: boolean): HomeCard[] {
  if (hour < 11 && !weighed) return ["body", "today", "rings"];
  if (hour >= 19 || workoutDone) return ["body", "rings", "today"];
  return ["today", "rings", "body"];
}
