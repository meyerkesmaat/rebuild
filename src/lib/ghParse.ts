// Pure helpers for Google Health API responses (no native imports, so they can be unit-tested in Node).
import { addDays } from "./dates.ts";

/** kcal = active energy burned; foodKcal/protein = what you logged as food (Fitbit app). */
export interface GhDay { steps?: number; kcal?: number; sleepMin?: number; rhr?: number; weightKg?: number; foodKcal?: number; protein?: number }
export interface GhData { days: Record<string, GhDay>; syncedAt: number }

export type Civil = string | { date?: { year: number; month: number; day: number } } | { year: number; month: number; day: number } | undefined;
export const pad = (n: number) => String(n).padStart(2, "0");
export function dateOf(c: Civil): string | null {
  if (!c) return null;
  if (typeof c === "string") return c.slice(0, 10);
  const d = "date" in c && c.date ? c.date : (c as { year: number; month: number; day: number });
  return d && d.year ? `${d.year}-${pad(d.month)}-${pad(d.day)}` : null;
}
/** First number found in an object (rollup field names for calories aren't documented, so read flexibly). */
export function firstNumber(o: unknown): number | null {
  if (o == null) return null;
  if (typeof o === "number") return o;
  if (typeof o === "string" && o.trim() !== "" && !isNaN(+o)) return +o;
  if (typeof o === "object") for (const v of Object.values(o as object)) { const n = firstNumber(v); if (n != null) return n; }
  return null;
}

/** Adds up food logs (nutrition-log data points) per day: calories from energy.kcal, protein from the nutrients list. */
export function sumNutrition(points: Record<string, unknown>[], from: string): Record<string, { kcal: number; protein: number }> {
  const out: Record<string, { kcal: number; protein: number }> = {};
  for (const p of points) {
    const n = p.nutritionLog as { interval?: { civilStartTime?: Civil; startTime?: string }; energy?: { kcal?: number | string }; nutrients?: { nutrient?: string; quantity?: { grams?: number | string } }[] } | undefined;
    if (!n) continue;
    const d = dateOf(n.interval?.civilStartTime) ?? n.interval?.startTime?.slice(0, 10);
    if (!d || d < from) continue;
    const e = out[d] ??= { kcal: 0, protein: 0 };
    e.kcal += Number(n.energy?.kcal) || 0;
    for (const x of n.nutrients ?? []) if (x.nutrient === "PROTEIN") e.protein += Number(x.quantity?.grams) || 0;
  }
  for (const v of Object.values(out)) { v.kcal = Math.round(v.kcal); v.protein = Math.round(v.protein); }
  return out;
}

/** Sleep minutes → the 1–5 sleep score used in the pre-workout check-in. */
export const sleepScore = (min: number) => (min < 300 ? 1 : min < 360 ? 2 : min < 420 ? 3 : min < 480 ? 4 : 5);
export const fmtSleep = (min: number) => `${Math.floor(min / 60)}h ${pad(Math.round(min % 60))}m`;
/** Resting heart rate today versus the average of the 7 days before it. */
export function rhrDelta(data: GhData | null, date: string): number | null {
  if (!data) return null; const now = data.days[date]?.rhr; if (!now) return null;
  const prev = Array.from({ length: 7 }, (_, i) => data.days[addDays(date, -1 - i)]?.rhr).filter((x): x is number => !!x);
  return prev.length >= 3 ? Math.round(now - prev.reduce((a, b) => a + b, 0) / prev.length) : null;
}
