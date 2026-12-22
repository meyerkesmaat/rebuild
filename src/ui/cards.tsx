import { useEffect, useState } from "react";
import { emptySession, sid, useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt, monday } from "../lib/dates.ts";
import { fatigue } from "../lib/progression.ts";
import { lastWaist, streak, TAGS, trendMap } from "../lib/body.ts";
import { dayDef, dayKey, EX, missedDay, nextFreeDay, scheduledDay } from "../lib/program.ts";
import { weekRecap } from "../lib/recap.ts";
import { useHealth } from "../lib/useHealth.ts";
import { fmtSleep } from "../lib/ghParse.ts";
import type { BodyEntry } from "../lib/types.ts";
import { weeklyReview } from "../lib/checkin.ts";
import { clean, Switch, useHint } from "./common.tsx";
import { NumInput } from "./numpad.tsx";
import { Bump, Collapse, EASE, haptic } from "./motion.tsx";
import { AnimatePresence, motion } from "framer-motion";

/** Calories, protein, the weekly waist (when that's on) and tags for a day. Opens inside Home's Today list. */
export function FoodForm({ date }: { date: string }) {
  const { body, updateBody, profile } = useStore();
  const e = body[date] || { date }, tags = e.tags || [];
  const [kcal, setKcal] = useState(""), [prot, setProt] = useState(""), [waist, setWaist] = useState(""), [msg, setMsg] = useState("");
  useEffect(() => { setKcal(e.kcal?.toString() ?? ""); setProt(e.p?.toString() ?? ""); setWaist(e.waist?.toString() ?? ""); }, [date, e.kcal, e.p, e.waist]);
  const lw = lastWaist(body, date), waistDue = !!profile.waistOn && (!lw || daysBetween(lw, date) >= 7 || !!e.waist);
  function save() {
    const k = kcal.trim() ? parseInt(clean(kcal), 10) : null, p = prot.trim() ? parseInt(clean(prot), 10) : null, wa = waist.trim() ? parseFloat(clean(waist)) : null;
    if ((k != null && !(k >= 300 && k <= 9000)) || (p != null && !(p >= 0 && p <= 500)) || (wa != null && !(wa >= 40 && wa <= 200))) { setMsg("Check the numbers: calories 300–9000, protein in grams, waist in cm."); return; }
    updateBody(date, x => {
      const n = { ...x }; if ((k ?? undefined) !== x.kcal || (p ?? undefined) !== x.p) delete n.foodSrc; if (k == null) delete n.kcal; else n.kcal = k; if (p == null) delete n.p; else n.p = p; if (wa == null) delete n.waist; else n.waist = Math.round(wa * 10) / 10; return n;
    }, 100);
    haptic("tap"); setMsg("Saved");
  }
  const toggleTag = (t: string) => { haptic("tick"); updateBody(date, x => { const a = [...(x.tags || [])]; const i = a.indexOf(t); if (i < 0) a.push(t); else a.splice(i, 1); return { ...x, tags: a }; }); };
  return <div className="stack">
    <div className="grid2">
      <label className="field">Calories<NumInput className="num" unit="kcal" placeholder="kcal" title="Calories today" value={kcal} onChange={setKcal} /></label>
      <label className="field">Protein, g<NumInput className="num" unit="g" placeholder="g" title="Protein today" value={prot} onChange={setProt} /></label>
    </div>
    {e.foodSrc === "fitbit" && <p className="xs muted">From your Fitbit food log. Type your own numbers to override.</p>}
    {!e.p && <div className="toggle"><span className="small"><b>Hit 120 g protein</b></span>
      <Switch on={!!e.pOk} onChange={v => updateBody(date, x => ({ ...x, pOk: v }))} label="Hit 120 grams of protein" /></div>}
    {waistDue && <div className="row start"><span className="small"><b>Waist</b> <span className="muted">weekly</span></span>
      <NumInput className="num" decimal unit="cm" placeholder="cm" title="Waist" label="Waist in cm" value={waist} onChange={setWaist} /></div>}
    <div className="row start"><button className="btn sm" onClick={save}>Save</button>{msg && <span className="small" role="status">{msg}</span>}</div>
    <details className="small"><summary>Tag today's weigh-in{tags.length ? ` · ${tags.length}` : ""}</summary>
      <div className="tags" style={{ marginTop: 8 }}>{TAGS.map(([k, l]) => <button key={k} className="tag" aria-pressed={tags.includes(k)} onClick={() => toggleTag(k)}>{l}</button>)}</div></details>
  </div>;
}

