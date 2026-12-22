// Builds a new program from a few answers: experience, lifting days, focus muscles, split and session length.
// Rule-based and deterministic (no AI, works offline). It only uses exercises from the library in program.ts,
// keeps the app's low-volume style (1–2 hard sets per exercise) and skips exercises you replaced for good.
import { EX, MUSCLES, thaiDays, type Muscle } from "./program.ts";
import type { CustomProgram, GenAnswers, Profile, ProgramDay } from "./types.ts";

type Kind = "push" | "pull" | "legs" | "upper" | "lower" | "full";
/** A slot is one exercise in a day: candidates in order of preference; `opt` slots are the first to go when time is short. */
interface Slot { ids: string[]; opt?: 1 }
const T: Record<Kind, { name: string; slots: Slot[] }> = {
  push: { name: "Push", slots: [{ ids: ["mpress", "smithinc", "dbbench", "smithbench", "bench"] }, { ids: ["incdb", "lowinc", "incbench", "chestdip"] }, { ids: ["shpress", "dbshpress", "smithohp"] }, { ids: ["lat", "dblat", "mlat"] }, { ids: ["ohtri", "skull", "dbskull"] }, { ids: ["fly", "pecdeck", "lowfly", "incfly"], opt: 1 }, { ids: ["pushdown", "sapush", "ropepush", "mtri"], opt: 1 }, { ids: ["cablecrunch", "hangraise", "mcrunch"], opt: 1 }] },
  pull: { name: "Pull", slots: [{ ids: ["latpd", "wpull", "latpdw", "chinup"] }, { ids: ["mroww", "mrow", "incdbrow", "seatedrow", "dbrow"] }, { ids: ["sacr", "pullover", "salatpd", "dbpullover"] }, { ids: ["bayes", "incurl", "preacher", "ezcurl", "dbcurl", "cablecurl"] }, { ids: ["hammer", "revcurl", "ropehammer", "crosshammer"] }, { ids: ["wrist"], opt: 1 }, { ids: ["dbshrug", "cableshrug", "smithshrug"], opt: 1 }, { ids: ["facepull", "reardelt", "revpec"], opt: 1 }] },
  legs: { name: "Legs", slots: [{ ids: ["hack", "smithsq", "goblet"] }, { ids: ["legcurl", "lylegcurl", "slcurl"] }, { ids: ["legpress", "bulg", "slegpress"] }, { ids: ["hipthrust", "bbthrust", "legpresshi"] }, { ids: ["legext", "slegext"] }, { ids: ["scalf", "seatcalf", "lpcalf", "smithcalf"] }, { ids: ["adductor", "abductor"], opt: 1 }, { ids: ["hangraise", "cablecrunch", "legraise"], opt: 1 }] },
  upper: { name: "Upper", slots: [{ ids: ["mrow", "mroww", "incdbrow", "seatedrow"] }, { ids: ["smithinc", "mpress", "incdb", "dbbench"] }, { ids: ["wpull", "latpd", "chinup"] }, { ids: ["lat", "dblat", "mlat"] }, { ids: ["preacher", "ezcurl", "bayes", "incurl", "mcurl"] }, { ids: ["ohdb", "ohtri", "skull", "ropepush"] }, { ids: ["reardelt", "facepull", "revpec"], opt: 1 }, { ids: ["wext", "bbwrist", "dbwrist"], opt: 1 }, { ids: ["cableshrug", "dbshrug"], opt: 1 }] },
  lower: { name: "Lower", slots: [{ ids: ["smithsq", "hack", "bulg"] }, { ids: ["lylegcurl", "legcurl", "backext"] }, { ids: ["legpress", "slegpress"] }, { ids: ["legext", "slegext"] }, { ids: ["seatcalf", "scalf", "slcalf"] }, { ids: ["hipthrust", "pullthrough", "bbthrust"], opt: 1 }, { ids: ["cablecrunch", "mcrunch", "pallof"], opt: 1 }] },
  full: { name: "Full body", slots: [{ ids: ["hack", "smithsq", "legpress"] }, { ids: ["mpress", "smithinc", "incdb"] }, { ids: ["latpd", "mroww", "wpull", "mrow"] }, { ids: ["legcurl", "lylegcurl"] }, { ids: ["lat", "shpress"] }, { ids: ["bayes", "ezcurl", "incurl"] }, { ids: ["ohtri", "pushdown", "skull"] }, { ids: ["scalf", "seatcalf"], opt: 1 }, { ids: ["cablecrunch", "hangraise", "legraise"], opt: 1 }] }
};

