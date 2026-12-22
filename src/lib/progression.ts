import { EX, phase, r1, stepFor, targetRir, type PlanItem } from "./program.ts";
import { addDays, daysBetween, monday } from "./dates.ts";
import type { Ctx, Session, SetEntry } from "./types.ts";

export type Badge = "up" | "down" | "hold" | "deload" | "cap" | "new" | "flag" | "ease";
export interface Plan {
  tRpe: number;
  /** Planned weight per set ("" when unknown). */
  ws: (number | "")[];
  /** Target reps per set ("" when unknown). */
  reps: string[];
  repsPh: string;
  badge: Badge;
  text: string;
  last: { w: number; r: number; rpe: number | null }[];
  caution?: boolean;
  /** The back-off set was recalculated from today's top set. */
  live?: boolean;
}

export const goodSet = (x?: SetEntry) =>
  !!x && x.done && x.w !== "" && x.w != null && x.r !== "" && x.r != null && !isNaN(+x.w) && +x.r > 0;

export function history(sessions: Record<string, Session>, id: string, beforeDate: string): Session[] {
  return Object.values(sessions)
    .filter(s => s.date < beforeDate && (s.sets?.[id] || []).some(goodSet))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}
export const e1 = (w: number, r: number, rir = 0) => w * (1 + (r + rir) / 30);

/**
 * What to lift today. With `cur` (today's session) the back-off set follows the top set you just logged:
 * if you lifted a different weight than planned, or 2+ reps more or fewer, the back-off is scaled to match.
 */
export function plan(ctx: Ctx, p: PlanItem, date: string, cur?: Session | null): Plan {
  const res = planFromHistory(ctx, p, date), ex = p.ex, [lo, hi] = ex.r;
  const t0 = cur?.sets?.[p.id]?.[0], t1 = cur?.sets?.[p.id]?.[1];
  if (!ex.bo || p.sets < 2 || !goodSet(t0) || t1?.done || res.badge === "deload" || res.badge === "flag") return res;
  const step = stepFor(ctx.profile, p.id), snap = (x: number) => r1(Math.round(x / step) * step);
  const topW = +t0!.w, topR = +t0!.r, eT = e1(Math.max(topW, 1), topR);
  let w2: number;
  if (res.ws[0] === "" || res.ws[1] === "" || res.ws[1] == null) w2 = snap(topW * 0.9) || topW;
  else {
    if (topW === res.ws[0] && Math.abs(topR - (+res.reps[0] || lo)) < 2) return res; // went as planned
    w2 = snap(+res.ws[1] * (eT / e1(Math.max(+res.ws[0], 1), +res.reps[0] || lo)));
  }
  w2 = Math.max(step, Math.min(w2, topW));
  const reps2 = Math.max(lo, Math.min(hi, Math.floor((eT * 0.97 / Math.max(w2, 1) - 1) * 30)));
  const ws = [...res.ws], reps = [...res.reps]; ws[1] = w2; reps[1] = String(reps2);
  return { ...res, ws, reps, live: true, text: res.text + ` <b>Back-off adjusted</b> to today's top set (${topW}×${topR}): ${w2} kg × ${reps2}.` };
}

