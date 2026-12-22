import { addDays, daysBetween, monday } from "./dates.ts";
import { buildStart } from "./program.ts";
import type { BodyEntry, Pace, Profile } from "./types.ts";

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
/** How fast to gain, as a share of your bodyweight per month. "fast" is what the app used before this setting existed. */
export const PACES: Record<Pace, { label: string; pct: number; hint: string }> = {
  lean: { label: "Lean", pct: 0.25, hint: "Slowest, least fat. For when you're close to your old strength." },
  steady: { label: "Steady", pct: 0.5, hint: "The usual pace for an experienced lifter." },
  fast: { label: "Fast", pct: 0.75, hint: "For regaining muscle you had before, or early in a bulk." }
};
export const paceOf = (p: Profile): Pace => p.pace ?? "fast";
/** Target gain in kg per week: zero until the first build block, then your pace times your bodyweight. */
export const targetRate = (p: Profile, date: string, bw?: number) =>
  p.clearance && date >= buildStart(p) ? (PACES[paceOf(p)].pct / 100) * (bw || p.holdKg || 70) / 4.345 : 0;

export type VerdictKey = "ok" | "fast" | "slow";
/** Is the trend on pace? Around a gain target: more than about double is fast, under about a third is slow. */
export function verdictAt(p: Profile, body: Body, tm: Record<string, number>, end: string): { k: VerdictKey; r: number } | null {
  const r = rateAt(body, tm, end);
  if (r == null) return null;
  const t = targetRate(p, end, tm[end]);
  if (t > 0) return { k: r > 2 * t + 0.02 ? "fast" : r < t * 0.35 ? "slow" : "ok", r };
  return { k: r > 0.15 ? "fast" : r < -0.15 ? "slow" : "ok", r };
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
  return d <= b ? p.holdKg : p.holdKg * (1 + ((daysBetween(b, d) / 30.4) * PACES[paceOf(p)].pct) / 100);
}
export const weekOf = (d: string) => monday(d);
