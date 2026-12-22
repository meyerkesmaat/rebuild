import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt } from "../lib/dates.ts";
import { buildStart } from "../lib/program.ts";
import { lastWaist, PACES, paceOf, protHit, streak, targetBW, targetRate, trendMap, verdictAt, weighCount } from "../lib/body.ts";
import { calorieAdvice, dayTargets, dayType, expenditure } from "../lib/energy.ts";
import { WD } from "../lib/dates.ts";
import { compressImage } from "../lib/image.ts";
import type { Pace, PhotoMeta } from "../lib/types.ts";
import { clean, LineChart, Modal, Seg, Sparkline, Switch, Title, useHint } from "../ui/common.tsx";
import { NumInput } from "../ui/numpad.tsx";
import { haptic } from "../ui/motion.tsx";
import { useHealth } from "../lib/useHealth.ts";
import { fmtSleep, type GhDay } from "../lib/googleHealth.ts";

const VCOPY = {
  hold: { ok: "Holding steady.", fast: "Gaining. Eat ~150 kcal less a day.", slow: "Losing. Eat ~150 kcal more a day." },
  build: { ok: "Lean-gain range.", fast: "Too fast: mostly fat. Eat ~150 kcal less a day.", slow: "Too slow. Eat ~150 kcal more a day." }
};

