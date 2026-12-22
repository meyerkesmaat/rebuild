import { useState } from "react";
import { useStore } from "../lib/store.tsx";
import { addDays, fmt, monday, WD } from "../lib/dates.ts";
import { dayDef, dayKey, EX, MUSCLES, sessionPlan, type Muscle } from "../lib/program.ts";
import { e1, goodSet, prBoard } from "../lib/progression.ts";
import type { Session } from "../lib/types.ts";
import { LineChart, Title, useHint } from "../ui/common.tsx";
import { Collapse } from "../ui/motion.tsx";

const anyDone = (s?: Session) => !!s && Object.values(s.sets || {}).some(a => a.some(x => x.done));

export default function Progress() {
  const st = useStore();
  const { sessions, profile, body, today } = st;
  const ids = [...new Set(Object.values(sessions).flatMap(s => Object.keys(s.sets || {}).filter(id => EX[id] && s.sets[id].some(goodSet))))].sort((a, b) => EX[a].n.localeCompare(EX[b].n));
  const [exId, setExId] = useState<string | null>(null);
  const cur = exId && ids.includes(exId) ? exId : ids[0] ?? null;
  const hist = cur ? Object.values(sessions).filter(s => (s.sets?.[cur] || []).some(goodSet)).sort((a, b) => (a.date < b.date ? 1 : -1)) : [];
  const pts = hist.map(s => [s.date, Math.max(...s.sets[cur!].filter(goodSet).map(x => e1(+x.w, +x.r)))] as [string, number]).filter(p => p[1] > 0).reverse();
  let best: { w: number; r: number; e: number } | null = null;
  hist.forEach(s => s.sets[cur!].filter(goodSet).forEach(x => { const e = e1(+x.w, +x.r); if (!best || e > best.e) best = { w: +x.w, r: +x.r, e }; }));
  const b = best as { w: number; r: number; e: number } | null;

  // PR board: newest records first.
  const prs = prBoard(sessions).filter(r => EX[r.id]).sort((a, b) => (a.best.date < b.best.date ? 1 : a.best.date > b.best.date ? -1 : EX[a.id].n.localeCompare(EX[b.id].n)));
  const [allPrs, setAllPrs] = useState(false), [musDetails, setMusDetails] = useState(false);
  const calHint = useHint(Object.values(sessions).filter(anyDone).length >= 3);
  const recent = (d: string) => d >= addDays(today, -14);

  const [wkOff, setWkOff] = useState(0);
  const m = addDays(monday(today), wkOff * 7), vol: Partial<Record<Muscle, [number, number]>> = {};
  for (let i = 0; i < 7; i++) {
    const d = addDays(m, i), dk = dayKey(profile, d);
    if (!dayDef(profile, dk) || d < profile.clearance) continue;
    const s = sessions[`s-${d}-${dk}`];
    sessionPlan(profile, d, dk, s).filter(p => !p.skipped).forEach(p => { const v = vol[p.ex.m] || (vol[p.ex.m] = [0, 0]); v[1] += p.sets; v[0] += (s?.sets[p.id] || []).filter(x => x.done).length; });
  }

  return <>
    <header className="head"><Title text="Progress" /></header>

    <section className="card">
      <div className="row"><h2>Exercise history</h2>{ids.length > 0 && <select value={cur ?? ""} onChange={e => setExId(e.target.value)} aria-label="Exercise">{ids.map(id => <option key={id} value={id}>{EX[id].n}</option>)}</select>}</div>
      {cur && b ? <>
        <div className="stats">
          <div className="stat"><b>{Math.max(...hist.flatMap(s => s.sets[cur].filter(goodSet).map(x => +x.w)))} kg</b><span>top weight</span></div>
          <div className="stat"><b>{b.w}×{b.r}</b><span>best set</span></div>
          <div className="stat"><b>{Math.round(b.e)}</b><span>est. 1RM, kg</span></div>
        </div>
        <LineChart series={[{ pts, line: true }]} label={`Estimated 1RM per session, ${EX[cur].n}`} />
        <div>{hist.slice(0, 12).map(s => <div className="histrow" key={s.id}>
          <span>{fmt(s.date)}{s.flags?.[cur] ? " ⚑" : ""}</span>
          <span className="muted">{s.sets[cur].filter(goodSet).map(x => `${x.w}×${x.r}${x.rpe ? "@" + x.rpe : ""}`).join(", ")}</span>
        </div>)}</div>
        {hist.some(s => s.notes?.[cur]) && <details><summary>Notes</summary>{hist.filter(s => s.notes?.[cur]).slice(0, 8).map(s => <p key={s.id} className="small"><b>{fmt(s.date)}:</b> {s.notes[cur]}</p>)}</details>}
      </> : <p className="muted small">Your lifts appear here once you log sets: every session per exercise, with an estimated one-rep max so you can see strength rise even when reps and weights change.</p>}
    </section>

    {prs.length > 0 && <section className="card">
      <h2>Personal records</h2>
      <div className="prboard">{(allPrs ? prs : prs.slice(0, 5)).map(r => <button key={r.id} onClick={() => { setExId(r.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
        <span className="n"><b>{EX[r.id].n}</b><span className="xs muted">{fmt(r.best.date, { day: "numeric", month: "short" })}{EX[r.id].bw ? "" : ` · about ${Math.round(r.best.e1)} kg 1RM`}</span></span>
        <span className="v">{recent(r.best.date) && <span className="pill up">new</span>}<b>{EX[r.id].bw ? `${r.heaviest.w > 0 ? "+" : ""}${r.heaviest.w} kg × ${r.heaviest.r}` : `${r.best.w} × ${r.best.r}`}</b></span>
      </button>)}</div>
      {prs.length > 5 && <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setAllPrs(!allPrs)}>{allPrs ? "Show less" : `All ${prs.length} exercises`}</button>}
    </section>}

    <section className="card">
      <div className="row"><h2>Muscles trained</h2>
        <div className="daynav"><button className="iconbtn" aria-label="Previous week" onClick={() => setWkOff(w => w - 1)}>‹</button>
          <span className="small muted">{wkOff === 0 ? "This week" : fmt(m, { day: "numeric", month: "short" })}</span>
          <button className="iconbtn" aria-label="Next week" disabled={wkOff >= 0} onClick={() => setWkOff(w => Math.min(0, w + 1))}>›</button></div></div>
      <Heatmap vol={vol} />
      {Object.keys(vol).length ? <button className="link mut" style={{ alignSelf: "flex-start" }} aria-expanded={musDetails} onClick={() => setMusDetails(!musDetails)}>{musDetails ? "Hide details" : "Sets per muscle"}</button>
        : <p className="small muted">No training scheduled this week.</p>}
      <Collapse open={musDetails}>
        <div className="legend"><span><i style={{ background: "var(--heat-0)" }} />0 sets</span><span><i style={{ background: "var(--heat-1)" }} />1–3</span><span><i style={{ background: "var(--heat-2)" }} />4–6</span><span><i style={{ background: "var(--heat-3)" }} />7–9</span><span><i style={{ background: "var(--heat-4)" }} />10+</span></div>
        <div className="vol">{MUSCLES.filter(k => vol[k]).map(k => <FragmentRow key={k} k={k} v={vol[k]!} />)}</div>
      </Collapse>
    </section>

    <section className="card">
      <h2>Consistency {calHint.button}</h2>
      <Calendar />
      {calHint.show && <div className="legend"><span><i style={{ background: "var(--heat-4)" }} />workout</span><span><i style={{ background: "var(--heat-2)" }} />partly done</span><span><i style={{ background: "var(--heat-0)", boxShadow: "inset 0 0 0 4px var(--heat-0), inset 0 0 0 9px var(--muted)" }} />weigh-in</span></div>}
      <p className="small muted">{Object.values(sessions).filter(anyDone).length} workouts · {Object.keys(body).filter(d => body[d].w).length} weigh-ins</p>
    </section>
  </>;
}

const FragmentRow = ({ k, v }: { k: string; v: [number, number] }) => <>
  <span>{k}</span><div className="bar"><i style={{ width: `${Math.min(100, (v[0] / v[1]) * 100)}%` }} /></div><span>{v[0]}/{v[1]}</span>
</>;

function Heatmap({ vol }: { vol: Partial<Record<Muscle, [number, number]>> }) {
  const lvl = (m: Muscle) => { const n = vol[m]?.[0] ?? 0; return n === 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : 4; };
  const f = (m: Muscle) => `var(--heat-${lvl(m)})`, base = "var(--field)";
  let n = 0; const dl = () => ({ animationDelay: `${(n++ % 12) * 0.05}s` });
  const pair = (x: number, y: number, w: number, h: number, fill: string, rx = 4) => { const s = dl(); return <><rect className="mus" style={s} x={x} y={y} width={w} height={h} rx={rx} fill={fill} /><rect className="mus" style={s} x={100 - x - w} y={y} width={w} height={h} rx={rx} fill={fill} /></>; };
  const common = (front: boolean) => <>
    <circle cx={50} cy={14} r={10} fill={base} /><rect x={45} y={23} width={10} height={8} fill={base} />
    <circle className="mus" style={dl()} cx={28} cy={42} r={8} fill={f("Shoulders")} /><circle className="mus" style={dl()} cx={72} cy={42} r={8} fill={f("Shoulders")} />
    {pair(14, 74, 9, 24, f("Forearms"))}
    {front ? <>
      {pair(31, 36, 18, 17, f("Chest"), 6)}
      <rect className="mus" style={dl()} x={38} y={55} width={24} height={30} rx={5} fill={f("Abs")} />
      {pair(17, 50, 9, 22, f("Biceps"))}
      {pair(34, 90, 14, 42, f("Quads"), 6)}
      {pair(36, 136, 10, 36, base, 5)}
    </> : <>
      <rect className="mus" style={dl()} x={36} y={30} width={28} height={9} rx={4} fill={f("Traps")} />
      <rect className="mus" style={dl()} x={31} y={41} width={38} height={31} rx={7} fill={f("Back")} />
      <rect x={38} y={73} width={24} height={13} rx={4} fill={base} />
      {pair(17, 50, 9, 22, f("Triceps"))}
      <rect className="mus" style={dl()} x={34} y={88} width={32} height={16} rx={7} fill={f("Glutes")} />
      {pair(34, 106, 14, 28, f("Hamstrings"), 6)}
      {pair(35, 138, 12, 32, f("Calves"), 6)}
    </>}
  </>;
  return <div className="bodies">
    <figure style={{ margin: 0 }}><svg viewBox="0 0 100 180" role="img" aria-label="Front muscles">{common(true)}</svg><figcaption>Front</figcaption></figure>
    <figure style={{ margin: 0 }}><svg viewBox="0 0 100 180" role="img" aria-label="Back muscles">{common(false)}</svg><figcaption>Back</figcaption></figure>
  </div>;
}

function Calendar() {
  const { sessions, body, profile, today } = useStore();
  const weeks = 16, start = addDays(monday(today), -(weeks - 1) * 7), cells: JSX.Element[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), dk = dayKey(profile, d), s = sessions[`s-${d}-${dk}`];
    let cls = "";
    if (anyDone(s)) {
      const pl = sessionPlan(profile, d, dk, s).filter(p => !p.skipped), tot = pl.reduce((a, p) => a + p.sets, 0);
      const dn = pl.reduce((a, p) => a + Math.min(p.sets, (s!.sets[p.id] || []).filter(x => x.done).length), 0);
      cls = s!.finishedAt || dn >= tot ? "w" : "p";
    }
    if (body[d]?.w) cls += " b";
    if (d > today) cls += " f";
    if (d === today) cls += " t";
    cells.push(<i key={d} className={cls} title={`${fmt(d)}${anyDone(s) ? " · workout" : ""}${body[d]?.w ? " · weigh-in" : ""}`} />);
  }
  return <div className="calwrap"><div className="dl">{WD.map((w, i) => <span key={w}>{i % 2 === 0 ? w : ""}</span>)}</div><div className="cal" role="img" aria-label="Workouts and weigh-ins over the last 16 weeks">{cells}</div></div>;
}
