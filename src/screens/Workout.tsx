import { useRef, useState } from "react";
import type { Nav } from "../App.tsx";
import { emptySession, sid, useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt, monday, parse, todayIso, WD } from "../lib/dates.ts";
import { coachNotes, coachShort, dayDef, dayKey, doubleDay, estMinutes, EX, isShort, phase, ssOf, thaiSwap, r1, SHORT_MIN, sessionPlan, stepFor, targetRir, techText, thaiDay, warmupText, type Exercise, type PlanItem } from "../lib/program.ts";
import { CUES } from "../lib/cues.ts";
import { ThaiLog } from "../ui/cards.tsx";
import { Alerts } from "../ui/alerts.tsx";
import { ExFigure, WatchHow } from "../ui/figure.tsx";
import { exTags } from "../ui/library.tsx";
import { e1Trend, goodSet, history, plan, sessionPRs, sessionVolume, stalled, type Badge, type Plan } from "../lib/progression.ts";
import type { Session } from "../lib/types.ts";
import { useTimer } from "../ui/timer.tsx";
import { clean, Confetti, Modal, Rate, Rich, Sparkline, Title } from "../ui/common.tsx";
import { RescheduleCard } from "../ui/cards.tsx";
import { Collapse, CountUp, haptic, roll } from "../ui/motion.tsx";
import { motion } from "framer-motion";
import { WeightWheel } from "../ui/wheel.tsx";
import { NumInput, NumPad } from "../ui/numpad.tsx";
import { useHealth } from "../lib/useHealth.ts";
import { fmtSleep, rhrDelta, sleepScore } from "../lib/googleHealth.ts";

const BADGE: Record<Badge, [string, string]> = { up: ["up", "↑ weight up"], down: ["warn", "↓ lighter"], hold: ["", "same weight"], deload: ["", "deload"], cap: ["", "capped"], new: ["", "first time"], flag: ["warn", "easier"], ease: ["", "easing back in"] };
/** The one line that matters per exercise: what to lift today. Details live behind "Why?". */
function headline(pg: Plan, ex: Exercise, n: number): string {
  const [lo, hi] = ex.r, w0 = pg.ws[0], r0 = pg.reps[0];
  if (pg.badge === "new" || w0 === "") return pg.caution ? "Start at about half your pre-surgery weight" : `Find a weight for ${lo}–${hi} reps`;
  const back = ex.bo && n > 1 && pg.ws[1] !== "" ? ` <span class="muted">· then ${pg.ws[1]} × ${pg.reps[1] || lo}</span>` : "";
  return `<b>${w0} kg × ${r0 || lo}</b>${back}`;
}

const doneCount =(s: Session | undefined, id: string) => (s?.sets[id] || []).filter(x => x.done).length;

/** Swipe left or right anywhere on the screen to go to the next or previous day. */
export default function Workout({ nav }: { nav: Nav }) {
  const [dir, setDir] = useState(0);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const go = (d: 1 | -1) => { setDir(d); haptic("tick"); nav.setDate(addDays(nav.date, d)); };
  const ignore = (el: EventTarget | null) => !!(el as HTMLElement | null)?.closest?.("input, textarea, .stepper, .swipewrap, .wheel, .modal, .tags, .chart, .weekstrip");
  return <div className="screen"
    onTouchStart={e => { if (e.touches.length !== 1 || ignore(e.target)) { start.current = null; return; } start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }; }}
    onTouchEnd={e => {
      const s0 = start.current; start.current = null; if (!s0) return;
      const t = e.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && Date.now() - s0.t < 600) go(dx < 0 ? 1 : -1);
    }}>
    <motion.div key={nav.date} className="screen" initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
      <WorkoutDay nav={{ ...nav, setDate: d => { setDir(d > nav.date ? 1 : -1); nav.setDate(d); } }} />
    </motion.div>
  </div>;
}