function planFromHistory(ctx: Ctx, p: PlanItem, date: string): Plan {
  const { profile } = ctx;
  const ph = phase(profile, date), ex = p.ex, [lo, hi] = ex.r, tRir = targetRir(ex, ph), tRpe = 10 - tRir, n = p.sets;
  const step = stepFor(profile, p.id);
  const eff = tRpe >= 10 ? "to failure" : "at RPE " + tRpe;
  const all = history(ctx.sessions, p.id, date);
  const h = all.find(s => !phase(profile, s.date).deload) || all[0];
  const base = { tRpe, reps: Array(n).fill("") as string[], ws: Array(n).fill("") as (number | "")[], repsPh: `${lo}–${hi}`, last: [] as Plan["last"] };
  const snap = (x: number) => r1(Math.round(x / step) * step);
  const boW = (w: number) => (ex.bo && w > 0 ? snap(w * 0.9) || w : w);
  const mk = (w: number) => Array.from({ length: n }, (_, k) => (k === 0 ? w : boW(w)));
  const boTxt = (w: number) => (ex.bo && n > 1 && w > 0 ? `, back-off set ${boW(w)} kg` : "");

  if (!h) {
    if (ex.chest && ph.key === "re")
      return { ...base, badge: "new", caution: true, text: `First time back: start around half your pre-surgery weight. Aim for ${hi} reps ${eff}. The app takes it from there.` };
    return { ...base, badge: "new", text: `No log yet. Pick a weight you can do for ${lo}–${hi} reps ${eff}${ex.bo && n > 1 ? "; the back-off set is about 10% lighter" : ""}. From next time the app sets the weight for you.` };
  }

  const hRir = targetRir(ex, phase(profile, h.date));
  const last = h.sets[p.id].filter(goodSet).map(x => ({ w: +x.w, r: +x.r, rpe: x.rpe !== "" && x.rpe != null ? +x.rpe : null }));
  const top = last[0], lw = top.w, bodyw = !!ex.bw || lw <= 0;
  const best = e1(Math.max(lw, 1), top.r, top.rpe != null ? Math.max(0, 10 - top.rpe) : hRir);
  const lastTxt = last.map(x => `${x.w}×${x.r}${x.rpe != null ? " @" + x.rpe : ""}`).join(", ");
  const estReps = (w: number) => Math.max(lo, Math.min(hi, Math.floor((best / Math.max(w, 1) - 1) * 30 - tRir)));
  const easy = top.rpe != null && top.rpe <= 10 - hRir - 1.5, grind = top.rpe != null && top.rpe >= 10 - hRir + 1.5;
  const withLast = { ...base, last };

  if (h.flags?.[p.id]) {
    const w = bodyw ? lw : r1(Math.max(step, lw - step)), ws = mk(w);
    return { ...withLast, ws, badge: "flag", caution: true, reps: ws.map(() => String(lo)), text: `Last time you flagged pain or pulling (${lastTxt}). One step lighter: ${w} kg${boTxt(w)}, ${lo} controlled reps. Stop the set if it comes back.` };
  }
  // Layoff: 10+ days without training this muscle (holiday, illness). Start lighter and build back in a session or two.
  const lastMuscle = Object.values(ctx.sessions).filter(s => s.date < date && Object.entries(s.sets || {}).some(([id, a]) => EX[id]?.m === ex.m && a.some(goodSet))).map(s => s.date).sort().pop();
  const gap = lastMuscle ? daysBetween(lastMuscle, date) : 0;
  if (gap >= 10 && !bodyw && !(ph.key === "build" && ph.deload)) {
    let w = snap(lw * (gap >= 21 ? 0.9 : 0.95)); if (w >= lw) w = r1(Math.max(step, lw - step));
    const ws = mk(w);
    return { ...withLast, ws, reps: ws.map(x => String(estReps(+x))), badge: "ease", text: `${gap} days since you last trained ${ex.m.toLowerCase()}. Easing back in at ${w} kg${boTxt(w)}; you'll be back at ${lw} kg within a session or two. Last time ${lastTxt}.` };
  }
  if (ph.key === "build" && ph.deload) {
    const w = bodyw ? lw : snap(lw * 0.9) || lw;
    return { ...withLast, ws: Array(n).fill(w), badge: "deload", reps: Array(n).fill(String(lo)), text: `Deload: ${w} kg, about ${lo} reps, stop 3 short of failure. Last time ${lastTxt}.` };
  }
  // Light exercises: one step can be a 15%+ jump. Earn it with 2 reps past the range first, so the next weight still lands in range.
  const jump = !bodyw && lw > 0 ? step / lw : 0, past = jump > 0.1 ? 2 : 0;
  if (past && top.r >= hi && top.r < hi + past) {
    const ws = Array.from({ length: n }, (_, k) => last[k]?.w ?? lw), reps = ws.map((_, k) => String((last[k]?.r ?? top.r) + 1));
    return { ...withLast, ws, reps, badge: "hold", text: `One step up is a big jump here (+${Math.round(jump * 100)}%). First build to ${hi + past} reps at ${lw} kg, then go up. Last time ${lastTxt}.` };
  }
  if (top.r >= hi) {
    let k: number;
    if (bodyw) k = 1;
    else { const ideal = best / (1 + (lo + 1 + tRir) / 30); k = Math.floor((ideal - lw) / step + 1e-9); k = Math.max(1, Math.min(easy ? 3 : 2, k)); }
    let w = r1(lw + k * step), capped = false;
    if (ex.chest && ph.key === "re" && lw > 0) { const cap = Math.max(lw * 1.1, lw + step); while (w > cap + 1e-9 && k > 1) { k--; w = r1(lw + k * step); capped = true; } }
    const ws = mk(w), reps = ws.map(x => String(bodyw ? lo : estReps(+x)));
    const text = capped
      ? `Top set hit ${top.r} reps (${lastTxt}). You could go heavier, but the re-entry limit keeps chest to one step a week: ${w} kg${boTxt(w)}.`
      : `<b>Time to go up.</b> Your top set hit ${top.r} reps, the top of the range (${lastTxt})${easy ? " and it felt easy" : ""}. New weight: ${w} kg${boTxt(w)}.`;
    return { ...withLast, ws, reps, badge: capped ? "cap" : "up", caution: capped, text };
  }
  if (top.r < lo && !bodyw) {
    const ideal = best / (1 + (lo + 1 + tRir) / 30);
    let k = Math.floor((ideal - lw) / step); k = Math.max(-2, Math.min(-1, k));
    const w = r1(Math.max(step, lw + k * step)), ws = mk(w);
    return { ...withLast, ws, reps: ws.map(x => String(estReps(+x))), badge: "down", text: `Top set was ${top.r} reps, below the ${lo}-rep minimum (${lastTxt}). Dropping to ${w} kg${boTxt(w)} so you train in the right range.` };
  }
  const harder = tRir < hRir, ws: number[] = [], reps: string[] = [];
  for (let k = 0; k < n; k++) {
    const L = last[k];
    if (k === 0) { ws.push(lw); reps.push(String(Math.min(hi, grind && !harder ? top.r : top.r + 1))); continue; }
    if (L && L.w > 0 && L.r >= hi && !bodyw) { ws.push(r1(L.w + step)); reps.push(String(lo)); continue; }
    const w = L ? L.w : boW(lw); ws.push(w); reps.push(String(L ? Math.min(hi, L.r + 1) : estReps(w)));
  }
  const text = grind ? `Last time (${lastTxt}) was a grind. Same weights, match those reps.`
    : `Same top weight, beat your logbook: ${reps[0]} reps on the top set${n > 1 ? ", " + reps.slice(1).join(" / ") + " after" : ""}. Last time ${lastTxt}.`;
  return { ...withLast, ws, reps, badge: "hold", text };
}

