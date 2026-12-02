import { addDays, daysBetween, monday, wdIdx } from "./dates.ts";
import type { Profile, Session } from "./types.ts";

export interface Exercise {
  n: string; m: Muscle; s: number; r: [number, number]; rest: number; inc: number;
  pri?: 1; c?: 1; bo?: 1; bw?: 1; chest?: 1; re?: [number, number, number]; tech?: "lp" | "drop"; note?: string;
}
export type Muscle = "Back" | "Biceps" | "Forearms" | "Chest" | "Shoulders" | "Triceps" | "Quads" | "Hamstrings" | "Glutes" | "Calves";
export const MUSCLES: Muscle[] = ["Back", "Biceps", "Forearms", "Quads", "Chest", "Shoulders", "Triceps", "Hamstrings", "Glutes", "Calves"];

const PAD = "If the chest pad presses on your scars during re-entry, do single-arm cable rows instead.";

export const EX: Record<string, Exercise> = {
  latpd: { n: "Lat pulldown, neutral grip", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, pri: 1, c: 1 },
  wpull: { n: "Pull-up, weighted or assisted", m: "Back", s: 2, r: [6, 10], rest: 180, inc: 2.5, pri: 1, c: 1, bw: 1, note: "Log added weight. Assisted: log the assistance as a negative number." },
  mroww: { n: "Row machine, wide grip", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, pri: 1, c: 1, note: PAD },
  mrow: { n: "Row machine, close grip", m: "Back", s: 2, bo: 1, r: [6, 8], rest: 180, inc: 2.5, pri: 1, c: 1, note: PAD },
  incdbrow: { n: "Incline-bench dumbbell row", m: "Back", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 2, pri: 1, c: 1, note: PAD },
  sacr: { n: "Single-arm cable row", m: "Back", s: 1, r: [10, 12], rest: 120, inc: 2.5, c: 1 },
  pullover: { n: "Cable pullover", m: "Back", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "lp" },
  bayes: { n: "Bayesian cable curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  incurl: { n: "Incline dumbbell curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  ezcurl: { n: "EZ-bar curl", m: "Biceps", s: 2, r: [6, 8], rest: 120, inc: 2.5, pri: 1, tech: "lp" },
  preacher: { n: "Preacher curl", m: "Biceps", s: 2, r: [8, 10], rest: 90, inc: 1, pri: 1, tech: "lp" },
  hammer: { n: "Hammer curl", m: "Forearms", s: 1, r: [8, 12], rest: 90, inc: 1, tech: "lp" },
  wrist: { n: "Wrist curl + reverse curl superset", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 1, pri: 1, tech: "lp" },
  revcurl: { n: "Reverse-grip EZ curl", m: "Forearms", s: 2, r: [10, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  bbwrist: { n: "Behind-the-back wrist curl", m: "Forearms", s: 2, r: [12, 15], rest: 60, inc: 2.5, pri: 1, tech: "lp" },
  wext: { n: "Wrist extension", m: "Forearms", s: 1, r: [12, 15], rest: 60, inc: 1, tech: "lp" },
  mpress: { n: "Machine chest press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [1, 2, 2] },
  smithinc: { n: "Incline Smith press", m: "Chest", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [1, 2, 2] },
  incdb: { n: "Incline dumbbell press", m: "Chest", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2, c: 1, chest: 1, re: [0, 1, 2] },
  lowinc: { n: "Low-incline machine press", m: "Chest", s: 2, bo: 1, r: [8, 10], rest: 180, inc: 2.5, c: 1, chest: 1, re: [0, 1, 2] },
  fly: { n: "Cable fly, high to low", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "lp" },
  pecdeck: { n: "Pec deck", m: "Chest", s: 1, r: [10, 12], rest: 90, inc: 2.5, chest: 1, re: [0, 0, 1], tech: "drop" },
  shpress: { n: "Machine shoulder press", m: "Shoulders", s: 1, r: [6, 10], rest: 150, inc: 2.5, c: 1 },
  lat: { n: "Cable lateral raise", m: "Shoulders", s: 2, r: [10, 15], rest: 75, inc: 1, tech: "lp" },
  reardelt: { n: "Rear-delt cable fly", m: "Shoulders", s: 1, r: [12, 15], rest: 75, inc: 1, tech: "drop" },
  ohtri: { n: "Overhead cable triceps extension", m: "Triceps", s: 2, r: [8, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  pushdown: { n: "Triceps pushdown", m: "Triceps", s: 1, r: [10, 12], rest: 90, inc: 2.5, tech: "drop" },
  skull: { n: "EZ-bar skull crusher", m: "Triceps", s: 2, r: [8, 10], rest: 120, inc: 2.5, pri: 1, tech: "lp" },
  sapush: { n: "Single-arm cable pushdown", m: "Triceps", s: 1, r: [10, 12], rest: 75, inc: 1, tech: "drop" },
  ohdb: { n: "Overhead dumbbell triceps extension", m: "Triceps", s: 1, r: [8, 12], rest: 90, inc: 2, tech: "lp" },
  hack: { n: "Hack squat", m: "Quads", s: 2, bo: 1, r: [6, 8], rest: 180, inc: 5, pri: 1, c: 1 },
  smithsq: { n: "Smith machine squat, feet forward", m: "Quads", s: 2, bo: 1, r: [6, 10], rest: 180, inc: 5, pri: 1, c: 1, note: "Feet a step in front of the bar, torso upright. Keeps the load off your lower back." },
  legpress: { n: "Leg press, feet low and narrow", m: "Quads", s: 1, r: [10, 12], rest: 180, inc: 10, pri: 1, c: 1, note: "Keep your lower back on the pad; stop the descent before your hips curl up." },
  legext: { n: "Leg extension", m: "Quads", s: 2, r: [10, 12], rest: 90, inc: 2.5, pri: 1, tech: "lp" },
  legcurl: { n: "Seated leg curl", m: "Hamstrings", s: 2, r: [8, 10], rest: 90, inc: 2.5, tech: "lp" },
  lylegcurl: { n: "Lying leg curl", m: "Hamstrings", s: 2, r: [8, 10], rest: 90, inc: 2.5, tech: "lp" },
  hipthrust: { n: "Hip thrust, machine", m: "Glutes", s: 2, bo: 1, r: [8, 10], rest: 150, inc: 5, c: 1 },
  adductor: { n: "Adductor machine", m: "Glutes", s: 1, r: [10, 12], rest: 90, inc: 5, tech: "drop" },
  scalf: { n: "Standing calf raise", m: "Calves", s: 2, r: [8, 12], rest: 75, inc: 5, tech: "lp" },
  seatcalf: { n: "Seated calf raise", m: "Calves", s: 2, r: [10, 15], rest: 75, inc: 5, tech: "lp" }
};

export interface Day { name: string; focus: string; optional?: boolean; items: [string, string | null, number?][] }
export const DAYS: Record<string, Day> = {
  pull: { name: "Pull", focus: "Back width · biceps · forearms", items: [["latpd", "wpull"], ["mroww", "incdbrow"], ["sacr", null], ["pullover", null], ["bayes", "incurl"], ["hammer", null], ["wrist", null]] },
  push: { name: "Push", focus: "Chest · shoulders · triceps", items: [["mpress", "smithinc"], ["incdb", "lowinc"], ["fly", "pecdeck"], ["shpress", null], ["lat", null], ["ohtri", null], ["pushdown", null]] },
  legsB: { name: "Legs B", focus: "Hamstrings · glutes · quads", items: [["legcurl", "lylegcurl"], ["smithsq", "hack"], ["hipthrust", null], ["legext", null], ["adductor", null], ["scalf", null]] },
  arms: { name: "Arms", focus: "Biceps · triceps · forearms", optional: true, items: [["ezcurl", "preacher"], ["skull", null], ["sapush", null], ["revcurl", null], ["bbwrist", null]] },
  upper: { name: "Upper", focus: "Back thickness · arms · chest", items: [["mrow", "incdbrow"], ["wpull", "latpd"], ["smithinc", "mpress"], ["reardelt", null], ["preacher", "ezcurl"], ["ohdb", null], ["wext", null]] },
  legsA: { name: "Legs A", focus: "Quads first", items: [["hack", "smithsq"], ["legpress", null], ["legext", null], ["lylegcurl", "legcurl"], ["seatcalf", null]] }
};
/** Monday … Sunday */
export const SCHEDULE = ["pull", "push", "legsB", "arms", "upper", "legsA", "rest"];

export type PhaseKey = "recovery" | "re" | "build";
export interface Phase { key: PhaseKey; name: string; w: number; wk: number; rir: number; block: number; deload: boolean; tech: boolean }

export const weekNo = (p: Profile, date: string) => Math.floor(daysBetween(monday(p.clearance), monday(date)) / 7) + 1;
export const buildStart = (p: Profile) => addDays(monday(p.clearance), 21);

export function phase(p: Profile, date: string): Phase {
  const none = { block: 0, deload: false, tech: false };
  if (!p.clearance || date < p.clearance) return { key: "recovery", name: "Recovery", w: 0, wk: 0, rir: 3, ...none };
  const w = weekNo(p, date);
  if (w <= 3) return { key: "re", name: "Re-entry", w, wk: w, rir: [4, 3, 2][w - 1], ...none };
  const b = w - 4, block = Math.floor(b / 6) + 1, wk = (b % 6) + 1, deload = wk === 6;
  return { key: "build", name: "Build " + block, w, wk, block, deload, rir: [1, 0, 0, 0, 0, 3][wk - 1], tech: wk >= 3 && wk <= 5 };
}
export const targetRir = (ex: Exercise, ph: Phase) => (ph.key === "re" && ex.chest ? Math.max(3, ph.rir) : ph.rir);

export function scheduledDay(p: Profile, date: string) {
  const k = SCHEDULE[wdIdx(date)];
  return k === "arms" && p.mt ? "mt" : k;
}
/** The day key for a date, after rescheduling. Can be a DAYS key, "rest", "mt", "moved" or "skipped". */
export function dayKey(p: Profile, date: string) {
  return p.overrides?.[date] || scheduledDay(p, date);
}
export const isTraining = (dk: string) => !!DAYS[dk];

export const stepFor = (p: Profile, id: string) => p.steps?.[id] || EX[id].inc;
const isOut = (p: Profile, id: string) => !!p.unavailable?.[id];

function pickId(p: Profile, main: string, alt: string | null, useAlt: boolean, used: Set<string>) {
  const order = useAlt && alt ? [alt, main] : [main, alt];
  for (const id of order) {
    if (!id) continue;
    if (!isOut(p, id) && !used.has(id)) return id;
    const r = p.replacements?.[id]; // the replacement you picked yourself
    if (r && EX[r] && !isOut(p, r) && !used.has(r)) return r;
  }
  const m = EX[main];
  return Object.keys(EX).find(id => EX[id].m === m.m && !isOut(p, id) && !used.has(id) && !!EX[id].c === !!m.c && !(EX[id].chest && !m.chest))
    || Object.keys(EX).find(id => EX[id].m === m.m && !isOut(p, id) && !used.has(id)) || null;
}

export interface PlanItem { id: string; ex: Exercise; sets: number; base: string; other: string | null; swappedFrom?: string; skipped?: boolean; dropped?: boolean }

export function basePlan(p: Profile, date: string, dk: string): PlanItem[] {
  const ph = phase(p, date), day = DAYS[dk];
  if (!day) return [];
  const useAlt = ph.key === "build" && ph.block % 2 === 0, used = new Set<string>();
  const out: PlanItem[] = [];
  for (const [main, alt, sOver] of day.items) {
    const id = pickId(p, main, alt, useAlt, used);
    if (!id) continue;
    used.add(id);
    const ex = EX[id];
    let sets = sOver || ex.s;
    if (ph.key === "re") sets = ex.chest ? Math.min(sets, ex.re![ph.wk - 1]) : Math.min(sets, [1, 2, 2][ph.wk - 1]);
    else if (ph.key === "build" && ph.deload) sets = 1;
    if (sets <= 0) continue;
    out.push({ id, ex, sets, base: id, other: null, _cand: [main, alt] } as PlanItem & { _cand: (string | null)[] });
  }
  for (const it of out as (PlanItem & { _cand: (string | null)[] })[]) {
    it.other = it._cand.find(x => x && x !== it.id && !isOut(p, x) && !used.has(x)) || null;
    delete (it as Partial<typeof it>)._cand;
  }
  return out;
}

/** The plan as it applies to one session: swaps, light day, custom order and skips. */
export function sessionPlan(p: Profile, date: string, dk: string, s?: Session | null): PlanItem[] {
  let pl = basePlan(p, date, dk).map(it => {
    const sw = s?.swaps?.[it.id];
    return sw && EX[sw] ? { ...it, id: sw, ex: EX[sw], swappedFrom: it.id } : it;
  });
  if (s?.light) pl = pl.map(it => (it.ex.bo && it.sets > 1 ? { ...it, sets: 1 } : it));
  if (s?.order?.length) {
    const pos = (id: string) => { const i = s.order!.indexOf(id); return i < 0 ? 999 : i; };
    pl = pl.map((it, i) => ({ it, i })).sort((a, b) => (pos(a.it.base) - pos(b.it.base)) || a.i - b.i).map(x => x.it);
  }
  pl = pl.map(it => ({ ...it, skipped: !!s?.skipped?.[it.base] }));
  if (s?.short) {
    const keep = shortKeep(pl.filter(it => !it.skipped), s);
    pl = pl.map(it => (it.skipped || keep.has(it.base) ? it : { ...it, skipped: true, dropped: true }));
  }
  return pl;
}

/** Rough session length in minutes: every set plus its rest, and a couple of minutes per exercise to set up. */
export const estMinutes = (items: PlanItem[]) => Math.round(items.reduce((a, p) => a + p.sets * (p.ex.rest + 45), 0) / 60) + items.length * 2;
export const SHORT_MIN = 30;
const importance = (ex: Exercise) => (ex.c && ex.pri ? 3 : ex.c ? 2 : ex.pri ? 1 : 0);
/** Which exercises stay in a short session: big priority lifts first, then the rest while it still fits in ~30 min. Started exercises always stay. */
function shortKeep(items: PlanItem[], s: Session): Set<string> {
  const started = (it: PlanItem) => (s.sets?.[it.id] || []).some(x => x.done);
  const order = items.map((it, i) => ({ it, i })).sort((a, b) => (Number(started(b.it)) - Number(started(a.it))) || (importance(b.it.ex) - importance(a.it.ex)) || a.i - b.i);
  const keep: PlanItem[] = [];
  for (const { it } of order) if (started(it) || !keep.length || estMinutes([...keep, it]) <= SHORT_MIN) keep.push(it);
  return new Set(keep.map(it => it.base));
}

/** Days with Muay Thai: Tuesday evening and the Thursday that replaces Arms. */
export const thaiDay = (p: Profile, date: string) => !!p.mt && (wdIdx(date) === 1 || dayKey(p, date) === "mt");

export function coachNotes(p: Profile, date: string, dk: string): string[] {
  const ph = phase(p, date), out: string[] = [];
  if (ph.key === "re") {
    out.push(`<b>Re-entry week ${ph.wk} of 3.</b> ` + [
      "One working set per exercise, stopping about 4 reps short of failure (RPE 6). Chest: machine press only, around half your pre-surgery weight.",
      "Two sets on most exercises now, RPE 7. Incline pressing comes back. Chest stays at RPE 7 or lower.",
      "RPE 8: two reps short of failure. Flys return, light and controlled. Next week you start training to failure."][ph.wk - 1]);
    if (basePlan(p, date, dk).some(x => x.ex.chest)) out.push("Stop a chest set straight away if you feel pulling, pain or swelling around the scars.");
  } else if (ph.key === "build") {
    out.push(`<b>${ph.name}, week ${ph.wk} of 6.</b> ` + [
      "New block. Every working set stops 1 rep short of failure (RPE 9) while you find your weights.",
      "Every working set to failure from now on. Low volume only works if each set really counts.",
      "Failure on every set, plus a technique on the last set of isolation exercises: lengthened partials or a drop set.",
      "Failure plus last-set techniques. Beat your logbook: one more rep or a bit more weight.",
      "Last hard week. Failure plus techniques; go for rep PRs.",
      "Deload. One set per exercise, about 90% weight, stop 3 reps short (RPE 7). Fatigue drops, strength comes back."][ph.wk - 1]);
    if (!ph.deload) out.push("Big lifts: a heavy top set, then a back-off set about 10% lighter. Both to failure.");
  }
  if (p.mt && wdIdx(date) === 1) out.push("Muay Thai tonight. Lift at least 6 hours before, or keep this session short.");
  return out;
}

/** One-line summary of the week, shown above the details in the coach card. */
export function coachShort(p: Profile, date: string): string | null {
  const ph = phase(p, date);
  if (ph.key === "re") return `Re-entry week ${ph.wk} · stop ${[4, 3, 2][ph.wk - 1]} reps short`;
  if (ph.key !== "build") return null;
  if (ph.deload) return "Deload · one easy set each";
  return ph.wk === 1 ? "Week 1 · stop 1 rep short" : ph.wk === 2 ? "Week 2 · every set to failure" : `Week ${ph.wk} · failure + last-set technique`;
}

export const r1 = (x: number) => Math.round(x * 10) / 10;

export function warmupText(ex: Exercise, firstForMuscle: boolean, topW: number, step: number): string | null {
  if (!firstForMuscle && !ex.c) return null;
  const ramp: [number, number][] = firstForMuscle && ex.c ? [[0.5, 8], [0.7, 4], [0.85, 2]] : [[0.7, 5]];
  if (ex.bw || !(topW > 0)) return ramp.length > 1 ? "2–3 ramp-up sets (about 50% × 8, 70% × 4, 85% × 2)" : "1 feeder set at about 70% × 5";
  const seen = new Set<number>();
  return ramp.map(([f, r]) => [r1(Math.max(step, Math.round((topW * f) / step) * step)), r] as [number, number])
    .filter(([x]) => !seen.has(x) && !!seen.add(x)).map(([x, r]) => `${x} × ${r}`).join(" · ");
}
export function techText(ex: Exercise, ph: Phase): string | null {
  if (!ph.tech || ex.c || !ex.tech) return null;
  return ex.tech === "drop" ? "drop set. At failure, take about 25% off and go to failure again."
    : "lengthened partials. At failure, keep going with half reps in the stretched position until you can't move it.";
}

/** A lifting day earlier this week that was missed and not yet moved or skipped. */
export function missedDay(p: Profile, sessions: Record<string, Session>, today: string): { date: string; dk: string } | null {
  if (!p.clearance || today < p.clearance) return null;
  const m = monday(today);
  for (let d = m; d < today; d = addDays(d, 1)) {
    if (d < p.clearance) continue;
    const dk = dayKey(p, d), day = DAYS[dk];
    if (!day || day.optional) continue;
    const s = sessions["s-" + d + "-" + dk];
    const any = s && Object.values(s.sets || {}).some(a => a.some(x => x.done));
    if (!any) return { date: d, dk };
  }
  return null;
}
/** The next free (rest) day after `from` in the same week, used to absorb a displaced workout. */
export function nextFreeDay(p: Profile, from: string): string | null {
  const end = addDays(monday(from), 6);
  for (let d = addDays(from, 1); d <= end; d = addDays(d, 1)) {
    const dk = dayKey(p, d);
    if (dk === "rest" || (DAYS[dk]?.optional)) return d;
  }
  return null;
}