function WorkoutDay({ nav }: { nav: Nav }) {
  const st = useStore();
  const { profile, sessions, today } = st;
  const date = nav.date, dk = dayKey(profile, date), ph = phase(profile, date), day = dayDef(profile, dk);
  const id = sid(date, dk), s = sessions[id];
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [summary, setSummary] = useState(false), [more, setMore] = useState(false);
  const mut = (fn: (x: Session) => void, delay = 300) => st.updateSession(id, cur => { const x = cur ?? emptySession(date, dk); fn(x); return x; }, delay);

  const strip = <WeekStrip date={date} setDate={d => { nav.setDate(d); setOpen({}); }} />;

  if (ph.key === "recovery") {
    const left = daysBetween(date, profile.clearance);
    const first: [string, string][] = [];
    for (let d = profile.clearance, i = 0; first.length < 3 && i < 10; d = addDays(d, 1), i++) { const k = dayKey(profile, d); if (dayDef(profile, k)) first.push([d, k]); }
    return <>{strip}
      <header className="head"><span className="eyebrow">Recovery · {fmt(date, { weekday: "long", day: "numeric", month: "short" })}</span>
        <Title text={`${left} day${left === 1 ? "" : "s"} to go`} />
        <p className="muted">Cleared to train from {fmt(profile.clearance, { weekday: "long", day: "numeric", month: "long" })}.{profile.surgeryDate ? ` You are ${Math.floor(daysBetween(profile.surgeryDate, date) / 7)} weeks and ${daysBetween(profile.surgeryDate, date) % 7} days post-op.` : ""}</p></header>
      <div className="coach"><div><b>Recovery comes first.</b> No gym work until your surgeon clears you. Hold your weight around {profile.holdKg} kg: you keep muscle without adding fat.</div></div>
      <section className="card"><h2>Your first sessions</h2>
        {first.map(([d, k]) => <div className="row" key={d}><span><b>{dayDef(profile, k).name}</b> <span className="muted small">{dayDef(profile, k).focus}</span></span><button className="btn ghost sm" onClick={() => nav.setDate(d)}>{fmt(d)}</button></div>)}
      </section></>;
  }

  if (!day) {
    const t = dk === "mt" ? ["Muay Thai", "No lifting today. Train hard on the mats; arms get their work on Monday and Friday."]
      : dk === "moved" ? ["Workout moved", "This day's workout was moved to another day this week."]
      : dk === "skipped" ? ["Skipped", "You chose to skip this workout. No problem: the program carries on."]
      : ["Rest day", "Recover: eat your protein, walk, sleep 8 hours."];
    return <>{strip}{date === today && <Alerts only={["missed"]} />}
      <header className="head"><span className="eyebrow">{fmt(date, { weekday: "long", day: "numeric", month: "short" })}</span><Title text={t[0]} /><p className="muted">{t[1]}</p></header>
      {thaiDay(profile, date) && date <= today && <ThaiLog date={date} />}
      {dk === "mt" && date > today && <button className="btn ghost" style={{ alignSelf: "flex-start" }} onClick={() => { haptic("tap"); st.updateProfile({ overrides: { ...profile.overrides, [date]: "arms" } }); st.updateBody(date, x => ({ ...x, thai: "skip" }), 100); }}>Not going? Do Arms that day</button>}</>;
  }

  const pl = sessionPlan(profile, date, dk, s), active = pl.filter(p => !p.skipped);
  const total = active.reduce((a, p) => a + p.sets, 0), done = active.reduce((a, p) => a + Math.min(p.sets, doneCount(s, p.id)), 0);
  const mins = estMinutes(active), fullMins = estMinutes(sessionPlan(profile, date, dk, { ...(s ?? emptySession(date, dk)), short: false }).filter(p => !p.skipped));
  const short = isShort(profile, date, dk, s), double = doubleDay(profile, date, dk);
  const swapped = thaiSwap(profile, date, dk); // Arms on a skipped Muay Thai day
  const rpes = [...new Set(active.map(p => 10 - targetRir(p.ex, ph)))].sort();
  const firstOpen = active.findIndex(p => doneCount(s, p.id) < p.sets);
  // In a superset the second exercise is "now" as soon as it's behind the first one.
  const cur = active[firstOpen], curPartner = cur && ssOf(cur) ? active.find(q => q.id === ssOf(cur)) : undefined;
  const nowBase = curPartner && doneCount(s, curPartner.id) < doneCount(s, cur.id) ? curPartner.base : cur?.base;
  const isOpen = (p: PlanItem) => open[p.base] ?? (!p.skipped && (nowBase === p.base || cur?.base === p.base));
  const showCheckin = date === today && !s?.checkin && done === 0 && !s?.finishedAt;
  const notes = coachNotes(profile, date, dk);

  const move = (p: PlanItem, dir: -1 | 1) => mut(x => {
    const order = pl.map(q => q.base), i = order.indexOf(p.base), j = i + dir;
    if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; x.order = order;
  }, 100);

  return <>
    {strip}
    <header className="head whead">
      <Title text={day.name} extra={day.optional ? <span className="chip">optional</span> : null} />
      <div className="wprog" aria-label={`${done} of ${total} sets done`}><div className="bar"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div><b>{done}/{total}</b></div>
      <p className="small muted wmeta">{[coachShort(profile, date) ?? (rpes.length === 1 && rpes[0] >= 10 ? "To failure" : "RPE " + rpes.join("–")), `about ${mins} min`, s?.light ? "light day" : null, short ? "short session" : null,
        double ? "Muay Thai today" : null].filter(Boolean).join(" · ")}</p>
      <div className="row start" style={{ gap: 14 }}>
        {!s?.finishedAt && (short
          ? <button className="link mut" onClick={() => { haptic("tap"); mut(x => { x.short = false; delete x.shortBy; }, 100); }}>{double && s?.short === undefined ? `Do the full session (about ${fullMins} min)` : "Back to the full session"}</button>
          : fullMins > SHORT_MIN + 5 && <button className="link mut" onClick={() => { haptic("tap"); mut(x => { x.short = true; delete x.shortBy; }, 100); }}>Only {SHORT_MIN} min?</button>)}
        {swapped && !done && <button className="link mut" onClick={() => { haptic("tap"); const o = { ...profile.overrides }; delete o[date]; st.updateProfile({ overrides: o }); st.updateBody(date, x => { const n = { ...x }; if (n.thai === "skip") delete n.thai; return n; }, 100); }}>Muay Thai after all</button>}
        {notes.length > 0 && <button className="link mut" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide plan" : "This week's plan"}</button>}
      </div>
      <Collapse open={more}>{notes.map((n, i) => <Rich key={i} html={n} className="small" />)}</Collapse>
    </header>
    {date === today && <Alerts only={["fatigue", "missed", "deload"]} />}
    {showCheckin && <CheckinPrompt onDone={(c, light) => { haptic("tap"); mut(x => { x.checkin = c; x.light = light; x.startedAt = x.startedAt ?? Date.now(); }, 100); }} />}
    <ol className="ex">
      {pl.map((p, i) => <ExerciseCard key={p.base + ":" + p.id} p={p} i={i} pl={pl} date={date} s={s} mut={mut} now={!s?.finishedAt && nowBase === p.base}
        open={isOpen(p)} setOpen={v => setOpen(o => ({ ...o, [p.base]: v }))} openOther={base => setOpen(o => ({ ...o, [base]: true }))}
        onMove={dir => move(p, dir)}
        onComplete={() => { const nx = pl.slice(i + 1).find(q => !q.skipped && doneCount(s, q.id) < q.sets) ?? pl.find(q => !q.skipped && q.base !== p.base && doneCount(s, q.id) < q.sets); setOpen(o => ({ ...o, [p.base]: false, ...(nx ? { [nx.base]: true } : {}) })); }} />)}
    </ol>
    {s?.finishedAt
      ? <div className="row start"><button className="btn" onClick={() => setSummary(true)}>View summary</button><button className="btn ghost" onClick={() => mut(x => { delete x.finishedAt; }, 100)}>Reopen</button></div>
      : done > 0 && <button className="btn block" onClick={() => { haptic("success"); mut(x => { x.finishedAt = Date.now(); const ts = Object.values(x.sets).flat().map(y => y.t || 0).filter(Boolean); x.startedAt = x.startedAt ?? (ts.length ? Math.min(...ts) : Date.now()); }, 50); setSummary(true); }}>Finish workout</button>}
    {summary && s && <Summary s={s} pl={active} onClose={() => setSummary(false)} />}
  </>;
}

/** The week at the top: tap a day, or swipe the strip left/right to move a week. */
function WeekStrip({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { profile, sessions, today } = useStore();
  const m = monday(date);
  const [dir, setDir] = useState(0);
  const week = (d: 1 | -1) => { setDir(d); haptic("tick"); setDate(addDays(date, 7 * d)); };
  return <nav className="row weekstrip" aria-label="Week" style={{ flexWrap: "nowrap", gap: 4 }}>
    <button className="iconbtn" aria-label="Previous week" onClick={() => week(-1)}>‹</button>
    <div className="weekclip">
    <motion.div key={m} className="weekdays" drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} dragSnapToOrigin
      initial={dir ? { x: dir * 60, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
      onDragEnd={(_, info) => { if (info.offset.x < -50 || info.velocity.x < -400) week(1); else if (info.offset.x > 50 || info.velocity.x > 400) week(-1); }}
      style={{ touchAction: "pan-y" }}>
    {Array.from({ length: 7 }, (_, i) => {
      const d = addDays(m, i), k = dayKey(profile, d), x = sessions[`s-${d}-${k}`];
      const did = x && Object.values(x.sets || {}).some(a => a.some(y => y.done));
      const train = !!dayDef(profile, k) && d >= profile.clearance;
      return <button key={d} onClick={() => { if (d !== date) haptic("tick"); setDate(d); }} aria-current={d === date ? "date" : undefined}
        style={{ flex: 1, border: 0, borderRadius: "var(--r-sm)", padding: "6px 0", background: d === date ? "var(--accent)" : "var(--surface)", color: d === date ? "var(--on-accent)" : "var(--ink)", boxShadow: d === today && d !== date ? "inset 0 0 0 2px var(--accent)" : "none", minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "var(--t-xs)", fontWeight: 700 }}>{WD[i]}</span>
        <span style={{ display: "block", fontWeight: 800 }}>{parse(d).getDate()}</span>
        <span aria-hidden="true" style={{ display: "block", height: 8, fontSize: "var(--t-xs)", lineHeight: "8px" }}>{did ? "●" : train ? "○" : k === "mt" ? "◆" : ""}</span>
      </button>;
    })}
    </motion.div></div>
    <button className="iconbtn" aria-label="Next week" onClick={() => week(1)}>›</button>
  </nav>;
}

function CheckinPrompt({ onDone }: { onDone: (c: { sleep: number; soreness: number; energy: number }, light: boolean) => void }) {
  // Fitbit (via Google Health) fills in last night's sleep and flags a raised resting heart rate.
  const { data: gh } = useHealth(), t = todayIso(), fb = gh?.days[t], dRhr = rhrDelta(gh, t);
  const { body } = useStore(), hardThai = body[addDays(t, -1)]?.thai === "hard";
  const [sleep, setSleep] = useState<number | undefined>(fb?.sleepMin ? sleepScore(fb.sleepMin) : undefined), [sore, setSore] = useState<number>(), [energy, setEnergy] = useState<number>();
  const ready = sleep && sore && energy;
  const low = ready && (sleep! <= 2 || energy! <= 2 || sore! >= 4 || sleep! + energy! - sore! <= 2 || (dRhr != null && dRhr >= 5) || (hardThai && (sleep! <= 3 || energy! <= 3 || sore! >= 3)));
  return <section className="card">
    <div className="row"><h2>How do you feel?</h2><button className="link mut" onClick={() => onDone({ sleep: 0, soreness: 0, energy: 0 }, false)}>Skip</button></div>
    {(fb?.sleepMin || fb?.rhr) && <p className="xs muted">Fitbit: {fb.sleepMin ? `${fmtSleep(fb.sleepMin)} sleep` : ""}{fb.sleepMin && fb.rhr ? " · " : ""}{fb.rhr ? `resting HR ${fb.rhr}${dRhr ? ` (${dRhr > 0 ? "+" : ""}${dRhr})` : ""}` : ""}</p>}
    {hardThai && <p className="xs muted">Hard Muay Thai last night: counts toward a lighter day.</p>}
    <span className="small"><b>Sleep</b></span><Rate value={sleep} onChange={setSleep} label="Sleep, 1 bad to 5 great" />
    <span className="small"><b>Soreness</b></span><Rate value={sore} onChange={setSore} label="Soreness, 1 none to 5 very sore" />
    <span className="small"><b>Energy</b></span><Rate value={energy} onChange={setEnergy} label="Energy, 1 drained to 5 fired up" />
    {ready && (low
      ? <><div className="prog cap">Rough day. Top sets only today, no back-off sets.</div>
        <div className="row start"><button className="btn sm" onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, true)}>Go light</button><button className="btn ghost sm" onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, false)}>Train normally</button></div></>
      : <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, false)}>Good to go</button>)}
  </section>;
}