export default function Body() {
  const st = useStore();
  const { profile, body, today, checkins, sessions } = st;
  const { data: gh } = useHealth();
  const tm = trendMap(body, today), v = verdictAt(profile, body, tm, today), vp = verdictAt(profile, body, tm, addDays(today, -7));
  const build = targetRate(profile, today, tm[today]) > 0, firm = v && vp && v.k === vp.k && v.k !== "ok";
  const ca = calorieAdvice(profile, body, today, sessions), ex = expenditure(body, today, profile.kcalStart);
  const ds = Object.keys(body).filter(d => body[d].w).sort().slice(-120);
  const raw = ds.map(d => [d, +body[d].w!, !!body[d].tags?.length] as [string, number, boolean]);
  const trendPts = ds.length ? Object.keys(tm).filter(d => d >= ds[0]).sort().map(d => [d, tm[d]] as [string, number]) : [];
  const wk = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const protDays = wk.filter(d => protHit(body, d)).length;
  const kc = wk.map(d => body[d]?.kcal).filter((x): x is number => !!x);
  const avgK = kc.length ? Math.round(kc.reduce((a, b) => a + b, 0) / kc.length) : null;
  const [kIn, setKIn] = useState(String(profile.kcalStart ?? "")), [waistIn, setWaistIn] = useState(""), [msg, setMsg] = useState(""), [adjust, setAdjust] = useState(false);
  const pillCls = { ok: "ok", fast: "bad", slow: "warn" }, pillTxt = { ok: "On track", fast: "Too fast", slow: build ? "Too slow" : "Losing" };

  const lw = lastWaist(body, today), lw4 = lw ? lastWaist(body, addDays(lw, -25)) : null;
  let waistTxt = "Once a week, at the navel. Tells muscle from fat.";
  if (lw && lw4 && lw4 !== lw) {
    const dw = body[lw].waist! - body[lw4].waist!, dwt = (tm[lw] ?? 0) - (tm[lw4] ?? 0), wks = Math.max(1, daysBetween(lw4, lw) / 7);
    waistTxt = `Since ${fmt(lw4, { day: "numeric", month: "short" })}: waist ${dw >= 0 ? "+" : ""}${dw.toFixed(1)} cm, weight ${dwt >= 0 ? "+" : ""}${dwt.toFixed(1)} kg. ` +
      ((dw / wks) * 4 > 1 ? "Growing fast: likely fat. Slow down." : dwt > 0.3 && dw <= 0.5 ? "Mostly lean gain." : "Steady.");
  }
  const trendHint = useHint(ds.length >= 14);
  const target = profile.kcalTarget ?? ca.target;
  const week = target ? dayTargets(profile, today, target, gh, body) : {}, todayK = profile.kcalCycle ? week[today] : target;

  return <>
    <header className="head"><Title text="Body" /></header>

    <section className="card">
      <div className="row"><h2>This week's verdict</h2>{v && <span className={"pill " + pillCls[v.k]}>{pillTxt[v.k]}</span>}</div>
      {v ? <>
        <div className="row start" style={{ alignItems: "baseline" }}><span className="big">{v.r >= 0 ? "+" : ""}{v.r.toFixed(2)}</span><span className="muted">kg / week</span></div>
        <p>{(build ? VCOPY.build : VCOPY.hold)[v.k]}{v.k !== "ok" && (firm ? <b> 2 weeks in a row: change it now.</b> : " Change it if next week agrees.")}</p>
      </> : <p className="muted small">Verdict after 7 weigh-ins in 2 weeks ({weighCount(body, today, 14)}/7).</p>}
      <div className="stats">
        <div className="stat"><b>{tm[today] != null ? tm[today].toFixed(1) : "–"}</b><span>trend, kg</span></div>
        <div className="stat"><b>{targetBW(profile, today).toFixed(1)}</b><span>target, kg</span></div>
        <div className="stat"><b>{streak(body, today)}</b><span>day streak</span></div>
      </div>
    </section>

    <section className="card"><h2>Weight trend {trendHint.button}</h2>
      {raw.length ? <>
        <LineChart series={[{ pts: raw, dots: true }, { pts: trendPts, line: true }]} label="Bodyweight and trend" band={d => targetBW(profile, d)} />
        {trendHint.show && <div className="legend"><span><i style={{ background: "var(--muted)" }} />daily weigh-in</span><span><i style={{ background: "var(--warn)" }} />tagged day</span><span><i style={{ background: "var(--accent)" }} />trend</span><span><i style={{ background: "var(--soft)" }} />target</span></div>}
      </> : <p className="muted small">Daily weigh-ins appear here with a smoothed trend line.</p>}
    </section>

    <section className="card">
      <div className="row"><h2>Calories</h2><button className="btn ghost sm" onClick={() => { haptic("tap"); setAdjust(true); }}>Adjust</button></div>
      {target ? <div className="row start" style={{ alignItems: "baseline" }}><span className="big">{(todayK ?? target).toLocaleString("en-GB")}</span><span className="muted">kcal {profile.kcalCycle ? "today" : "a day"}</span></div>
        : <p className="small muted">Tap Adjust and enter your usual calories to get a target.</p>}
      {profile.kcalCycle && target && <div className="kweek">{Object.entries(week).map(([d, k], i) => <div key={d} className={d === today ? "on" : ""}><span className="xs muted">{WD[i][0]}</span><b>{k}</b></div>)}</div>}
      {ca.src === "tdee" && <p className="small muted">Maintenance {ca.tdee!.toLocaleString("en-GB")}{build ? ` · ${ca.surplus + ca.adj >= 0 ? "+" : "−"}${Math.abs(ca.surplus + ca.adj)} for ${PACES[paceOf(profile)].label.toLowerCase()} pace` : ""}</p>}
      {ca.src === "start" && <p className="small muted">From your own estimate, until two weeks of food logs are in ({ca.n}/10 days).</p>}
      {ca.paused && <p className="small" style={{ color: "var(--warn)" }}>On hold: fewer than 4 of the last 7 days have a food log.</p>}
      {ca.note && target && <p className="small">{ca.note}{profile.kcalTarget && ca.target && ca.target !== profile.kcalTarget ? <> Next check-in: <b>{ca.target.toLocaleString("en-GB")}</b>.</> : null}</p>}
    </section>
    {adjust && <Modal label="Calorie settings" onClose={() => setAdjust(false)}>
      <h2>Calorie settings</h2>
      {build && <>
        <div className="toggle"><b>Pace</b>
          <Seg<Pace> value={paceOf(profile)} onChange={v2 => st.updateProfile({ pace: v2 })} label="Pace" options={[["lean", "Lean"], ["steady", "Steady"], ["fast", "Fast"]]} /></div>
        <p className="xs muted">About {(targetRate(profile, today, tm[today]) * 4.345).toFixed(2)} kg a month. {PACES[paceOf(profile)].hint}{paceOf(profile) === "fast" && daysBetween(buildStart(profile), today) >= 84 ? " You've been building for 12+ weeks: Steady adds less fat from here." : ""}</p>
      </>}
      <div className="toggle"><span><b>More on training days</b><br /><span className="xs muted">Same weekly total</span></span>
        <Switch on={!!profile.kcalCycle} onChange={v2 => st.updateProfile({ kcalCycle: v2 })} label="Day-specific calories" /></div>
      {ca.src !== "tdee" && <div className="row start"><span className="small"><b>Usual calories</b></span>
        <NumInput className="num" unit="kcal" value={kIn} placeholder="kcal" title="Usual daily calories" onChange={setKIn} />
        <button className="btn ghost sm" onClick={() => { const k = parseInt(clean(kIn), 10); if (kIn.trim() && !(k >= 1000 && k <= 6000)) { setMsg("Enter daily calories between 1000 and 6000."); return; } st.updateProfile({ kcalStart: kIn.trim() ? k : null }); setMsg("Saved."); }}>Save</button></div>}
      {ca.src === "tdee" && <div className="row small" style={{ flexWrap: "nowrap" }}><span>Maintenance, last 4 weeks{ca.conf ? <span className="muted"> · {ca.conf} confidence</span> : null}</span>
        <Sparkline pts={ex.series.slice(-28).map(x => x[1])} label="Your maintenance calories over the last 4 weeks" /></div>}
      <div className="stats">
        <div className="stat"><b>{avgK ? avgK.toLocaleString("en-GB") : "–"}</b><span>avg kcal, 7 days</span></div>
        <div className="stat"><b>{protDays}/7</b><span>protein days</span></div>
        <div className="stat"><b>{ca.n}/21</b><span>days logged</span></div>
      </div>
      <details className="small"><summary>How this number is made</summary>
        <p className="muted">Your maintenance is worked out from what you ate and what your weight trend did over the last three weeks, updated daily and smoothed so one odd week can't swing it. It doesn't matter whether you hit your target, only what happened. Unlogged days are filled in from your other days; with more than 3 missing in a week it pauses. On top comes a small surplus for your pace. Each weekly check-in moves the target by at most 150 kcal, and also looks at whether your lifts are going up.</p></details>
      {msg && <p className="small" role="status">{msg}</p>}
      <button className="btn block" onClick={() => setAdjust(false)}>Done</button>
    </Modal>}

    {profile.waistOn && <section className="card">
      <div className="row"><h2>Waist</h2>{lw && <span className="muted small">{body[lw].waist} cm · {fmt(lw, { day: "numeric", month: "short" })}</span>}</div>
      <p className="small">{waistTxt}</p>
      <div className="row start"><NumInput className="num" decimal unit="cm" placeholder="cm" value={waistIn} title="Waist today" label="Waist today in cm" onChange={setWaistIn} />
        <button className="btn ghost sm" onClick={() => { const w = parseFloat(clean(waistIn)); if (!(w >= 40 && w <= 200)) { setMsg("Enter your waist in cm, for example 78.5."); return; } st.updateBody(today, x => ({ ...x, waist: Math.round(w * 10) / 10 }), 100); setWaistIn(""); setMsg("Waist saved."); }}>Save today</button></div>
    </section>}
    {msg && <p className="status" role="status">{msg}</p>}

    <Activity />

    <Photos />

    {Object.keys(checkins).length > 0 && <section className="card"><h2>Check-in history</h2>
      {Object.values(checkins).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 8).map(c => <div className="histrow" key={c.id}>
        <span>Week of {fmt(addDays(c.id, -7), { day: "numeric", month: "short" })}</span>
        <span className="muted">{c.rate != null ? `${c.rate >= 0 ? "+" : ""}${c.rate.toFixed(2)} kg/wk · ` : ""}{c.workouts}/{c.workoutsPlanned} workouts{c.applied && c.kcalNew ? ` · ${c.kcalNew} kcal` : ""}</span>
      </div>)}
    </section>}
  </>;
}