export const SPLITS: [GenAnswers["split"], string][] = [["auto", "Best fit"], ["full", "Full body"], ["ul", "Upper / lower"], ["ppl", "Push / pull / legs"]];
/** Which day types, in order, for a split and a number of lifting days. */
export function sequence(split: GenAnswers["split"], n: number): Kind[] {
  const s = split === "auto" ? (n <= 3 ? "full" : n === 4 ? "ul" : "ppl") : split;
  if (s === "full") return Array(n).fill("full");
  if (s === "ul") return (["upper", "lower", "upper", "lower", "upper", "lower"] as Kind[]).slice(0, n).map((k, i) => (n === 3 && i === 2 ? "full" : k));
  return ([["push"], ["push", "pull"], ["push", "pull", "legs"], ["push", "pull", "legs", "upper"], ["push", "pull", "legs", "upper", "lower"], ["push", "pull", "legs", "push", "pull", "legs"]] as Kind[][])[Math.max(1, Math.min(6, n)) - 1];
}
export const splitName = (split: GenAnswers["split"], n: number) => { const q = [...new Set(sequence(split, n))]; return q.length === 1 && q[0] === "full" ? "Full body" : q.every(k => k === "upper" || k === "lower" || k === "full") ? "Upper / lower" : q.length > 3 ? "Push / pull / legs + upper / lower" : "Push / pull / legs"; };

interface Item { m: string; a?: string; s?: number; opt?: 1; /** added for a focus muscle on a day that isn't about that muscle */ extra?: 1 }
const mins = (items: Item[]) => Math.round(items.reduce((a, it) => a + (it.s ?? EX[it.m].s) * ((EX[it.m].ss ? 0 : EX[it.m].rest) + 45), 0) / 60) + items.length * 2;
/** Estimated minutes of a generated day (same formula as the workout screen). */
export const dayMinutes = (d: ProgramDay) => mins(d.items);
/** Hard sets per muscle per week. */
export function weeklySets(prog: CustomProgram): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const k of prog.schedule) for (const it of prog.days[k]?.items ?? []) out[EX[it.m].m] = (out[EX[it.m].m] ?? 0) + (it.s ?? EX[it.m].s);
  return out;
}

export const DEFAULT_ANSWERS: GenAnswers = { level: "advanced", days: [0, 1, 2, 4, 5], focus: [], split: "auto", minutes: 60 };