interface CardProps { p: PlanItem; i: number; pl: PlanItem[]; date: string; s?: Session; mut: (fn: (x: Session) => void, delay?: number) => void; open: boolean; now?: boolean; setOpen: (v: boolean) => void; openOther: (base: string) => void; onMove: (d: -1 | 1) => void; onComplete: () => void }

function ExerciseCard({ p, i, pl, date, s, mut, open, now, setOpen, openOther, onMove, onComplete }: CardProps) {
  const st = useStore(), timer = useTimer();
  const { profile } = st;
  const ex = p.ex, step = stepFor(profile, p.id), pg = plan(st.ctx, p, date, s), ph = phase(profile, date);
  const logged = s?.sets[p.id] || [], n = Math.max(p.sets, logged.length), dn = logged.filter(x => x.done).length, complete = dn >= p.sets;
  const firstForMuscle = pl.findIndex(q => !q.skipped && q.ex.m === ex.m) === i;
  const warm = warmupText(ex, firstForMuscle, +(pg.ws[0] || 0), step), tech = techText(ex, ph);
  const [settings, setSettings] = useState(false), [stepIn, setStepIn] = useState(String(profile.steps[p.id] ?? "")), [machIn, setMachIn] = useState(profile.machine[p.id] ?? "");
  const [notesOpen, setNotesOpen] = useState(!!s?.notes?.[p.id]);
  const b = BADGE[pg.badge];

  const planW = (k: number) => { const w = pg.ws[k] ?? pg.ws[pg.ws.length - 1]; return w === undefined || w === "" ? "" : String(w); };
  const shownW = (k: number) => (logged[k]?.w ?? "") !== "" ? logged[k].w : planW(k);
  const ensure = (x: Session, k: number) => { const a = x.sets[p.id] || (x.sets[p.id] = []); while (a.length <= k) a.push({ w: "", r: "", rpe: "", done: false }); return a; };
  const setField = (k: number, f: "w" | "r" | "rpe", v: string, delay = 700) => mut(x => { ensure(x, k)[k][f] = v; }, delay);
  const bumpW = (k: number, d: 1 | -1) => { const cur = parseFloat(shownW(k)) || 0; setField(k, "w", String(r1(cur + d * step)), 400); roll(`w-${p.base}-${k}`, d); haptic("tick"); };
  const bumpR = (k: number, d: 1 | -1) => { const cur = parseInt(logged[k]?.r || pg.reps[k] || String(ex.r[0]), 10) || 0; setField(k, "r", String(Math.max(0, cur + d)), 400); roll(`r-${p.base}-${k}`, d); haptic("tick"); };
  const [why, setWhy] = useState(false), [how, setHow] = useState(() => pg.badge === "new");
  const cues = CUES[p.id], stuck = ph.key === "build" && !ph.deload && !logged.some(x => x.w !== "") ? stalled(st.ctx, p.id, date) : null;
  const resetLighter = () => { haptic("tap"); mut(x => { for (let k = 0; k < p.sets; k++) { const w = parseFloat(planW(k)); if (w > 0) ensure(x, k)[k].w = String(r1(Math.max(step, Math.round((w * 0.9) / step) * step))); } }, 100); };
  const head = headline(pg, ex, p.sets);
  const [wheelK, setWheelK] = useState<number | null>(null), [typeK, setTypeK] = useState<number | null>(null);
  const setTitle = (k: number) => `${ex.n} · ${ex.bo && n > 1 ? (k === 0 ? "top set" : "back-off") : "set " + (k + 1)}`;
  const [menu, setMenu] = useState(false), [replace, setReplace] = useState<null | "swap" | "gym">(null);
  const undo = (k: number) => { haptic("tap"); mut(x => { ensure(x, k)[k].done = false; }, 200); };
  // long-press on the exercise header opens a quick menu
  const lp = useRef<{ t: ReturnType<typeof setTimeout> | null; fired: boolean; x: number; y: number }>({ t: null, fired: false, x: 0, y: 0 });
  const lpStart = (e: React.PointerEvent) => { lp.current.fired = false; lp.current.x = e.clientX; lp.current.y = e.clientY; lp.current.t = setTimeout(() => { lp.current.fired = true; lp.current.t = null; haptic("tap"); setMenu(true); }, 450); };
  const lpMove = (e: React.PointerEvent) => { if (lp.current.t && (Math.abs(e.clientX - lp.current.x) > 8 || Math.abs(e.clientY - lp.current.y) > 8)) { clearTimeout(lp.current.t); lp.current.t = null; } };
  const lpEnd = () => { if (lp.current.t) clearTimeout(lp.current.t); lp.current.t = null; };
  const chooseReplacement = (id: string) => {
    haptic("success");
    if (replace === "swap") mut(x => { x.swaps = { ...x.swaps, [p.base]: id }; }, 100);
    else { st.updateProfile({ unavailable: { ...profile.unavailable, [p.id]: true }, replacements: { ...profile.replacements, [p.id]: id } }); if (p.swappedFrom) mut(x => { delete x.swaps[p.base]; }, 100); }
    setReplace(null);
  };
  // Superset: "partner" comes right after this exercise without rest; "lead" is the one this exercise follows.
  const partner = ssOf(p) ? pl.find(q => q.id === ssOf(p) && !q.skipped) : undefined, lead = pl.find(q => ssOf(q) === p.id && !q.skipped);
  const tick = (k: number) => {
    const L = logged[k];
    if (L?.done) { undo(k); return; }
    const w = clean(shownW(k)), r = clean(L?.r || pg.reps[k] || String(ex.r[1]));
    if (w === "") { haptic("tick"); setWheelK(k); return; }
    mut(x => { const a = ensure(x, k); a[k] = { ...a[k], w, r, done: true, t: Date.now() }; x.startedAt = x.startedAt ?? Date.now(); }, 200);
    haptic("success");
    // What's next, for the lock-screen timer: the next set of this exercise, or the next exercise.
    const nx = pl.slice(i + 1).find(q => !q.skipped && doneCount(s, q.id) < q.sets);
    const next = dn + 1 < p.sets ? `${ex.bo && p.sets > 1 ? "Back-off set" : `Set ${k + 2}`} · ${shownW(k + 1) ? shownW(k + 1) + " kg × " : ""}${logged[k + 1]?.r || pg.reps[k + 1] || ex.r[0]}`
      : nx ? `Next: ${nx.ex.n}` : "Last exercise done";
    if (partner && doneCount(s, partner.id) <= k) { // first half of a superset: no rest, on to the second half
      if (dn + 1 >= p.sets) onComplete(); else openOther(partner.base);
      return;
    }
    const backToLead = lead && doneCount(s, lead.id) < lead.sets;
    timer.start(ex.rest, lead ? `${lead.ex.n} + ${ex.n}` : ex.n, backToLead ? `Next round: ${lead.ex.n}` : next);
    if (dn + 1 >= p.sets) onComplete(); else if (backToLead) openOther(lead.base);
  };

  if (p.skipped) return <li className="exc skipped"><div className="row"><span><b>{ex.n}</b> <span className="muted small">· {p.dropped ? "dropped for time" : "skipped"}</span></span>
    {!p.dropped && <button className="link" onClick={() => mut(x => { delete x.skipped[p.base]; }, 100)}>Undo</button>}</div></li>;

  const top = logged.find(x => x.done);
  // Your note from last time and the strength trend, shown when the card is open.
  const lastNote = s?.notes?.[p.id] ? undefined : Object.values(st.sessions).filter(h => h.date < date && h.notes?.[p.id]?.trim()).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const trend = open ? e1Trend(st.sessions, p.id, date) : [], gain = trend.length >= 2 ? Math.round(trend[trend.length - 1] - trend[0]) : 0;
  return <li className={"exc" + (complete ? " complete" : "") + (now ? " now" : "") + (open ? " open" : "")}>
    <button className="exh" aria-expanded={open} aria-haspopup="menu" onClick={() => { if (lp.current.fired) { lp.current.fired = false; return; } setOpen(!open); }}
      onPointerDown={lpStart} onPointerMove={lpMove} onPointerUp={lpEnd} onPointerLeave={lpEnd} onPointerCancel={lpEnd} onContextMenu={e => { e.preventDefault(); haptic("tap"); setMenu(true); }}>
      <span className="exname">{complete ? <span className="exstate" aria-label="Done">✓</span> : now ? <span className="nowpill">Now</span> : null}
        <span><b>{ex.n}</b>
        <span className="exmeta">{complete && top ? `${dn}/${p.sets} sets · top ${top.w} kg × ${top.r}` : <>{p.sets} × {ex.r[0]}–{ex.r[1]}{pg.tRpe >= 10 ? "" : ` · RPE ${pg.tRpe}`}{p.cut ? ` · ${p.cut} set${p.cut > 1 ? "s" : ""} less today` : ""}</>}</span></span></span>
      <span className="tr">{!complete && b && <span className={"pill " + b[0]}>{b[1]}</span>}
        <span className="dots" aria-label={`${Math.min(dn, p.sets)} of ${p.sets} sets done`}>{Array.from({ length: p.sets }, (_, k) => <i key={k} className={k < dn ? "on" : ""} />)}</span></span>
    </button>
    <Collapse open={open}>
      {(partner || lead) && <p className="sslink xs"><b>Superset</b> {partner ? `No rest: go straight to ${partner.ex.n} after each set.` : `Second half, right after ${lead!.ex.n}. Rest after this one.`}</p>}
      <div className={"target" + (pg.caution ? " cap" : "")}>
        <Rich html={head} />
        <span className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
          {cues && <button className="link mut" aria-expanded={how} onClick={() => { setHow(!how); if (!how) setWhy(false); }}>{how ? "Hide" : "How?"}</button>}
          <button className="link mut" aria-expanded={why} onClick={() => { setWhy(!why); if (!why) setHow(false); }}>{why ? "Hide" : "Why?"}</button>
        </span>
      </div>
      {cues && <Collapse open={how}><div className="howrow"><ExFigure id={p.id} size={84} />
        <div className="stack" style={{ gap: 6, flex: 1, minWidth: 0 }}><ul className="cues">{cues.map(c => <li key={c}>{c}</li>)}</ul><WatchHow id={p.id} /></div></div></Collapse>}
      {stuck && <div className="stall">
        <span className="small"><b>Stuck for {stuck} sessions.</b> {p.other ? `Switch to ${EX[p.other].n} for a fresh stimulus, or reset 10% lighter and build back up.` : "Reset 10% lighter and build back up; you'll pass this weight within a few weeks."}</span>
        <span className="row start" style={{ gap: 14 }}><button className="link" onClick={resetLighter}>Reset 10% lighter</button>
          <button className="link mut" onClick={() => setReplace("swap")}>{p.other ? "Swap today" : "Try another exercise"}</button></span>
      </div>}
      <Collapse open={why}>
        <Rich className="small muted" html={pg.text} />
        {tech && <p className="small muted"><b>Last set:</b> {tech}</p>}
        {ex.note && <p className="small muted">{ex.note}</p>}
        <p className="xs muted">Rest {Math.round((ex.rest / 60) * 10) / 10} min · warm-ups aren't logged</p>
      </Collapse>
      {(lastNote || trend.length >= 2) && <div className="exinfo">
        {lastNote && <p className="lastnote small"><b>Last note · {fmt(lastNote.date, { day: "numeric", month: "short" })}</b> {lastNote.notes[p.id]}</p>}
        {trend.length >= 2 && <div className="row small" style={{ flexWrap: "nowrap" }}><span className="muted trendlbl">Strength · {trend.length} sessions</span>
          <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Sparkline pts={trend} label={`Estimated 1RM over the last ${trend.length} sessions`} /><b className={gain > 0 ? "upc" : "muted"}>{gain > 0 ? "+" : ""}{gain} kg</b></span></div>}
      </div>}
      {(tech || warm || profile.machine[p.id]) && <div className="tools xs muted">
        {tech && <span className="pill warn">Last set: {ex.tech === "drop" ? "drop set" : "partials"}</span>}
        {warm && <span>Warm-up {warm}</span>}
        {profile.machine[p.id] && <span>· {profile.machine[p.id]}</span>}
      </div>}
      <div>
        <div className="collabel"><span>kg</span><span>reps</span><span>RPE</span><span /></div>
        {Array.from({ length: n }, (_, k) => {
          const L = logged[k], hasW = (L?.w ?? "") !== "", last = pg.last[k];
          const row = <div className={"setrow" + (L?.done ? " done" : "")}>
            <div className="meta"><span>{ex.bo && n > 1 ? (k === 0 ? "Top set" : "Back-off") : `Set ${k + 1}`}</span><span>{last ? `last ${last.w}×${last.r}` : ""}</span></div>
            <div className="ctl">
              <div className="stepper"><button aria-label={`Set ${k + 1} weight down`} onClick={() => bumpW(k, -1)}>−</button>
                <input id={`w-${p.base}-${k}`} className={hasW ? "" : "plan"} inputMode="none" value={shownW(k)} placeholder="kg" aria-label={`Set ${k + 1} weight, kg. Tap for a picker`}
                  readOnly onClick={() => { haptic("tick"); setWheelK(k); }} />
                <button aria-label={`Set ${k + 1} weight up`} onClick={() => bumpW(k, 1)}>+</button></div>
              <div className="stepper"><button aria-label={`Set ${k + 1} reps down`} onClick={() => bumpR(k, -1)}>−</button>
                <NumInput id={`r-${p.base}-${k}`} value={L?.r ?? ""} placeholder={pg.reps[k] || pg.repsPh} title={`${ex.n} · reps`} label={`Set ${k + 1} reps`} onChange={v => setField(k, "r", clean(v), 200)} />
                <button aria-label={`Set ${k + 1} reps up`} onClick={() => bumpR(k, 1)}>+</button></div>
              <NumInput className="rpe" decimal value={L?.rpe ?? ""} placeholder={String(pg.tRpe)} title={`RPE · 10 = failure`} label={`Set ${k + 1} RPE`} onChange={v => setField(k, "rpe", clean(v), 200)} />
              <button className="chk" aria-label={`Log set ${k + 1}`} aria-pressed={!!L?.done} onClick={() => tick(k)}>✓</button>
            </div>
          </div>;
          if (!L?.done) return <div key={k}>{row}</div>;
          return <div key={k} className="swipewrap">
            <div className="swipebg" aria-hidden="true">Undo</div>
            <motion.div className="swipefront" drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.7, right: 0 }}
              onDragEnd={(_, info) => { if (info.offset.x < -70) undo(k); }} style={{ touchAction: "pan-y" }}>{row}</motion.div>
          </div>;
        })}
      </div>
      {notesOpen && <textarea className="txt" rows={2} placeholder="How it felt, grip, seat…" defaultValue={s?.notes?.[p.id] ?? ""} onChange={e => { const v = e.target.value; mut(x => { x.notes = { ...x.notes, [p.id]: v }; }, 900); }} />}
      <div className="tools">
        <button className="link" onClick={() => { haptic("tap"); mut(x => { ensure(x, Math.max(p.sets, logged.length)); }, 100); }}>+ Set</button>
        {!notesOpen && <button className="link mut" onClick={() => setNotesOpen(true)}>Note</button>}
        <button className="link mut flagbtn" aria-pressed={!!s?.flags?.[p.id]} onClick={() => { if (!s?.flags?.[p.id]) haptic("warning"); mut(x => { x.flags = { ...x.flags, [p.id]: !x.flags?.[p.id] }; }, 100); }}>{s?.flags?.[p.id] ? "⚑ Pain flagged" : "Flag pain"}</button>
        <button className="link mut" aria-expanded={settings} onClick={() => setSettings(!settings)}>More</button>
      </div>
      {s?.flags?.[p.id] && <p className="small" style={{ color: "var(--warn)" }}>Next time one step lighter.{ex.chest ? " Pain near the scars? Check with your surgeon." : ""}</p>}
      <Collapse open={settings}><div className="card flat">
        <div className="grid2">
          <label className="field">Weight step, kg<input inputMode="decimal" value={stepIn} placeholder={String(ex.inc)} onChange={e => setStepIn(e.target.value)} /></label>
          <label className="field">Machine settings<input value={machIn} placeholder="Seat 4, pad 2" onChange={e => setMachIn(e.target.value)} /></label>
        </div>
        <div className="row start">
          <button className="btn sm" onClick={() => { haptic("tap"); const v = parseFloat(clean(stepIn)); const steps = { ...profile.steps }; if (v > 0 && v <= 20) steps[p.id] = v; else delete steps[p.id]; const machine = { ...profile.machine }; if (machIn.trim()) machine[p.id] = machIn.trim(); else delete machine[p.id]; st.updateProfile({ steps, machine }); setSettings(false); }}>Save</button>
        </div>
        <div className="tools">
          <button className="link mut" disabled={i === 0} onClick={() => { haptic("tick"); onMove(-1); }}>Move up</button>
          <button className="link mut" disabled={i === pl.length - 1} onClick={() => { haptic("tick"); onMove(1); }}>Move down</button>
          <button className="link mut" onClick={() => { haptic("tap"); mut(x => { x.skipped = { ...x.skipped, [p.base]: true }; }, 100); }}>Skip today</button>
          {p.swappedFrom ? <button className="link mut" onClick={() => mut(x => { delete x.swaps[p.base]; }, 100)}>Back to {EX[p.swappedFrom].n}</button>
            : <button className="link mut" onClick={() => setReplace("swap")}>Swap today</button>}
          <button className="link mut" onClick={() => setReplace("gym")}>Replace for good</button>
        </div>
      </div></Collapse>
    </Collapse>
    {typeK !== null && <NumPad title={setTitle(typeK)} unit="kg" decimal negative={!!ex.bw} value={shownW(typeK)} onDone={v => { setField(typeK, "w", clean(v), 200); setTypeK(null); }} onClose={() => setTypeK(null)} />}
    {wheelK !== null && <WeightWheel title={setTitle(wheelK)}
      value={parseFloat(shownW(wheelK)) || (ex.bw ? 0 : step * 8)} step={step} allowNegative={!!ex.bw}
      onDone={v => { setField(wheelK, "w", String(v), 200); setWheelK(null); }}
      onType={() => { const k = wheelK; setWheelK(null); setTypeK(k); }} onClose={() => setWheelK(null)} />}
    {menu && <Modal label={ex.n} onClose={() => setMenu(false)}>
      <h2>{ex.n}</h2>
      <div className="menu" role="menu">
        {p.swappedFrom ? <button role="menuitem" onClick={() => { setMenu(false); mut(x => { delete x.swaps[p.base]; }, 100); }}>Back to {EX[p.swappedFrom].n}</button>
          : <button role="menuitem" onClick={() => { setMenu(false); setReplace("swap"); }}>Swap for today</button>}
        <button role="menuitem" onClick={() => { setMenu(false); setReplace("gym"); }}>Replace for good</button>
        <button role="menuitem" disabled={i === 0} onClick={() => { setMenu(false); haptic("tick"); onMove(-1); }}>Move up</button>
        <button role="menuitem" disabled={i === pl.length - 1} onClick={() => { setMenu(false); haptic("tick"); onMove(1); }}>Move down</button>
        <button role="menuitem" onClick={() => { setMenu(false); haptic("tap"); mut(x => { x.skipped = { ...x.skipped, [p.base]: true }; }, 100); }}>Skip today</button>
        <button role="menuitem" onClick={() => { setMenu(false); setOpen(true); setSettings(true); }}>Weight step and machine settings</button>
      </div>
    </Modal>}
    {replace && <ReplacementSheet mode={replace} p={p} pl={pl} onPick={chooseReplacement} onClose={() => setReplace(null)} />}
  </li>;
}

