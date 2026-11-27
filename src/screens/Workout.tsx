import { useState } from "react";
import type { Nav } from "../App.tsx";
import { emptySession, sid, useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt, monday, parse, WD } from "../lib/dates.ts";
import { coachNotes, coachShort, DAYS, dayKey, EX, phase, r1, sessionPlan, stepFor, targetRir, techText, warmupText, type Exercise, type PlanItem } from "../lib/program.ts";
import { plan, sessionPRs, sessionVolume, type Badge, type Plan } from "../lib/progression.ts";
import type { Session } from "../lib/types.ts";
import { useTimer } from "../ui/timer.tsx";
import { clean, Confetti, Modal, Rate, Rich } from "../ui/common.tsx";
import { RescheduleCard } from "../ui/cards.tsx";
import { Collapse, CountUp, haptic, roll } from "../ui/motion.tsx";
import { motion } from "framer-motion";

const BADGE: Record<Badge, [string, string]> = { up: ["up", "↑ weight up"], down: ["warn", "↓ lighter"], hold: ["", "same weight"], deload: ["warn", "deload"], cap: ["warn", "capped"], new: ["", "first time"], flag: ["bad", "easier"] };
/** The one line that matters per exercise: what to lift today. Details live behind "Why?". */
function headline(pg: Plan, ex: Exercise, n: number): string {
  const [lo, hi] = ex.r, w0 = pg.ws[0], r0 = pg.reps[0];
  if (pg.badge === "new" || w0 === "") return pg.caution ? "Start at about half your pre-surgery weight" : `Find a weight for ${lo}–${hi} reps`;
  const back = ex.bo && n > 1 && pg.ws[1] !== "" ? ` <span class="muted">· then ${pg.ws[1]} × ${pg.reps[1] || lo}</span>` : "";
  return `<b>${w0} kg × ${r0 || lo}</b>${back}`;
}

function Coach({ short, notes }: { short: string | null; notes: string[] }) {
  const [more, setMore] = useState(false);
  if (!short && !notes.length) return null;
  return <div className="coach">
    <div className="row" style={{ flexWrap: "nowrap" }}><b>{short ?? "Today"}</b>
      {notes.length > 0 && <button className="link" style={{ color: "inherit", opacity: .8 }} aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</button>}</div>
    <Collapse open={more}>{notes.map((n, i) => <Rich key={i} html={n} className="small" />)}</Collapse>
  </div>;
}

const doneCount =(s: Session | undefined, id: string) => (s?.sets[id] || []).filter(x => x.done).length;