export function generate(profile: Profile, a: GenAnswers, start: string, created: string): CustomProgram {
  const out = (id: string) => !EX[id] || !!EX[id].lb || !!profile.unavailable?.[id];
  const days = [...new Set(a.days)].filter(d => d >= 0 && d <= 6).sort((x, y) => x - y).slice(0, 6);
  const seq = sequence(a.split, days.length), focus = a.focus.filter((m): m is Muscle => (MUSCLES as string[]).includes(m)).slice(0, 3);
  const used: Record<string, number> = {};
  const tag = "g" + created.replace(/\D/g, "").slice(2, 12);

  // 1. Fill every day's slots, rotating exercises so the same one isn't repeated all week when there's a good alternative.
  const built = seq.map((kind, i) => {
    const items: Item[] = [], inDay = new Set<string>();
    for (const slot of T[kind].slots) {
      if (slot.opt && a.level === "beginner") continue;
      const c = slot.ids.filter(id => !out(id) && !inDay.has(id));
      if (!c.length) continue;
      const main = [...c].sort((x, y) => (used[x] ?? 0) - (used[y] ?? 0))[0], alt = c.find(id => id !== main);
      used[main] = (used[main] ?? 0) + 1; inDay.add(main);
      items.push({ m: main, ...(alt ? { a: alt } : {}), ...(slot.opt ? { opt: 1 as const } : {}) });
      if (EX[main].ss && !out(EX[main].ss!)) { inDay.add(EX[main].ss!); items.push({ m: EX[main].ss!, ...(slot.opt ? { opt: 1 as const } : {}) }); }
    }
    return { kind, i, items };
  });

  // 2. Focus muscles: two sets on each of their exercises, trained first in the session, plus one extra exercise in the week.
  for (const m of focus) {
    for (const d of built) for (const it of d.items) if (EX[it.m].m === m) { it.s = 2; delete it.opt; }
    const pool = Object.keys(EX).filter(id => EX[id].m === m && !out(id)).sort((x, y) => Number(!!EX[x].c) - Number(!!EX[y].c) || (used[x] ?? 0) - (used[y] ?? 0));
    const target = [...built].sort((x, y) => x.items.filter(it => EX[it.m].m === m).length - y.items.filter(it => EX[it.m].m === m).length || mins(x.items) - mins(y.items))[0];
    const extra = pool.find(id => !target.items.some(it => it.m === id || it.a === id));
    if (target && extra) { target.items.push({ m: extra, s: 2, extra: 1 }); used[extra] = (used[extra] ?? 0) + 1; }
  }
  const isFocus = (it: Item) => focus.includes(EX[it.m].m);
  // Order: the day's own focus exercises first (big lifts before isolation), then the rest, then the extras.
  const rank = (it: Item) => (it.extra ? 3 : isFocus(it) ? (EX[it.m].c ? 0 : 1) : 2);
  for (const d of built) d.items = d.items.map((it, i) => ({ it, i })).sort((x, y) => rank(x.it) - rank(y.it) || x.i - y.i).map(x => x.it);

  // 3. Fit the session length: drop optional extras first, then the least important non-focus exercises from the end.
  // Trimming keeps the week balanced: a muscle's only exercise of the week is protected, well-covered muscles give way first.
  const perWeek = (m: Muscle) => built.reduce((n, d) => n + d.items.filter(it => EX[it.m].m === m).length, 0);
  const weight = (it: Item) => { const n = perWeek(EX[it.m].m); return (isFocus(it) ? 4 : 0) + (EX[it.m].c ? 2 : 0) + (EX[it.m].pri ? 1 : 0) - (it.opt ? 3 : 0) + (n <= 1 ? 3 : -Math.min(3, n - 1)); };
  for (const d of built) {
    const cap = a.level === "beginner" ? 5 : 99;
    while (d.items.length > 3 && (mins(d.items) > a.minutes || d.items.length > cap)) {
      const worst = d.items.map((it, i) => ({ it, i })).sort((x, y) => weight(x.it) - weight(y.it) || y.i - x.i)[0];
      const gone = d.items.splice(worst.i, 1)[0];
      // a superset is dropped as a pair
      const mate = d.items.findIndex(it => EX[gone.m].ss === it.m || EX[it.m].ss === gone.m);
      if (mate >= 0) d.items.splice(mate, 1);
    }
  }

  // 4. Names ("Push A" / "Push B" when a type repeats), keys and the weekly schedule.
  const count: Record<string, number> = {}, seen: Record<string, number> = {};
  for (const d of built) count[d.kind] = (count[d.kind] ?? 0) + 1;
  const dayMap: Record<string, ProgramDay> = {}, schedule = Array<string>(7).fill("rest");
  built.forEach((d, i) => {
    seen[d.kind] = (seen[d.kind] ?? 0) + 1;
    const name = T[d.kind].name + (count[d.kind] > 1 ? " " + "ABCDEF"[seen[d.kind] - 1] : "");
    const muscles = [...new Set(d.items.map(it => EX[it.m].m))].slice(0, 3).map((m, j) => (j ? m.toLowerCase() : m)).join(" · ");
    const key = tag + (i + 1);
    dayMap[key] = { name, focus: muscles, items: d.items.map(it => ({ m: it.m, ...(it.a ? { a: it.a } : {}), ...(it.s ? { s: it.s } : {}) })) };
    schedule[days[i]] = key;
  });
  for (const wd of thaiDays(profile)) if (schedule[wd] === "rest") schedule[wd] = "mt";
  const name = `${splitName(a.split, days.length)} · ${days.length} days${focus.length ? " · " + focus.map(m => m.toLowerCase()).join(" + ") + " focus" : ""}`;
  return { name, created, start, schedule, days: dayMap, answers: { ...a, days, focus } };
}
