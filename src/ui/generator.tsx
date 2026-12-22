import { Fragment, useMemo, useState } from "react";
import { useStore } from "../lib/store.tsx";
import { addDays, fmt, monday, todayIso, WD } from "../lib/dates.ts";
import { EX, MUSCLES, phase, switchProgram, thaiDays, type Muscle } from "../lib/program.ts";
import { dayMinutes, DEFAULT_ANSWERS, generate, sequence, SPLITS, weeklySets } from "../lib/generator.ts";
import type { GenAnswers } from "../lib/types.ts";
import { Modal, Seg } from "./common.tsx";
import { haptic } from "./motion.tsx";

/** "New program": a few questions, a live preview, and a start date. Nothing changes until you tap Start. */
export function ProgramGenerator({ onClose }: { onClose: () => void }) {
  const st = useStore(), { profile, today } = st;
  const [a, setA] = useState<GenAnswers>(() => profile.program?.answers ?? { ...DEFAULT_ANSWERS, focus: ["Back", "Biceps", "Forearms"] });
  const set = <K extends keyof GenAnswers>(k: K, v: GenAnswers[K]) => setA(x => ({ ...x, [k]: v }));
  const nextMon = addDays(monday(today), 7), ph = phase(profile, today);
  // "After this block": the Monday after the current block's deload week.
  const afterBlock = ph.key === "build" ? addDays(monday(today), (7 - ph.wk) * 7) : nextMon;
  const [when, setWhen] = useState<"next" | "block">(afterBlock > nextMon ? "block" : "next");
  const start = when === "block" ? afterBlock : nextMon;
  const n = a.days.length, ok = n >= 2 && n <= 6;
  const prog = useMemo(() => (ok ? generate(profile, a, start, todayIso()) : null), [profile, a, start, ok]);
  const sets = prog ? weeklySets(prog) : {}, maxSets = Math.max(1, ...Object.values(sets).map(Number));
  const toggleDay = (d: number) => { haptic("tick"); set("days", a.days.includes(d) ? a.days.filter(x => x !== d) : [...a.days, d].sort((x, y) => x - y)); };
  const toggleFocus = (m: Muscle) => { haptic("tick"); set("focus", a.focus.includes(m) ? a.focus.filter(x => x !== m) : a.focus.length >= 3 ? a.focus : [...a.focus, m]); };
  const kinds = ok ? [...new Set(sequence(a.split, n))] : [];

  return <Modal label="New program" onClose={onClose}>
    <div className="head"><h2>New program</h2><p className="small muted">Answer five questions; the preview below updates as you go. Your logged workouts stay as they are.</p></div>

    <span className="small"><b>Experience</b></span>
    <Seg value={a.level} onChange={v => set("level", v)} label="Experience" options={[["beginner", "Under 1 year"], ["intermediate", "1–3 years"], ["advanced", "3+ years"]]} />

    <span className="small"><b>Lifting days</b> <span className="muted">{n} a week{thaiDays(profile).length ? " · Muay Thai on " + thaiDays(profile).map(i => WD[i]).join(", ") : ""}</span></span>
    <div className="daypick" role="group" aria-label="Lifting days">{WD.map((w, i) => <button key={w} aria-pressed={a.days.includes(i)} onClick={() => toggleDay(i)}>{w}</button>)}</div>
    {!ok && <p className="small" style={{ color: "var(--warn)" }}>Pick 2 to 6 days.</p>}

    <span className="small"><b>Focus muscles</b> <span className="muted">up to 3 · trained first, with extra sets</span></span>
    <div className="tags" role="group" aria-label="Focus muscles">{MUSCLES.map(m => <button key={m} className="tag pick" aria-pressed={a.focus.includes(m)} disabled={!a.focus.includes(m) && a.focus.length >= 3} onClick={() => toggleFocus(m)}>{m}</button>)}</div>

    <span className="small"><b>Split</b>{kinds.length > 0 && <span className="muted"> · {a.split === "auto" ? "best fit for " + n + " days" : "your choice"}</span>}</span>
    <div className="tags" role="group" aria-label="Split">{SPLITS.map(([k, l]) => <button key={k} className="tag pick" aria-pressed={a.split === k} onClick={() => { haptic("tick"); set("split", k); }}>{l}</button>)}</div>

    <span className="small"><b>Session length</b></span>
    <Seg value={String(a.minutes) as "45" | "60" | "75"} onChange={v => set("minutes", +v as GenAnswers["minutes"])} label="Session length" options={[["45", "45 min"], ["60", "60 min"], ["75", "75 min"]]} />

    {prog && <>
      <div className="genprev">
        <div className="row"><b>{prog.name}</b></div>
        {prog.schedule.map((k, i) => { const d = prog.days[k]; return <div key={i} className="genday">
          <span className="wdl">{WD[i]}</span>
          {d ? <details><summary><b>{d.name}</b> <span className="muted">· {d.items.length} exercises · ~{dayMinutes(d)} min</span></summary>
            <ol>{d.items.map(it => <li key={it.m}>{EX[it.m].n} <span className="muted">{it.s ?? EX[it.m].s} × {EX[it.m].r[0]}–{EX[it.m].r[1]}</span></li>)}</ol></details>
            : <span className="muted">{k === "mt" ? "Muay Thai" : "Rest"}</span>}
        </div>; })}
        <div className="row small" style={{ marginTop: 6 }}><b>Hard sets per week</b></div>
        <div className="vol">{MUSCLES.filter(m => sets[m]).map(m => <Fragment key={m}>
          <span>{m}{a.focus.includes(m) ? " ★" : ""}</span><div className="bar"><i style={{ width: `${(sets[m]! / maxSets) * 100}%` }} /></div><span>{sets[m]}</span></Fragment>)}</div>
        <p className="xs muted">Same rules as now: 1–2 hard sets per exercise, 6-week blocks ending in a deload, exercises alternate each block, and the app sets your weights from your history.</p>
      </div>

      <span className="small"><b>Start</b></span>
      <Seg value={when} onChange={setWhen} label="Start" options={[["next", fmt(nextMon, { weekday: "short", day: "numeric", month: "short" })], ...(afterBlock > nextMon ? [["block", `After this block · ${fmt(afterBlock, { day: "numeric", month: "short" })}`] as ["block", string]] : [])]} />
      <button className="btn block" onClick={() => { haptic("success"); st.updateProfile(switchProgram(profile, prog, today)); onClose(); }}>Start on {fmt(start, { weekday: "long", day: "numeric", month: "long" })}</button>
      <p className="xs muted">Until then you keep training your current program. You can switch back under Program any time.</p>
    </>}
  </Modal>;
}