function Thumb({ meta, selected, onClick }: { meta: PhotoMeta; selected: boolean; onClick: () => void }) {
  const { getPhoto } = useStore(); const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; getPhoto(meta.id).then(d => { if (on) setSrc(d); }); return () => { on = false; }; }, [meta.id, getPhoto]);
  return <button aria-pressed={selected} onClick={onClick} aria-label={`${meta.pose} photo, ${fmt(meta.date)}`}>
    {src && <img src={src} alt="" loading="lazy" />}<span>{fmt(meta.date, { day: "numeric", month: "short" })} · {meta.pose}</span>
  </button>;
}
function Full({ id, label }: { id: string; label: string }) {
  const { getPhoto } = useStore(); const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let on = true; getPhoto(id).then(d => { if (on) setSrc(d); }); return () => { on = false; }; }, [id, getPhoto]);
  return <figure>{src ? <img src={src} alt={label} /> : <div style={{ aspectRatio: "3/4", background: "var(--field)", borderRadius: "var(--r-sm)" }} />}<figcaption>{label}</figcaption></figure>;
}

/** Before/after: the older photo on top, cut off at the handle; drag anywhere on the picture to move it. */
function CompareSlider({ before, after }: { before: PhotoMeta; after: PhotoMeta }) {
  const { getPhoto } = useStore();
  const [a, setA] = useState<string | null>(null), [b, setB] = useState<string | null>(null), [x, setX] = useState(50);
  const box = useRef<HTMLDivElement>(null), dragging = useRef(false), lastTick = useRef(50);
  useEffect(() => { let on = true; getPhoto(before.id).then(d => { if (on) setA(d); }); getPhoto(after.id).then(d => { if (on) setB(d); }); return () => { on = false; }; }, [before.id, after.id, getPhoto]);
  const move = (clientX: number) => {
    const r = box.current?.getBoundingClientRect(); if (!r) return;
    const v = Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)); setX(v);
    if (Math.abs(v - lastTick.current) >= 10) { lastTick.current = v; haptic("tick"); }
  };
  return <div className="slider" ref={box} role="slider" aria-label="Before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x)} tabIndex={0}
    onKeyDown={e => { if (e.key === "ArrowLeft") setX(v => Math.max(0, v - 5)); if (e.key === "ArrowRight") setX(v => Math.min(100, v + 5)); }}
    onPointerDown={e => { dragging.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); move(e.clientX); }}
    onPointerMove={e => { if (dragging.current) move(e.clientX); }} onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
    {b ? <img src={b} alt={`After, ${fmt(after.date)}`} draggable={false} /> : <div className="ph" />}
    {a && <img className="top" src={a} alt={`Before, ${fmt(before.date)}`} draggable={false} style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />}
    <div className="handle" style={{ left: `${x}%` }} aria-hidden="true"><span>‹ ›</span></div>
    <span className="tag l">{fmt(before.date, { day: "numeric", month: "short" })}</span><span className="tag r">{fmt(after.date, { day: "numeric", month: "short" })}</span>
  </div>;
}