/** Best estimated 1RM of the logged sets for one exercise in a session. */
const bestE1 = (s: Session, id: string) => Math.max(0, ...(s.sets[id] || []).filter(goodSet).map(x => e1(Math.max(+x.w, 1), +x.r)));

/**
 * Stuck: the last 3 sessions (deloads and pain-flagged sessions left out) didn't beat the session before them.
 * Returns how many sessions it has been flat, or null when it's still moving.
 */
export function stalled(ctx: Ctx, id: string, date: string): number | null {
  const h = history(ctx.sessions, id, date).filter(s => !phase(ctx.profile, s.date).deload && phase(ctx.profile, s.date).key === "build" && !s.flags?.[id]);
  if (h.length < 4) return null;
  const e = h.map(s => bestE1(s, id));
  const flat = (k: number) => Math.max(...e.slice(0, k)) <= e[k] * 1.005; // the newest k sessions didn't beat session k
  if (!flat(3)) return null;
  let n = 3; while (n + 1 < e.length && flat(n + 1)) n++;
  return n;
}

/** Personal records set in a session compared with everything logged before it. */
export function sessionPRs(sessions: Record<string, Session>, s: Session): { id: string; kind: "weight" | "e1rm"; value: number; set: string }[] {
  const out: { id: string; kind: "weight" | "e1rm"; value: number; set: string }[] = [];
  for (const id of Object.keys(s.sets || {})) {
    const done = s.sets[id].filter(goodSet);
    if (!done.length) continue;
    const prev = Object.values(sessions).filter(x => x.date < s.date).flatMap(x => (x.sets?.[id] || []).filter(goodSet));
    if (!prev.length) continue;
    const bestE = Math.max(...done.map(x => e1(+x.w, +x.r))), prevE = Math.max(...prev.map(x => e1(+x.w, +x.r)));
    const bestW = Math.max(...done.map(x => +x.w)), prevW = Math.max(...prev.map(x => +x.w));
    const bs = done.find(x => e1(+x.w, +x.r) === bestE)!;
    if (bestW > prevW && bestW > 0) out.push({ id, kind: "weight", value: bestW, set: `${bs.w}×${bs.r}` });
    else if (bestE > prevE + 0.01 && bestW > 0) out.push({ id, kind: "e1rm", value: Math.round(bestE), set: `${bs.w}×${bs.r}` });
  }
  return out;
}
export const sessionVolume = (s: Session) =>
  Object.values(s.sets || {}).flat().filter(goodSet).reduce((a, x) => a + Math.max(0, +x.w) * +x.r, 0);

