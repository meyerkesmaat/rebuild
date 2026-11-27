import { addDays, daysBetween, monday } from "./dates.ts";
import { buildStart } from "./program.ts";
import type { BodyEntry, Profile } from "./types.ts";

type Body = Record<string, BodyEntry>;
export const TAGS: [string, string][] = [["salty", "Salty or late meal"], ["alcohol", "Alcohol"], ["sleep", "Bad sleep"], ["mt", "After Muay Thai"], ["sick", "Sick"], ["cheat", "Big cheat meal"]];

const counts = (e?: BodyEntry) => !!(e && e.w && !(e.tags && e.tags.length));

/** Exponentially smoothed weight trend per day. Tagged days are left out. */
export function trendMap(body: Body, today: string): Record<string, number> {
  const ds = Object.keys(body).filter(d => body[d]?.w).sort(), m: Record<string, number> = {};
  if (!ds.length) return m;
  let t: number | null = null;
  const end = today > ds[ds.length - 1] ? today : ds[ds.length - 1];
  for (let d = ds[0]; d <= end; d = addDays(d, 1)) {
    const e = body[d];
    if (counts(e)) t = t === null ? +e!.w! : t + 0.1 * (+e!.w! - t);
    if (t !== null) m[d] = t;
  }
  return m;
}
export function weighCount(body: Body, end: string, n: number) { let c = 0; for (let i = 0; i < n; i++) if (counts(body[addDays(end, -i)])) c++; return c; }
export function rateAt(body: Body, tm: Record<string, number>, end: string) {
  const a = tm[addDays(end, -14)], b = tm[end];
  if (a == null || b == null || weighCount(body, end, 14) < 7) return null;
  return (b - a) / 2;
}
export const targetRate = (p: Profile, date: string) => (p.clearance && date >= buildStart(p) ? 0.12 : 0);

export type VerdictKey = "ok" | "fast" | "slow";
export function verdictAt(p: Profile, body: Body, tm: Record<string, number>, end: string): { k: VerdictKey; r: number } | null {
  const r = rateAt(body, tm, end);
  if (r == null) return null;
  if (targetRate(p, end) > 0) return { k: r > 0.25 ? "fast" : r < 0.04 ? "slow" : "ok", r };
  return { k: r > 0.15 ? "fast" : r < -0.15 ? "slow" : "ok", r };
}
export function tdee(body: Body, tm: Record<string, number>, end: string) {
  const start = addDays(end, -14);
  let sum = 0, n = 0;
  for (let i = 0; i < 14; i++) { const e = body[addDays(end, -i)]; if (e?.kcal) { sum += +e.kcal; n++; } }
  if (n < 10 || tm[end] == null || tm[start] == null) return { n, v: null as number | null };
  return { n, v: sum / n - ((tm[end] - tm[start]) * 7700) / 14 };
}
const r50 = (x: number) => Math.round(x / 50) * 50;

export interface CalorieAdvice { target: number | null; src: "tdee" | "start" | "none"; tdee?: number; n: number; adj: number }
export function calorieAdvice(p: Profile, body: Body, today: string): CalorieAdvice {
  const tm = trendMap(body, today), build = targetRate(p, today) > 0, surplus = build ? 150 : 0;
  const vNow = verdictAt(p, body, tm, today), vPrev = verdictAt(p, body, tm, addDays(today, -7));
  const both = vNow && vPrev && vNow.k === vPrev.k && vNow.k !== "ok";
  const adj = both ? (vNow!.k === "fast" ? -150 : 150) : 0, t = tdee(body, tm, today);
  if (t.v) return { target: r50(t.v + surplus), src: "tdee", tdee: r50(t.v), n: t.n, adj: 0 };
  const startK = p.kcalTarget ?? p.kcalStart;
  if (startK) return { target: r50(+startK + (p.kcalTarget ? 0 : surplus) + adj), src: "start", n: t.n, adj };
  return { target: null, src: "none", n: t.n, adj };
}
/** The calorie target to show: the one approved in a check-in, else the advice. */
export function currentKcalTarget(p: Profile, body: Body, today: string) {
  return p.kcalTarget ?? calorieAdvice(p, body, today).target;
}
export function streak(body: Body, today: string) {
  let d = body[today]?.w ? today : addDays(today, -1), n = 0;
  while (body[d]?.w) { n++; d = addDays(d, -1); }
  return n;
}
export const protHit = (body: Body, d: string) => { const e = body[d]; return !!(e && ((e.p && +e.p >= 120) || e.pOk)); };
export function lastWaist(body: Body, before: string) {
  const ds = Object.keys(body).filter(d => body[d].waist && d <= before).sort();
  return ds.length ? ds[ds.length - 1] : null;
}
export function targetBW(p: Profile, d: string) {
  if (!p.clearance || !p.holdKg) return p.holdKg || 0;
  const b = buildStart(p);
  return d <= b ? p.holdKg : p.holdKg + (daysBetween(b, d) / 30.4) * 0.5;
}
export const weekOf = (d: string) => monday(d);
