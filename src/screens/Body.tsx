import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt } from "../lib/dates.ts";
import { buildStart } from "../lib/program.ts";
import { calorieAdvice, lastWaist, protHit, streak, targetBW, targetRate, trendMap, verdictAt, weighCount } from "../lib/body.ts";
import { compressImage } from "../lib/image.ts";
import type { PhotoMeta } from "../lib/types.ts";
import { clean, LineChart, Modal, Seg } from "../ui/common.tsx";

const VCOPY = {
  hold: { ok: "Holding steady. Exactly right before the build starts.", fast: "Gaining while you should be holding. Trim about 150 kcal a day.", slow: "Losing weight. Add about 150 kcal a day so you keep your muscle." },
  build: { ok: "Right in the lean-gain range (target about +0.12 kg a week).", fast: "Faster than muscle can grow; the extra is mostly fat. Eat about 150 kcal less a day.", slow: "Barely gaining. Add about 150 kcal a day." }
};

export default function Body() {
  const st = useStore();
  const { profile, body, today, checkins } = st;
  const tm = trendMap(body, today), v = verdictAt(profile, body, tm, today), vp = verdictAt(profile, body, tm, addDays(today, -7));
  const build = targetRate(profile, today) > 0, firm = v && vp && v.k === vp.k && v.k !== "ok";
  const ca = calorieAdvice(profile, body, today);
  const ds = Object.keys(body).filter(d => body[d].w).sort().slice(-120);
  const raw = ds.map(d => [d, +body[d].w!, !!body[d].tags?.length] as [string, number, boolean]);
  const trendPts = ds.length ? Object.keys(tm).filter(d => d >= ds[0]).sort().map(d => [d, tm[d]] as [string, number]) : [];
  const wk = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const protDays = wk.filter(d => protHit(body, d)).length;
  const kc = wk.map(d => body[d]?.kcal).filter((x): x is number => !!x);
  const avgK = kc.length ? Math.round(kc.reduce((a, b) => a + b, 0) / kc.length) : null;
  const [kIn, setKIn] = useState(String(profile.kcalStart ?? "")), [waistIn, setWaistIn] = useState(""), [msg, setMsg] = useState("");
  const pillCls = { ok: "ok", fast: "bad", slow: "warn" }, pillTxt = { ok: "On track", fast: "Too fast", slow: build ? "Too slow" : "Losing" };

  const lw = lastWaist(body, today), lw4 = lw ? lastWaist(body, addDays(lw, -25)) : null;
  let waistTxt = "Measure your waist once a week at the navel, relaxed, in the morning. It tells muscle from fat.";
  if (lw && lw4 && lw4 !== lw) {
    const dw = body[lw].waist! - body[lw4].waist!, dwt = (tm[lw] ?? 0) - (tm[lw4] ?? 0), wks = Math.max(1, daysBetween(lw4, lw) / 7);
    waistTxt = `Since ${fmt(lw4, { day: "numeric", month: "short" })}: waist ${dw >= 0 ? "+" : ""}${dw.toFixed(1)} cm, weight ${dwt >= 0 ? "+" : ""}${dwt.toFixed(1)} kg. ` +
      ((dw / wks) * 4 > 1 ? "Your waist is growing fast: a sign of fat gain. Slow the bulk down." : dwt > 0.3 && dw <= 0.5 ? "Weight up, waist steady: mostly lean gain." : "Steady. Keep measuring weekly.");
  }
  const target = profile.kcalTarget ?? ca.target;

  return <>
    <header className="head"><span className="eyebrow">Body</span><h1>Weight, food and trend</h1></header>

    <section className="card">
      <div className="row"><h2>This week's verdict</h2>{v && <span className={"pill " + pillCls[v.k]}>{pillTxt[v.k]}</span>}</div>
      {v ? <>
        <div className="row start" style={{ alignItems: "baseline" }}><span className="big">{v.r >= 0 ? "+" : ""}{v.r.toFixed(2)}</span><span className="muted">kg per week (trend, last 2 weeks)</span></div>
        <p>{(build ? VCOPY.build : VCOPY.hold)[v.k]}{v.k !== "ok" && (firm ? <b> Two weeks in a row, so make the change now.</b> : " If next week shows the same, make the change.")}</p>
      </> : <p className="muted">Weigh in daily. After 7 weigh-ins over 2 weeks you get a verdict: on track, too fast or too slow. You have {weighCount(body, today, 14)}.</p>}
      <div className="stats">
        <div className="stat"><b>{tm[today] != null ? tm[today].toFixed(1) : "–"}</b><span>trend, kg</span></div>
        <div className="stat"><b>{targetBW(profile, today).toFixed(1)}</b><span>target, kg</span></div>
        <div className="stat"><b>{streak(body, today)}</b><span>day streak</span></div>
      </div>
    </section>

    <section className="card"><h2>Weight trend</h2>
      {raw.length ? <>
        <LineChart series={[{ pts: raw, dots: true }, { pts: trendPts, line: true }]} label="Bodyweight and trend" band={d => targetBW(profile, d)} />
        <div className="legend"><span><i style={{ background: "var(--muted)" }} />daily weigh-in</span><span><i style={{ background: "var(--warn)" }} />tagged day</span><span><i style={{ background: "var(--accent)" }} />trend</span><span><i style={{ background: "var(--soft)" }} />target</span></div>
      </> : <p className="muted small">Your daily weights appear here as dots, with a smoothed trend line through them. Single days jump around by up to 1 kg from water and food; the trend shows what's really happening.</p>}
      <p className="small muted">Target: hold about {profile.holdKg} kg until {fmt(buildStart(profile), { day: "numeric", month: "short" })}, then gain about 0.5 kg a month.</p>
    </section>

    <section className="card"><h2>Calories</h2>
      {target && <div className="row start" style={{ alignItems: "baseline" }}><span className="big">{target.toLocaleString("en-GB")}</span><span className="muted">kcal a day{profile.kcalTarget ? " · from your check-in" : ""}</span></div>}
      <p className="small">{ca.src === "tdee" ? <>Your real maintenance is about <b>{ca.tdee!.toLocaleString("en-GB")} kcal</b>, worked out from {ca.n} days of food logs and your weight trend. {build ? "The suggestion includes a 150 kcal surplus for lean gain." : "Eat at maintenance until the build starts."}</>
        : ca.src === "start" ? <>Based on your estimate{ca.adj ? `, ${ca.adj > 0 ? "plus" : "minus"} 150 because of your 2-week trend` : ""}. Log calories on 10 of the next 14 days and the app works out your real maintenance ({ca.n}/10 so far).</>
        : <>Enter what you eat on a normal day. Not sure? People your size who lift 5 days and do Muay Thai usually land around 2,400–2,700 kcal.</>}</p>
      {ca.target && profile.kcalTarget && ca.target !== profile.kcalTarget && <p className="small muted">The latest suggestion is {ca.target.toLocaleString("en-GB")} kcal. Your next weekly check-in will offer it.</p>}
      <div className="row start"><span className="small"><b>Your usual daily calories</b></span>
        <input className="num" inputMode="numeric" value={kIn} placeholder="kcal" onChange={e => setKIn(e.target.value)} aria-label="Usual daily calories" />
        <button className="btn ghost sm" onClick={() => { const k = parseInt(clean(kIn), 10); if (kIn.trim() && !(k >= 1000 && k <= 6000)) { setMsg("Enter daily calories between 1000 and 6000."); return; } st.updateProfile({ kcalStart: kIn.trim() ? k : null }); setMsg("Saved."); }}>Save</button></div>
      <div className="stats">
        <div className="stat"><b>{avgK ? avgK.toLocaleString("en-GB") : "–"}</b><span>avg kcal, 7 days</span></div>
        <div className="stat"><b>{protDays}/7</b><span>protein days</span></div>
        <div className="stat"><b>{ca.n}/14</b><span>days logged</span></div>
      </div>
    </section>

    <section className="card">
      <div className="row"><h2>Waist</h2>{lw && <span className="muted small">{body[lw].waist} cm · {fmt(lw, { day: "numeric", month: "short" })}</span>}</div>
      <p className="small">{waistTxt}</p>
      <div className="row start"><input className="num" inputMode="decimal" placeholder="cm" value={waistIn} onChange={e => setWaistIn(e.target.value)} aria-label="Waist today in cm" />
        <button className="btn ghost sm" onClick={() => { const w = parseFloat(clean(waistIn)); if (!(w >= 40 && w <= 200)) { setMsg("Enter your waist in cm, for example 78.5."); return; } st.updateBody(today, x => ({ ...x, waist: Math.round(w * 10) / 10 }), 100); setWaistIn(""); setMsg("Waist saved."); }}>Save today</button></div>
    </section>
    {msg && <p className="status" role="status">{msg}</p>}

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
  return <figure>{src ? <img src={src} alt={label} /> : <div style={{ aspectRatio: "3/4", background: "var(--field)", borderRadius: 12 }} />}<figcaption>{label}</figcaption></figure>;
}

function Photos() {
  const st = useStore();
  const [pose, setPose] = useState<PhotoMeta["pose"]>("front"), [sel, setSel] = useState<string[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [confirm, setConfirm] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id]));
  async function add(f: File | undefined) {
    if (!f) return; setBusy(true); setErr("");
    try { const data = await compressImage(f); const id = `${st.today}-${Date.now()}`; await st.addPhoto({ id, date: st.today, pose, created: Date.now() }, data); }
    catch { setErr("That photo couldn't be saved. Try another one or check your connection."); }
    finally { setBusy(false); if (file.current) file.current.value = ""; }
  }
  const metas = st.photos, pair = sel.map(id => metas.find(m => m.id === id)).filter((m): m is PhotoMeta => !!m).sort((a, b) => (a.date < b.date ? -1 : 1));
  return <section className="card">
    <div className="row"><h2>Progress photos</h2><Seg value={pose} onChange={setPose} label="Pose" options={[["front", "Front"], ["side", "Side"], ["back", "Back"]]} /></div>
    <p className="small muted">Same spot, same light, same time of day, every 2–4 weeks. Photos are private to your account.</p>
    <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => add(e.target.files?.[0])} />
    <button className="btn sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => file.current?.click()}>{busy ? "Saving…" : `Add ${pose} photo`}</button>
    {err && <p className="error">{err}</p>}
    {metas.length > 0 ? <>
      <p className="xs muted">Tap two photos to compare them side by side.</p>
      <div className="photos">{metas.map(m => <Thumb key={m.id} meta={m} selected={sel.includes(m.id)} onClick={() => toggle(m.id)} />)}</div>
    </> : <p className="small muted">No photos yet. Your first one becomes the baseline to compare against.</p>}
    {pair.length === 2 && <Modal label="Compare photos" onClose={() => setSel([])}>
      <h2>{daysBetween(pair[0].date, pair[1].date)} days apart</h2>
      <div className="compare">{pair.map(m => <Full key={m.id} id={m.id} label={`${fmt(m.date)} · ${m.pose}`} />)}</div>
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