/** Pick a replacement yourself: exercises for the same muscle, the app's suggestion on top. */
function ReplacementSheet({ mode, p, pl, onPick, onClose }: { mode: "swap" | "gym"; p: PlanItem; pl: PlanItem[]; onPick: (id: string) => void; onClose: () => void }) {
  const { profile, sessions } = useStore();
  const used = new Set(pl.map(q => q.id));
  const ex = p.ex;
  const cands = Object.keys(EX).filter(id => EX[id].m === ex.m && id !== p.id && !profile.unavailable?.[id] && !used.has(id) && !(EX[id].chest && !ex.chest));
  const suggested = (p.other && cands.includes(p.other)) ? p.other : cands.find(id => !EX[id].lb && !!EX[id].c === !!ex.c) ?? cands.find(id => !EX[id].lb) ?? cands[0];
  const ordered = [...cands].sort((a, b) => (a === suggested ? -1 : b === suggested ? 1 : 0) || (Number(!!EX[a].lb) - Number(!!EX[b].lb)) || (Number(!!EX[b].c === !!ex.c) - Number(!!EX[a].c === !!ex.c)) || EX[a].n.localeCompare(EX[b].n));
  const lastOf = (id: string) => { const h = Object.values(sessions).filter(s => (s.sets?.[id] || []).some(x => x.done)).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; const x = h?.sets[id].find(y => y.done); return x ? `last ${x.w}×${x.r}` : ""; };
  return <Modal label={mode === "swap" ? "Swap for today" : "Replace for good"} onClose={onClose}>
    <div className="head"><h2>{mode === "swap" ? "Swap for today" : "Replace for good"}</h2>
      <p className="small muted">{mode === "swap" ? `Instead of ${ex.n}, just for this workout.` : `Don't like it, or your gym doesn't have it? ${ex.n} is replaced in every workout from now on. Put it back any time under Program → Replaced exercises.`}</p></div>
    {ordered.length ? <div className="menu" role="listbox">
      {ordered.map(id => <button key={id} role="option" aria-selected={false} onClick={() => onPick(id)}>
        <span className="row start" style={{ flexWrap: "nowrap", gap: 12 }}><ExFigure id={id} size={48} />
          <span><b>{EX[id].n}</b><br /><span className="xs muted">{exTags(id)}{lastOf(id) ? " · " + lastOf(id) : ""}</span></span></span>
        {id === suggested && <span className="pill">Suggested</span>}
      </button>)}
    </div> : <p className="small muted">No other {ex.m.toLowerCase()} exercises available. Put one back under Program.</p>}
  </Modal>;
}

