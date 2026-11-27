import { useEffect, useState } from "react";
import { useStore } from "../lib/store.tsx";
import { daysBetween, fmt } from "../lib/dates.ts";
import { lastWaist, streak, TAGS, trendMap } from "../lib/body.ts";
import { DAYS, dayKey, missedDay, nextFreeDay } from "../lib/program.ts";
import { weeklyReview } from "../lib/checkin.ts";
import type { Todo } from "../lib/todo.ts";
import { clean, Switch } from "./common.tsx";

export function TodoBanner({ items, onGo }: { items: Todo[]; onGo: (t: Todo) => void }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <div className="card" style={{ flexDirection: "row", alignItems: "center" }}><span className="pill ok">✓</span><b>All done for today.</b></div>;
  const shown = all ? items : items.slice(0, 3);
  return <section className="card todo" aria-label="To do today">
    <div className="row"><h2>To do today</h2><span className="pill bad">{items.length} open</span></div>
    {shown.map((t, i) => <button key={i} className="todoi" onClick={() => onGo(t)}>
      <span><b>{t.title}</b><br /><span className="muted small">{t.detail}</span></span><span aria-hidden="true">›</span>
    </button>)}
    {items.length > 3 && <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setAll(!all)}>{all ? "Show less" : `Show ${items.length - 3} more: ${items.slice(3).map(t => t.title).join(", ")}`}</button>}
  </section>;
}

export function BodyCard({ date, foodOpen, setFoodOpen }: { date: string; foodOpen: boolean; setFoodOpen: (v: boolean) => void }) {
  const { body, updateBody, today } = useStore();
  const e = body[date] || { date }, tags = e.tags || [];
  const [w, setW] = useState(""), [kcal, setKcal] = useState(""), [prot, setProt] = useState(""), [waist, setWaist] = useState(""), [msg, setMsg] = useState(""), [edit, setEdit] = useState(false);
  useEffect(() => { setKcal(e.kcal?.toString() ?? ""); setProt(e.p?.toString() ?? ""); setWaist(e.waist?.toString() ?? ""); }, [date, e.kcal, e.p, e.waist]);
  const tm = trendMap(body, today), st = streak(body, today), lw = lastWaist(body, date);
  const waistDue = !lw || daysBetween(lw, date) >= 7 || !!e.waist;

  function saveW() {
    const v = parseFloat(clean(w));
    if (!(v > 30 && v < 250)) { setMsg("Enter your weight in kg, for example 67.2."); return; }
    updateBody(date, x => ({ ...x, w: Math.round(v * 10) / 10 }), 100); setW(""); setEdit(false); setMsg("");
  }
  function saveFood() {
    const k = kcal.trim() ? parseInt(clean(kcal), 10) : null, p = prot.trim() ? parseInt(clean(prot), 10) : null, wa = waist.trim() ? parseFloat(clean(waist)) : null;
    if ((k != null && !(k >= 300 && k <= 9000)) || (p != null && !(p >= 0 && p <= 500)) || (wa != null && !(wa >= 40 && wa <= 200))) { setMsg("Check the numbers: calories 300–9000, protein in grams, waist in cm."); return; }
    updateBody(date, x => {
      const n = { ...x }; if (k == null) delete n.kcal; else n.kcal = k; if (p == null) delete n.p; else n.p = p; if (wa == null) delete n.waist; else n.waist = Math.round(wa * 10) / 10; return n;
    }, 100);
    setMsg("Saved for " + fmt(date) + ".");
  }
  const toggleTag = (t: string) => updateBody(date, x => { const a = [...(x.tags || [])]; const i = a.indexOf(t); if (i < 0) a.push(t); else a.splice(i, 1); return { ...x, tags: a }; });

  return <section className="card" id="bodycard">
    {!e.w || edit ? <>
      <div className="row"><h2>{date === today ? "Morning weigh-in" : "Weigh-in for " + fmt(date)}</h2>{st > 0 && <span className="pill up">{st}-day streak</span>}</div>
      <p className="muted small">After the toilet, before food or drink, same scale.</p>
      <div className="row start">
        <input id="bw-input" className="num" inputMode="decimal" placeholder="kg" aria-label="Bodyweight in kg" value={w} onChange={x => setW(x.target.value)} onKeyDown={x => { if (x.key === "Enter") saveW(); }} />
        <button className="btn sm" onClick={saveW}>Save</button>
        {edit && <button className="link mut" onClick={() => setEdit(false)}>Cancel</button>}
      </div>
    </> : <>
      <div className="row">
        <span><b style={{ fontSize: "1.25rem" }}>{(+e.w).toFixed(1)} kg</b> <span className="muted small">{tm[date] != null ? "· trend " + tm[date].toFixed(1) + " kg" : ""}{tags.length ? " · tagged" : ""}</span></span>
        {st > 0 && <span className="pill up">{st}-day streak</span>}
      </div>
      <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => { setEdit(true); setW(String(e.w)); }}>Change weight</button>
    </>}
    <details id="food" open={foodOpen} onToggle={x => setFoodOpen((x.target as HTMLDetailsElement).open)}>
      <summary>{e.kcal || e.p || e.pOk || tags.length ? "Food & notes ✓" : "Food, protein & notes"}</summary>
      <div className="stack">
        <div className="grid2">
          <label className="field">Calories<input className="num" inputMode="numeric" placeholder="kcal" value={kcal} onChange={x => setKcal(x.target.value)} /></label>
          <label className="field">Protein, g<input className="num" inputMode="numeric" placeholder="g" value={prot} onChange={x => setProt(x.target.value)} /></label>
        </div>
        {!e.p && <div className="toggle"><span className="small"><b>Hit 120 g protein?</b> <span className="muted">Quick check if you don't count grams</span></span>
          <Switch on={!!e.pOk} onChange={v => updateBody(date, x => ({ ...x, pOk: v }))} label="Hit 120 grams of protein" /></div>}
        {waistDue && <div className="row start"><span className="small"><b>Waist</b> <span className="muted">at the navel, weekly</span></span>
          <input className="num" inputMode="decimal" placeholder="cm" value={waist} onChange={x => setWaist(x.target.value)} aria-label="Waist in cm" /></div>}
        <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={saveFood}>Save</button>
        <p className="small muted">Anything that explains a jump on the scale? Tagged days are left out of your trend.</p>
        <div className="tags">{TAGS.map(([k, l]) => <button key={k} className="tag" aria-pressed={tags.includes(k)} onClick={() => toggleTag(k)}>{l}</button>)}</div>
      </div>
    </details>
    {msg && <p className="small" role="status">{msg}</p>}
  </section>;
}