export default function Workout({ nav }: { nav: Nav }) {
  const st = useStore();
  const { profile, sessions, today } = st;
  const date = nav.date, dk = dayKey(profile, date), ph = phase(profile, date), day = DAYS[dk];
  const id = sid(date, dk), s = sessions[id];
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [summary, setSummary] = useState(false);
  const mut = (fn: (x: Session) => void, delay = 300) => st.updateSession(id, cur => { const x = cur ?? emptySession(date, dk); fn(x); return x; }, delay);

  const strip = <WeekStrip date={date} setDate={d => { nav.setDate(d); setOpen({}); }} />;

  if (ph.key === "recovery") {
    const left = daysBetween(date, profile.clearance);
    const first: [string, string][] = [];
    for (let d = profile.clearance, i = 0; first.length < 3 && i < 10; d = addDays(d, 1), i++) { const k = dayKey(profile, d); if (DAYS[k]) first.push([d, k]); }
    return <>{strip}
      <header className="head"><span className="eyebrow">Recovery · {fmt(date, { weekday: "long", day: "numeric", month: "short" })}</span>
        <h1>{left} day{left === 1 ? "" : "s"} to go</h1>
        <p className="muted">Cleared to train from {fmt(profile.clearance, { weekday: "long", day: "numeric", month: "long" })}.{profile.surgeryDate ? ` You are ${Math.floor(daysBetween(profile.surgeryDate, date) / 7)} weeks and ${daysBetween(profile.surgeryDate, date) % 7} days post-op.` : ""}</p></header>
      <div className="coach"><div><b>Recovery comes first.</b> No gym work until your surgeon clears you. Hold your weight around {profile.holdKg} kg: you keep muscle without adding fat.</div></div>
      <section className="card"><h2>Your first sessions</h2>
        {first.map(([d, k]) => <div className="row" key={d}><span><b>{DAYS[k].name}</b> <span className="muted small">{DAYS[k].focus}</span></span><button className="btn ghost sm" onClick={() => nav.setDate(d)}>{fmt(d)}</button></div>)}
      </section></>;
  }

  if (!day) {
    const t = dk === "mt" ? ["Muay Thai", "No lifting today. Train hard on the mats; arms get their work on Monday and Friday."]
      : dk === "moved" ? ["Workout moved", "This day's workout was moved to another day this week."]
      : dk === "skipped" ? ["Skipped", "You chose to skip this workout. No problem: the program carries on."]
      : ["Rest day", "Recover: eat your protein, walk, sleep 8 hours."];
    return <>{strip}{date === today && <RescheduleCard />}
      <header className="head"><span className="eyebrow">{fmt(date, { weekday: "long", day: "numeric", month: "short" })}</span><h1>{t[0]}</h1><p className="muted">{t[1]}</p></header></>;
  }

  const pl = sessionPlan(profile, date, dk, s), active = pl.filter(p => !p.skipped);
  const total = active.reduce((a, p) => a + p.sets, 0), done = active.reduce((a, p) => a + Math.min(p.sets, doneCount(s, p.id)), 0);
  const mins = Math.round(active.reduce((a, p) => a + p.sets * (p.ex.rest + 45), 0) / 60) + active.length * 2;
  const rpes = [...new Set(active.map(p => 10 - targetRir(p.ex, ph)))].sort();
  const firstOpen = active.findIndex(p => doneCount(s, p.id) < p.sets);
  const isOpen = (p: PlanItem) => open[p.base] ?? (!p.skipped && active[firstOpen]?.base === p.base);
  const showCheckin = date === today && !s?.checkin && done === 0 && !s?.finishedAt;
  const ey = ph.key === "re" ? `Re-entry · week ${ph.wk} of 3` : `${ph.name} · week ${ph.wk}${ph.deload ? " · deload" : ""}`;

  const move = (p: PlanItem, dir: -1 | 1) => mut(x => {
    const order = pl.map(q => q.base), i = order.indexOf(p.base), j = i + dir;
    if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; x.order = order;
  }, 100);

  return <>
    {strip}
    {date === today && <RescheduleCard />}
    <header className="head">
      <span className="eyebrow">{ey} · {fmt(date, { weekday: "long", day: "numeric", month: "short" })}</span>
      <h1>{day.name}{day.optional && <> <span className="chip">optional</span></>}</h1>
      <div className="muted">{day.focus}</div>
      <div className="chips">
        <span className="chip">~{mins} min</span>
        <span className="chip">{rpes.length === 1 && rpes[0] >= 10 ? "To failure" : "RPE " + rpes.join("–")}</span>
        {s?.light && <span className="chip warn">Light day</span>}
        {profile.mt && parse(date).getDay() === 2 && <span className="chip warn">Muay Thai tonight</span>}
      </div>
    </header>
    {showCheckin && <CheckinPrompt onDone={(c, light) => { haptic("tap"); mut(x => { x.checkin = c; x.light = light; x.startedAt = x.startedAt ?? Date.now(); }, 100); }} />}
    <Coach short={coachShort(profile, date)} notes={coachNotes(profile, date, dk)} />
    <section className="card" style={{ gap: 6 }}>
      <div className="row small"><b>{done} of {total} sets</b><span className="muted">{total ? Math.round((done / total) * 100) : 0}%</span></div>
      <div className="bar"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
    </section>
    <ol className="ex">
      {pl.map((p, i) => <ExerciseCard key={p.base} p={p} i={i} pl={pl} date={date} s={s} mut={mut}
        open={isOpen(p)} setOpen={v => setOpen(o => ({ ...o, [p.base]: v }))}
        onMove={dir => move(p, dir)}
        onComplete={() => { const nx = pl.slice(i + 1).find(q => !q.skipped && doneCount(s, q.id) < q.sets) ?? pl.find(q => !q.skipped && q.base !== p.base && doneCount(s, q.id) < q.sets); setOpen(o => ({ ...o, [p.base]: false, ...(nx ? { [nx.base]: true } : {}) })); }} />)}
    </ol>
    {s?.finishedAt
      ? <div className="row start"><button className="btn" onClick={() => setSummary(true)}>View summary</button><button className="btn ghost" onClick={() => mut(x => { delete x.finishedAt; }, 100)}>Reopen</button></div>
      : done > 0 && <button className="btn block" onClick={() => { haptic("success"); mut(x => { x.finishedAt = Date.now(); const ts = Object.values(x.sets).flat().map(y => y.t || 0).filter(Boolean); x.startedAt = x.startedAt ?? (ts.length ? Math.min(...ts) : Date.now()); }, 50); setSummary(true); }}>Finish workout</button>}
    {summary && s && <Summary s={s} pl={active} onClose={() => setSummary(false)} />}
  </>;
}