export function CheckinCard({ bare }: { bare?: boolean } = {}) {
  const st = useStore();
  const r = weeklyReview(st.ctx);
  const vtxt: Record<string, string> = { ok: "on track", fast: "too fast", slow: "too slow" };
  const done = () => { haptic("tap"); st.saveCheckin(r); };
  const apply = () => { haptic("success"); if (r.kcalNew) st.updateProfile({ kcalTarget: r.kcalNew }); st.saveCheckin({ ...r, applied: true }); };
  return <section className={bare ? "stack" : "card"} id="checkin" style={bare ? undefined : { border: "2px solid var(--soft)" }}>
    {!bare && <div className="row"><h2>Weekly check-in</h2><span className="pill">last week</span></div>}
    <div className="stats">
      <div className="stat"><b>{r.workouts}/{r.workoutsPlanned || "–"}</b><span>workouts</span></div>
      <div className="stat"><b>{r.weighins}/7</b><span>weigh-ins</span></div>
      <div className="stat"><b>{r.foodDays}/7</b><span>food logged</span></div>
    </div>
    <p className="small">{r.rate != null ? <><b>{r.rate >= 0 ? "+" : ""}{r.rate.toFixed(2)} kg/wk</b> · {vtxt[r.verdict!]} · </> : ""}protein {r.proteinDays}/7 days</p>
    {r.note && <p className="small">{r.note}</p>}
    {r.kcalNew ? <div className="prog"><b>{r.kcalOld && r.kcalOld === r.kcalNew ? "Target stays" : "New target"}: {r.kcalNew.toLocaleString("en-GB")} kcal</b>{r.kcalOld && r.kcalOld !== r.kcalNew ? ` · was ${r.kcalOld.toLocaleString("en-GB")}` : ""}{r.tdee ? ` · maintenance ${r.tdee.toLocaleString("en-GB")}` : ""}</div>
      : <p className="small muted">Add your calories in Body to get a target.</p>}
    <div className="row start">{r.kcalNew && <button className="btn sm" onClick={apply}>Apply target</button>}<button className="btn ghost sm" onClick={done}>{r.kcalNew ? "Keep current" : "Done"}</button></div>
  </section>;
}

export function RescheduleCard() {
  const { profile, sessions, today, updateProfile } = useStore();
  const m = missedDay(profile, sessions, today);
  if (!m) return null;
  const todayDk = dayKey(profile, today), todayS = sessions[`s-${today}-${todayDk}`];
  if (todayS && Object.values(todayS.sets || {}).some(a => a.some(x => x.done))) return null;
  const doToday = () => { haptic("tap");
    const o = { ...profile.overrides, [today]: m.dk, [m.date]: "moved" };
    if (dayDef(profile, todayDk) && !dayDef(profile, todayDk).optional) { const free = nextFreeDay({ ...profile, overrides: o }, today); if (free) o[free] = todayDk; }
    updateProfile({ overrides: o });
  };
  const free = dayDef(profile, todayDk) && !dayDef(profile, todayDk).optional ? nextFreeDay(profile, today) : null;
  return <section className="card">
    <h2>Missed {dayDef(profile, m.dk).name} on {fmt(m.date, { weekday: "long" })}</h2>
    <p className="small muted">{dayDef(profile, todayDk) && !dayDef(profile, todayDk).optional ? `${dayDef(profile, todayDk).name} ${free ? "moves to " + fmt(free, { weekday: "long" }) : "drops out this week"}.` : "Fits today without moving anything."}</p>
    <div className="row start"><button className="btn sm" onClick={doToday}>Do {dayDef(profile, m.dk).name} today</button>
      <button className="btn ghost sm" onClick={() => { haptic("tap"); updateProfile({ overrides: { ...profile.overrides, [m.date]: "skipped" } }); }}>Skip it</button></div>
  </section>;
}