export function CheckinCard() {
  const st = useStore();
  const r = weeklyReview(st.ctx);
  const vtxt: Record<string, string> = { ok: "on track", fast: "too fast", slow: "too slow" };
  const done = () => st.saveCheckin(r);
  const apply = () => { if (r.kcalNew) st.updateProfile({ kcalTarget: r.kcalNew }); st.saveCheckin({ ...r, applied: true }); };
  return <section className="card" id="checkin" style={{ border: "2px solid var(--soft)" }}>
    <div className="row"><h2>Weekly check-in</h2><span className="pill up">last week</span></div>
    <div className="stats">
      <div className="stat"><b>{r.workouts}/{r.workoutsPlanned || "–"}</b><span>workouts</span></div>
      <div className="stat"><b>{r.weighins}/7</b><span>weigh-ins</span></div>
      <div className="stat"><b>{r.foodDays}/7</b><span>food logged</span></div>
    </div>
    <p className="small">{r.rate != null ? <>Weight trend: <b>{r.rate >= 0 ? "+" : ""}{r.rate.toFixed(2)} kg/week</b>, {vtxt[r.verdict!]}. </> : "Not enough weigh-ins yet for a trend. "}
      Protein target hit on {r.proteinDays} of 7 days.</p>
    {r.kcalNew ? <div className="prog"><b>New calorie target: {r.kcalNew.toLocaleString("en-GB")} kcal</b>{r.kcalOld && r.kcalOld !== r.kcalNew ? ` (was ${r.kcalOld.toLocaleString("en-GB")})` : ""}.</div>
      : <p className="small muted">Add your usual calories in the Body tab to get a calorie target.</p>}
    <div className="row start">{r.kcalNew && <button className="btn sm" onClick={apply}>Apply target</button>}<button className="btn ghost sm" onClick={done}>{r.kcalNew ? "Keep current" : "Done"}</button></div>
  </section>;
}

export function RescheduleCard() {
  const { profile, sessions, today, updateProfile } = useStore();
  const m = missedDay(profile, sessions, today);
  if (!m) return null;
  const todayDk = dayKey(profile, today), todayS = sessions[`s-${today}-${todayDk}`];
  if (todayS && Object.values(todayS.sets || {}).some(a => a.some(x => x.done))) return null;
  const doToday = () => {
    const o = { ...profile.overrides, [today]: m.dk, [m.date]: "moved" };
    if (DAYS[todayDk] && !DAYS[todayDk].optional) { const free = nextFreeDay({ ...profile, overrides: o }, today); if (free) o[free] = todayDk; }
    updateProfile({ overrides: o });
  };
  const free = DAYS[todayDk] && !DAYS[todayDk].optional ? nextFreeDay(profile, today) : null;
  return <section className="card">
    <h2>You missed {DAYS[m.dk].name} on {fmt(m.date, { weekday: "long" })}</h2>
    <p className="small muted">{DAYS[todayDk] && !DAYS[todayDk].optional ? `Do it today and ${DAYS[todayDk].name} ${free ? "moves to " + fmt(free, { weekday: "long" }) : "drops out this week, because there's no free day left"}.` : "Today is free, so it fits without moving anything."}</p>
    <div className="row start"><button className="btn sm" onClick={doToday}>Do {DAYS[m.dk].name} today</button>
      <button className="btn ghost sm" onClick={() => updateProfile({ overrides: { ...profile.overrides, [m.date]: "skipped" } })}>Skip it</button></div>
  </section>;
}