function WeekStrip({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { profile, sessions, today } = useStore();
  const m = monday(date);
  return <nav className="row" aria-label="Week" style={{ flexWrap: "nowrap", gap: 4 }}>
    <button className="iconbtn" aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}>‹</button>
    {Array.from({ length: 7 }, (_, i) => {
      const d = addDays(m, i), k = dayKey(profile, d), x = sessions[`s-${d}-${k}`];
      const did = x && Object.values(x.sets || {}).some(a => a.some(y => y.done));
      const train = !!DAYS[k] && d >= profile.clearance;
      return <button key={d} onClick={() => { if (d !== date) haptic("tick"); setDate(d); }} aria-current={d === date ? "date" : undefined}
        style={{ flex: 1, border: 0, borderRadius: 12, padding: "6px 0", background: d === date ? "var(--accent)" : "var(--surface)", color: d === date ? "var(--on-accent)" : "var(--ink)", outline: d === today && d !== date ? "2px solid var(--accent)" : "none", minWidth: 0 }}>
        <span style={{ display: "block", fontSize: ".68rem", fontWeight: 700, opacity: .8 }}>{WD[i]}</span>
        <span style={{ display: "block", fontWeight: 800 }}>{parse(d).getDate()}</span>
        <span aria-hidden="true" style={{ display: "block", height: 6, fontSize: 9, lineHeight: "6px" }}>{did ? "●" : train ? "○" : k === "mt" ? "◆" : ""}</span>
      </button>;
    })}
    <button className="iconbtn" aria-label="Next week" onClick={() => setDate(addDays(date, 7))}>›</button>
  </nav>;
}

function CheckinPrompt({ onDone }: { onDone: (c: { sleep: number; soreness: number; energy: number }, light: boolean) => void }) {
  const [sleep, setSleep] = useState<number>(), [sore, setSore] = useState<number>(), [energy, setEnergy] = useState<number>();
  const ready = sleep && sore && energy;
  const low = ready && (sleep! <= 2 || energy! <= 2 || sore! >= 4 || sleep! + energy! - sore! <= 2);
  return <section className="card">
    <div className="row"><h2>How do you feel?</h2><button className="link mut" onClick={() => onDone({ sleep: 0, soreness: 0, energy: 0 }, false)}>Skip</button></div>
    <span className="small"><b>Sleep</b></span><Rate value={sleep} onChange={setSleep} label="Sleep, 1 bad to 5 great" />
    <span className="small"><b>Soreness</b></span><Rate value={sore} onChange={setSore} label="Soreness, 1 none to 5 very sore" />
    <span className="small"><b>Energy</b></span><Rate value={energy} onChange={setEnergy} label="Energy, 1 drained to 5 fired up" />
    {ready && (low
      ? <><div className="prog cap">Rough day. Top sets only today, no back-off sets.</div>
        <div className="row start"><button className="btn sm" onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, true)}>Go light</button><button className="btn ghost sm" onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, false)}>Train normally</button></div></>
      : <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => onDone({ sleep: sleep!, soreness: sore!, energy: energy! }, false)}>Good to go</button>)}
  </section>;
}