/** Muay Thai: how hard was it? A hard session lowers readiness for the next day's lifting. */
export function ThaiLog({ date, bare }: { date: string; bare?: boolean }) {
  const st = useStore(), { body, updateBody, today, profile } = st;
  const v = body[date]?.thai, hint = useHint(Object.values(body).some(e => e.thai));
  const dk = dayKey(profile, date), lifting = !!dayDef(profile, dk), sched = scheduledDay(profile, date);
  const pick = (k: NonNullable<BodyEntry["thai"]>) => {
    haptic("tick");
    const next = v === k ? undefined : k;
    updateBody(date, x => { const n = { ...x }; if (next) n.thai = next; else delete n.thai; return n; }, 100);
    // On a double day, skipping Muay Thai means there's room for the full lifting session again.
    if (lifting && date === today) { const id = sid(date, dk), has = st.sessions[id];
      if (next === "skip" && has?.short === undefined && !has?.finishedAt) st.updateSession(id, cur => ({ ...(cur ?? emptySession(date, dk)), short: false, shortBy: "skip" }), 100);
      else if (next !== "skip" && has?.shortBy === "skip") st.updateSession(id, cur => { const n = { ...(cur ?? emptySession(date, dk)) }; delete n.short; delete n.shortBy; return n; }, 100); }
  };
  const setDay = (to?: string) => { haptic("tap"); const o = { ...profile.overrides }; if (to) o[date] = to; else delete o[date]; st.updateProfile({ overrides: o }); };
  const opts: [NonNullable<BodyEntry["thai"]>, string][] = [["skip", "Skipped"], ["light", "Light"], ["hard", "Hard"]];
  return <section className={bare ? "stack" : "card"}>
    {!bare && <div className="row"><h2>{date === today ? "Muay Thai today" : `Muay Thai ${date === addDays(today, -1) ? "last night" : fmt(date)}`} {hint.button}</h2>{v && <span className="pill ok">logged</span>}</div>}
    {hint.show && <p className="small muted">How hard was it? A hard one counts toward a lighter lifting day after.</p>}
    <div className="seg" role="group" aria-label="Muay Thai intensity">
      {opts.map(([k, l]) => <button key={k} aria-pressed={v === k} onClick={() => pick(k)}>{l}</button>)}
    </div>
    {v === "skip" && dk === "mt" && date >= today && <div className="row start"><span className="small">No Muay Thai, so the day is free.</span><button className="btn sm" onClick={() => setDay("arms")}>Do Arms instead</button></div>}
    {sched === "mt" && profile.overrides?.[date] === "arms" && !Object.values(st.sessions[sid(date, "arms")]?.sets || {}).some(a => a.some(x => x.done)) && <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => setDay()}>Undo: no lifting this day</button>}
  </section>;
}

/** Sunday: the week in one card. */
export function RecapCard() {
  const st = useStore(), { data: gh } = useHealth();
  const r = weekRecap(st.ctx, st.today, gh);
  const names = [...new Set(r.prs.map(p => p.id))].map(id => EX[id]?.n).filter(Boolean);
  return <section className="card">
    <div className="row"><h2>Your week</h2><span className="pill">recap</span></div>
    <div className="stats">
      <div className="stat"><b>{r.workouts}/{r.planned || "–"}</b><span>workouts</span></div>
      <div className="stat"><b>{r.sets}</b><span>hard sets</span></div>
      <div className="stat"><b>{r.prs.length}</b><span>records</span></div>
    </div>
    {names.length > 0 && <p className="small"><b>PRs:</b> {names.slice(0, 3).join(", ")}{names.length > 3 ? ` +${names.length - 3}` : ""}</p>}
    <p className="small muted">{[
      r.trend != null ? `Trend ${r.trend >= 0 ? "+" : ""}${r.trend.toFixed(1)} kg` : null,
      st.profile.mt ? `Muay Thai ${r.thai}×` : null,
      r.sleepMin ? `sleep ${fmtSleep(r.sleepMin)} avg` : null,
      r.steps ? `${r.steps.toLocaleString("en-GB")} steps/day` : null
    ].filter(Boolean).join(" · ") || "Log your weight and workouts to see more here."}</p>
    <p className="xs muted">{r.workouts >= r.planned && r.planned ? "Every planned workout done. That's how it's built." : r.workouts ? "Next week: aim for every planned session." : "New week tomorrow. Start fresh."}</p>
  </section>;
}

/** Three or more big lifts dropped this week: offer a deload now. Also shows (and can cancel) a deload you started yourself. */
export function FatigueCard() {
  const st = useStore(), { profile, today } = st, wk = monday(today), mine = !!profile.deloads?.includes(wk);
  const key = "rebuild-fatigue-" + wk;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  if (mine) return <section className="card">
    <div className="row"><h2>Deload week</h2><span className="pill warn">started by you</span></div>
    <p className="small muted">One easy set per exercise, about 10% lighter, 3 reps short of failure. Next week you pick up where you left off.</p>
    <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => { haptic("tap"); st.updateProfile({ deloads: (profile.deloads || []).filter(d => d !== wk) }); }}>Cancel deload</button>
  </section>;
  const down = hidden ? [] : fatigue(st.ctx, today);
  if (!down.length) return null;
  return <section className="card" style={{ border: "2px solid var(--warn)" }}>
    <div className="row"><h2>Fatigue is building</h2><span className="pill warn">{down.length} lifts down</span></div>
    <p className="small">{down.slice(0, 3).map(id => EX[id].n.split(",")[0]).join(", ")}{down.length > 3 ? ` +${down.length - 3}` : ""} dropped this week. That usually means fatigue, not lost muscle.</p>
    <p className="small muted">Deload now: one easy set each for the rest of this week. Next week you restart from your numbers before the dip.</p>
    <div className="row start"><button className="btn sm" onClick={() => { haptic("success"); st.updateProfile({ deloads: [...(profile.deloads || []), wk] }); }}>Start deload</button>
      <button className="btn ghost sm" onClick={() => { haptic("tap"); setHidden(true); try { localStorage.setItem(key, "1"); } catch { /* ignore */ } }}>Not now</button></div>
  </section>;
}