function Summary({ s, pl, onClose }: { s: Session; pl: PlanItem[]; onClose: () => void }) {
  const { sessions, profile } = useStore();
  const prs = sessionPRs(sessions, s), vol = sessionVolume(s);
  const prev = Object.values(sessions).filter(x => x.day === s.day && x.date < s.date && Object.values(x.sets || {}).some(a => a.some(y => y.done))).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const pvol = prev ? sessionVolume(prev) : 0;
  const mins = s.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null;
  const setsDone = pl.reduce((a, p) => a + Math.min(p.sets, doneCount(s, p.id)), 0), setsPlan = pl.reduce((a, p) => a + p.sets, 0);
  // Top set per exercise, next to the last time you did it.
  const top = (x: Session, id: string) => (x.sets[id] || []).filter(goodSet)[0];
  const rows = pl.flatMap(p => {
    const a = top(s, p.id); if (!a) return [];
    const h = history(sessions, p.id, s.date)[0], b = h && top(h, p.id);
    const e = (y: { w: string; r: string }) => Math.max(+y.w, 1) * (1 + +y.r / 30);
    return [{ id: p.id, now: `${a.w}×${a.r}`, prev: b ? `${b.w}×${b.r}` : null, up: !!b && e(a) > e(b) + 0.01, down: !!b && e(a) < e(b) - 0.01 }];
  });
  return <Modal label="Workout summary" onClose={onClose}>
    {prs.length > 0 && <Confetti />}
    <div className="head"><span className="eyebrow">{dayDef(profile, s.day)?.name} · {fmt(s.date)}</span><h1>{prs.length ? "New records!" : "Workout done"}</h1></div>
    <div className="stats">
      <div className="stat"><b>{mins != null ? <CountUp value={mins} /> : "–"}</b><span>minutes</span></div>
      <div className="stat"><b><CountUp value={setsDone} duration={500} />/{setsPlan}</b><span>sets</span></div>
      <div className="stat"><b><CountUp value={vol} duration={900} /></b><span>kg volume</span></div>
    </div>
    {prev && <p className="small">Compared with {fmt(prev.date)}: volume <b>{vol >= pvol ? "+" : ""}{pvol ? Math.round(((vol - pvol) / pvol) * 100) : 0}%</b>.</p>}
    {prs.map((r, i) => <motion.div className="pr" key={r.id} initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5 + i * 0.15, duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}><span className="pill ok">PR</span><span><b>{EX[r.id]?.n}</b><br /><span className="small">{r.kind === "weight" ? `Heaviest ever: ${r.value} kg (${r.set})` : `Best estimated 1RM: ${r.value} kg (${r.set})`}</span></span></motion.div>)}
    {rows.length > 0 && <div className="sumlist">{rows.map(r => <div key={r.id} className="row small">
      <span>{EX[r.id]?.n}</span><span className="tr"><b>{r.now}</b>{r.prev && <span className={"muted" + (r.up ? " upc" : "")}> {r.up ? "↑" : r.down ? "↓" : "="} {r.prev}</span>}</span></div>)}</div>}
    {!prs.length && <p className="small muted">No records this time. Consistency is what builds muscle; the records follow.</p>}
    <button className="btn block" onClick={onClose}>Close</button>
  </Modal>;
}