interface CardProps { p: PlanItem; i: number; pl: PlanItem[]; date: string; s?: Session; mut: (fn: (x: Session) => void, delay?: number) => void; open: boolean; setOpen: (v: boolean) => void; onMove: (d: -1 | 1) => void; onComplete: () => void }

function ExerciseCard({ p, i, pl, date, s, mut, open, setOpen, onMove, onComplete }: CardProps) {
  const st = useStore(), timer = useTimer();
  const { profile } = st;
  const ex = p.ex, step = stepFor(profile, p.id), pg = plan(st.ctx, p, date), ph = phase(profile, date);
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
  const [why, setWhy] = useState(false);
  const head = headline(pg, ex, p.sets);
  const tick = (k: number) => {
    const L = logged[k];
    if (L?.done) { haptic("tap"); mut(x => { ensure(x, k)[k].done = false; }, 200); return; }
    const w = clean(shownW(k)), r = clean(L?.r || pg.reps[k] || String(ex.r[1]));
    if (w === "") { document.getElementById(`w-${p.base}-${k}`)?.focus(); return; }
    mut(x => { const a = ensure(x, k); a[k] = { ...a[k], w, r, done: true, t: Date.now() }; x.startedAt = x.startedAt ?? Date.now(); }, 200);
    haptic("success");
    timer.start(ex.rest, ex.n);
    if (dn + 1 >= p.sets) onComplete();
  };

  if (p.skipped) return <li className="exc skipped"><div className="row"><span><b>{ex.n}</b> <span className="muted small">· skipped</span></span>
    <button className="link" onClick={() => mut(x => { delete x.skipped[p.base]; }, 100)}>Undo</button></div></li>;

  return <li className="exc">
    <button className="exh" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><b>{ex.n}</b>{complete && <span className="donepill">done</span>}
        <span className="exmeta">{p.sets} × {ex.r[0]}–{ex.r[1]}{pg.tRpe >= 10 ? "" : ` · RPE ${pg.tRpe}`}</span></span>
      <span className="tr">{b && <span className={"pill " + b[0]}>{b[1]}</span>}</span>
    </button>
    <Collapse open={open}>
      <div className={"target" + (pg.caution ? " cap" : "")}>
        <Rich html={head} />
        <button className="link mut" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? "Hide" : "Why?"}</button>
      </div>
      <Collapse open={why}>
        <Rich className="small muted" html={pg.text} />
        {tech && <p className="small muted"><b>Last set:</b> {tech}</p>}
        {ex.note && <p className="small muted">{ex.note}</p>}
        <p className="xs muted">Rest {Math.round((ex.rest / 60) * 10) / 10} min · warm-ups aren't logged</p>
      </Collapse>
      {(tech || warm || profile.machine[p.id]) && <div className="tools xs muted">
        {tech && <span className="pill warn">Last set: {ex.tech === "drop" ? "drop set" : "partials"}</span>}
        {warm && <span>Warm-up {warm}</span>}
        {profile.machine[p.id] && <span>· {profile.machine[p.id]}</span>}
      </div>}
      <div>
        <div className="collabel"><span>kg</span><span>reps</span><span>RPE</span><span /></div>
        {Array.from({ length: n }, (_, k) => {
          const L = logged[k], hasW = (L?.w ?? "") !== "", last = pg.last[k];
          return <div key={k} className={"setrow" + (L?.done ? " done" : "")}>
            <div className="meta"><span>{ex.bo && n > 1 ? (k === 0 ? "Top set" : "Back-off") : `Set ${k + 1}`}</span><span>{last ? `last ${last.w}×${last.r}` : ""}</span></div>
            <div className="ctl">
              <div className="stepper"><button aria-label={`Set ${k + 1} weight down`} onClick={() => bumpW(k, -1)}>−</button>
                <input id={`w-${p.base}-${k}`} className={hasW ? "" : "plan"} inputMode="decimal" value={shownW(k)} placeholder="kg" aria-label={`Set ${k + 1} weight, kg`} onChange={e => setField(k, "w", clean(e.target.value))} />
                <button aria-label={`Set ${k + 1} weight up`} onClick={() => bumpW(k, 1)}>+</button></div>
              <div className="stepper"><button aria-label={`Set ${k + 1} reps down`} onClick={() => bumpR(k, -1)}>−</button>
                <input id={`r-${p.base}-${k}`} inputMode="numeric" value={L?.r ?? ""} placeholder={pg.reps[k] || pg.repsPh} aria-label={`Set ${k + 1} reps`} onChange={e => setField(k, "r", clean(e.target.value))} />
                <button aria-label={`Set ${k + 1} reps up`} onClick={() => bumpR(k, 1)}>+</button></div>
              <input className="rpe" inputMode="decimal" value={L?.rpe ?? ""} placeholder={String(pg.tRpe)} aria-label={`Set ${k + 1} RPE`} onChange={e => setField(k, "rpe", clean(e.target.value))} />
              <button className="chk" aria-label={`Log set ${k + 1}`} aria-pressed={!!L?.done} onClick={() => tick(k)}>✓</button>
            </div>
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
            : p.other && <button className="link mut" onClick={() => { haptic("tap"); mut(x => { x.swaps = { ...x.swaps, [p.base]: p.other! }; }, 100); }}>Swap: {EX[p.other].n}</button>}
          <button className="link mut" onClick={() => { st.updateProfile({ unavailable: { ...profile.unavailable, [p.id]: true } }); if (p.swappedFrom) mut(x => { delete x.swaps[p.base]; }, 100); }}>Not in my gym</button>
        </div>
      </div></Collapse>
    </Collapse>
  </li>;
}

function Summary({ s, pl, onClose }: { s: Session; pl: PlanItem[]; onClose: () => void }) {
  const { sessions } = useStore();
  const prs = sessionPRs(sessions, s), vol = sessionVolume(s);
  const prev = Object.values(sessions).filter(x => x.day === s.day && x.date < s.date && Object.values(x.sets || {}).some(a => a.some(y => y.done))).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const pvol = prev ? sessionVolume(prev) : 0;
  const mins = s.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null;
  const setsDone = pl.reduce((a, p) => a + Math.min(p.sets, doneCount(s, p.id)), 0), setsPlan = pl.reduce((a, p) => a + p.sets, 0);
  return <Modal label="Workout summary" onClose={onClose}>
    {prs.length > 0 && <Confetti />}
    <div className="head"><span className="eyebrow">{DAYS[s.day]?.name} · {fmt(s.date)}</span><h1>{prs.length ? "New records!" : "Workout done"}</h1></div>
    <div className="stats">
      <div className="stat"><b>{mins != null ? <CountUp value={mins} /> : "–"}</b><span>minutes</span></div>
      <div className="stat"><b><CountUp value={setsDone} duration={500} />/{setsPlan}</b><span>sets</span></div>
      <div className="stat"><b><CountUp value={vol} duration={900} /></b><span>kg volume</span></div>
    </div>
    {prev && <p className="small">Compared with {fmt(prev.date)}: volume <b>{vol >= pvol ? "+" : ""}{pvol ? Math.round(((vol - pvol) / pvol) * 100) : 0}%</b>.</p>}
    {prs.map((r, i) => <motion.div className="pr" key={r.id} initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5 + i * 0.15, duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}><span className="pill ok">PR</span><span><b>{EX[r.id]?.n}</b><br /><span className="small">{r.kind === "weight" ? `Heaviest ever: ${r.value} kg (${r.set})` : `Best estimated 1RM: ${r.value} kg (${r.set})`}</span></span></motion.div>)}
    {!prs.length && <p className="small muted">No records this time. Consistency is what builds muscle; the records follow.</p>}
    <button className="btn block" onClick={onClose}>Close</button>
  </Modal>;
}