function Photos() {
  const st = useStore();
  const [view, setView] = useState<"slider" | "side">("slider");
  const [pose, setPose] = useState<PhotoMeta["pose"]>("front"), [sel, setSel] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [confirm, setConfirm] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null), photoHint = useHint(st.photos.length > 0);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id]));
  async function add(f: File | undefined) {
    if (!f) return; setBusy(true); setErr("");
    try { const data = await compressImage(f); const id = `${st.today}-${Date.now()}`; await st.addPhoto({ id, date: st.today, pose, created: Date.now() }, data); }
    catch { setErr("That photo couldn't be saved. Try another one or check your connection."); }
    finally { setBusy(false); if (file.current) file.current.value = ""; }
  }
  const metas = st.photos, pair = sel.map(id => metas.find(m => m.id === id)).filter((m): m is PhotoMeta => !!m).sort((a, b) => (a.date < b.date ? -1 : 1));
  return <section className="card">
    <div className="row"><h2>Progress photos {photoHint.button}</h2><Seg value={pose} onChange={setPose} label="Pose" options={[["front", "Front"], ["side", "Side"], ["back", "Back"]]} /></div>
    {photoHint.show && <p className="xs muted">Same spot and light, every 2–4 weeks. Private to you.</p>}
    <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => add(e.target.files?.[0])} />
    <button className="btn sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => file.current?.click()}>{busy ? "Saving…" : `Add ${pose} photo`}</button>
    {err && <p className="error">{err}</p>}
    {metas.length > 0 ? <>
      <p className="xs muted">Tap two to compare.</p>
      <div className="photos">{metas.map(m => <Thumb key={m.id} meta={m} selected={sel.includes(m.id)} onClick={() => toggle(m.id)} />)}</div>
    </> : <p className="small muted">Your first photo becomes the baseline.</p>}
    {pair.length === 2 && <Modal label="Compare photos" onClose={() => setSel([])}>
      <div className="row"><h2>{daysBetween(pair[0].date, pair[1].date)} days apart</h2><Seg value={view} onChange={setView} label="Compare view" options={[["slider", "Slider"], ["side", "Side by side"]]} /></div>
      {view === "slider" ? <CompareSlider before={pair[0]} after={pair[1]} />
        : <div className="compare">{pair.map(m => <Full key={m.id} id={m.id} label={`${fmt(m.date)} · ${m.pose}`} />)}</div>}
      <div className="row"><button className="btn" onClick={() => setSel([])}>Close</button>
        <span className="row start">{pair.map(m => <button key={m.id} className="link mut" onClick={() => setConfirm(m.id)}>Delete {fmt(m.date, { day: "numeric", month: "short" })}</button>)}</span></div>
      {confirm && <div className="card flat"><p className="small">Delete this photo for good? It can't be undone.</p>
        <div className="row start"><button className="btn danger sm" onClick={async () => { await st.deletePhoto(confirm); setConfirm(null); setSel([]); }}>Delete</button><button className="btn ghost sm" onClick={() => setConfirm(null)}>Keep it</button></div></div>}
    </Modal>}
    {pair.length === 1 && <div className="row"><span className="small muted">1 selected. Pick one more, or</span><button className="link mut" onClick={() => setConfirm(pair[0].id)}>delete it</button></div>}
    {confirm && pair.length === 1 && <div className="card flat"><p className="small">Delete this photo for good? It can't be undone.</p>
      <div className="row start"><button className="btn danger sm" onClick={async () => { await st.deletePhoto(confirm); setConfirm(null); setSel([]); }}>Delete</button><button className="btn ghost sm" onClick={() => setConfirm(null)}>Keep it</button></div></div>}
  </section>;
}