export interface PrRow { id: string; heaviest: { w: number; r: number; date: string }; best: { w: number; r: number; e1: number; date: string } }
/** All-time bests per exercise: the heaviest set, and the set with the best estimated 1RM. */
export function prBoard(sessions: Record<string, Session>): PrRow[] {
  const out: Record<string, PrRow> = {};
  for (const s of Object.values(sessions)) for (const [id, sets] of Object.entries(s.sets || {})) for (const x of sets.filter(goodSet)) {
    const w = +x.w, r = +x.r, e = e1(Math.max(w, 1), r), cur = out[id];
    if (!cur) { out[id] = { id, heaviest: { w, r, date: s.date }, best: { w, r, e1: e, date: s.date } }; continue; }
    if (w > cur.heaviest.w || (w === cur.heaviest.w && r > cur.heaviest.r)) cur.heaviest = { w, r, date: s.date };
    if (e > cur.best.e1) cur.best = { w, r, e1: e, date: s.date };
  }
  return Object.values(out);
}

/** Best estimated 1RM per session for one exercise, oldest first (for the mini chart on the exercise card). */
export function e1Trend(sessions: Record<string, Session>, id: string, upToDate: string, n = 10): number[] {
  return Object.values(sessions).filter(s => s.date <= upToDate && (s.sets?.[id] || []).some(goodSet)).sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-n).map(s => Math.max(...s.sets[id].filter(goodSet).map(x => e1(Math.max(+x.w, 1), +x.r))));
}

/**
 * Built-up fatigue: big lifts trained in the last 7 days whose best set dropped more than 2.5% against the session before.
 * Three or more of those in one week is the sign to deload now instead of waiting for week 6.
 */
export function fatigue(ctx: Ctx, date: string): string[] {
  const ph = phase(ctx.profile, date);
  if (ph.key !== "build" || ph.deload) return [];
  const from = addDays(date, -6), out: string[] = [];
  const ids = new Set(Object.values(ctx.sessions).filter(s => s.date >= from && s.date <= date).flatMap(s => Object.keys(s.sets || {})));
  for (const id of ids) {
    if (!EX[id]?.c) continue;
    const h = history(ctx.sessions, id, addDays(date, 1)).filter(s => !phase(ctx.profile, s.date).deload && !s.flags?.[id] && !s.light);
    if (h.length < 2 || h[0].date < from || daysBetween(h[1].date, h[0].date) >= 10) continue; // back from a break: planned lighter on purpose
    if (bestE1(h[0], id) < bestE1(h[1], id) * 0.975) out.push(id);
  }
  return out.length >= 3 ? out : [];
}
/** The Monday of the week to mark as an extra deload week. */
export const deloadWeek = (date: string) => monday(date);