/** Fitbit data via Google Health: today against your 7-day average. Only shown in the iPhone app once connected. */
function Activity() {
  const { data } = useHealth();
  const { today } = useStore();
  if (!data || !Object.keys(data.days).length) return null;
  const last7 = Array.from({ length: 7 }, (_, i) => data.days[addDays(today, -i)] ?? {});
  const avg = (f: (d: GhDay) => number | undefined) => { const v = last7.map(f).filter((x): x is number => x != null && x > 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const t = data.days[today] ?? {}, y = data.days[addDays(today, -1)] ?? {};
  const steps14 = Array.from({ length: 14 }, (_, i) => data.days[addDays(today, i - 13)]?.steps ?? 0);
  const cell = (label: string, now: string, a: string | null) => <div className="stat"><b>{now}</b><span>{label}{a ? ` · avg ${a}` : ""}</span></div>;
  return <section className="card">
    <div className="row"><h2>Activity</h2><span className="xs muted">Fitbit</span></div>
    <div className="grid2">
      {cell("steps today", t.steps != null ? t.steps.toLocaleString("en-GB") : "–", avg(d => d.steps)?.toLocaleString("en-GB") ?? null)}
      {cell("active kcal", t.kcal != null ? String(t.kcal) : "–", avg(d => d.kcal)?.toString() ?? null)}
      {cell("sleep last night", (t.sleepMin ?? y.sleepMin) ? fmtSleep((t.sleepMin ?? y.sleepMin)!) : "–", avg(d => d.sleepMin) ? fmtSleep(avg(d => d.sleepMin)!) : null)}
      {cell("resting HR", t.rhr ? `${t.rhr} bpm` : "–", avg(d => d.rhr)?.toString() ?? null)}
    </div>
    <div className="row"><span className="xs muted">Steps, 14 days</span><Sparkline pts={steps14} label="Steps over the last 14 days" /></div>
  </section>;
}
