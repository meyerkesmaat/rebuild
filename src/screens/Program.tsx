import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase.ts";
import { isLocalMode, useStore } from "../lib/store.tsx";
import { RemindersCard } from "../ui/reminders.tsx";
import { addDays, fmt, monday, WD } from "../lib/dates.ts";
import { buildStart, DAYS, EX, phase, SCHEDULE } from "../lib/program.ts";
import { backupJson, bodyCsv, download, setsCsv } from "../lib/export.ts";
import type { Theme } from "../lib/types.ts";
import { clean, Seg, Switch } from "../ui/common.tsx";

export default function Program() {
  const st = useStore();
  const { profile, today } = st;
  const c = profile.clearance, m = monday(c), cur = phase(profile, today);
  const [hold, setHold] = useState(String(profile.holdKg || "")), [msg, setMsg] = useState("");
  const d = (x: string) => fmt(x, { day: "numeric", month: "short" });
  const blocks = [
    { k: "recovery", t: "Recovery", d: "Until " + d(addDays(c, -1)), x: "No gym work. Walk, eat at maintenance, protein 120–150 g." },
    { k: "re", t: "Re-entry · 3 weeks", d: `${d(c)} – ${d(addDays(m, 20))}`, x: "1 → 2 working sets, effort RPE 6 → 7 → 8; no failure yet. Chest: machine press first, incline in week 2, flys in week 3, never past RPE 7. Chest weights rise one step a week at most." },
    { k: "b1", t: "Build 1 · 6 weeks", d: `${d(addDays(m, 21))} – ${d(addDays(m, 62))}`, x: "Low volume, high effort: 1–2 working sets per exercise. Week 1 at RPE 9, weeks 2–5 every set to failure (lengthened partials or drop sets on isolation in weeks 3–5), week 6 deload." },
    { k: "b2", t: "Build 2 and on", d: "From " + d(addDays(m, 63)), x: "Blocks repeat. Every second block swaps in alternative exercises so you keep progressing." }
  ];
  const curK = cur.key === "build" ? (cur.block === 1 ? "b1" : "b2") : cur.key, idx = blocks.findIndex(b => b.k === curK);
  const outs = Object.keys(profile.unavailable || {}).filter(id => profile.unavailable[id] && EX[id]);
  const steps = Object.keys(profile.steps || {}).filter(id => EX[id]), machines = Object.keys(profile.machine || {}).filter(id => EX[id]);
  const stamp = today;

  return <>
    <header className="head"><span className="eyebrow">Program</span><h1>Rebuild, then grow</h1>
      <p className="muted">5 lifting days built around Muay Thai, with an optional arms day until Muay Thai is back. Extra focus on back, arms, forearms and quads. Lower-back friendly: no heavy back squats, deadlifts or bent-over rows.</p></header>

    <section className="card"><h2>Phases</h2>
      <ol className="ex" style={{ gap: 12 }}>{blocks.map((b, i) => <li key={b.k} style={{ display: "grid", gridTemplateColumns: "14px 1fr", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 14, height: 14, marginTop: 3, borderRadius: "50%", background: i === idx ? "var(--accent)" : i < idx ? "var(--line)" : "var(--field)", border: "2px solid " + (i === idx ? "var(--accent)" : "var(--line)") }} />
        <span><b>{b.t}</b> <span className="muted small">{b.d}</span><br /><span className="small">{b.x}</span></span>
      </li>)}</ol>
    </section>

    <section className="card"><h2>Weekly layout</h2>
      <div className="vol" style={{ gridTemplateColumns: "44px 1fr" }}>{SCHEDULE.map((k, i) => {
        const kk = k === "arms" && profile.mt ? "mt" : k, day = DAYS[kk];
        return <span key={i} style={{ display: "contents" }}><b>{WD[i]}</b><span>{day ? <>{day.name} <span className="muted">· {day.focus}{day.optional ? " (optional)" : ""}</span></> : kk === "mt" ? "Muay Thai" : "Rest"}{profile.mt && i === 1 && <span className="muted"> + Muay Thai</span>}</span></span>;
      })}</div>
    </section>

    <section className="card"><h2>Settings</h2>
      <div className="toggle"><b>Appearance</b><Seg<Theme> value={profile.theme} onChange={t => st.updateProfile({ theme: t })} label="Appearance" options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} /></div>
      <div className="toggle"><span><b>Muay Thai is on</b><br /><span className="muted small">Thursday's arms day becomes Muay Thai; Tuesdays get a timing note.</span></span><Switch on={profile.mt} onChange={v => st.updateProfile({ mt: v })} label="Muay Thai is on" /></div>
      <div className="grid2">
        <label className="field">Cleared to train from<input type="date" value={c} onChange={e => e.target.value && st.updateProfile({ clearance: e.target.value })} /></label>
        <label className="field">Surgery date<input type="date" value={profile.surgeryDate ?? ""} onChange={e => st.updateProfile({ surgeryDate: e.target.value || null })} /></label>
      </div>
      <div className="row start"><label className="field" style={{ flex: 1 }}>Weight to hold until {d(buildStart(profile))}, kg<input inputMode="decimal" value={hold} onChange={e => setHold(e.target.value)} /></label>
        <button className="btn ghost sm" style={{ alignSelf: "flex-end" }} onClick={() => { const v = parseFloat(clean(hold)); if (!(v > 30 && v < 250)) { setMsg("Enter a weight in kg."); return; } st.updateProfile({ holdKg: Math.round(v * 10) / 10 }); setMsg("Saved."); }}>Save</button></div>
      {msg && <p className="small" role="status">{msg}</p>}
      <div className="stack"><b>Not in my gym</b>
        {outs.length ? outs.map(id => <div className="row small" key={id}><span>{EX[id].n}</span><button className="link" onClick={() => { const u = { ...profile.unavailable }; delete u[id]; st.updateProfile({ unavailable: u }); }}>Put back</button></div>)
          : <p className="small muted">Open an exercise → Settings → “Not in my gym”, and the app replaces it everywhere.</p>}</div>
      {(steps.length > 0 || machines.length > 0) && <div className="stack"><b>Your exercise settings</b>
        {[...new Set([...steps, ...machines])].map(id => <div className="row small" key={id}><span>{EX[id].n}</span><span className="muted">{profile.steps[id] ? `step ${profile.steps[id]} kg` : ""}{profile.steps[id] && profile.machine[id] ? " · " : ""}{profile.machine[id] ?? ""}</span></div>)}</div>}
      {Object.keys(profile.overrides || {}).length > 0 && <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => st.updateProfile({ overrides: {} })}>Reset moved and skipped days</button>}
    </section>

    {!isLocalMode() && <RemindersCard />}

    <section className="card"><h2>How the app sets your weights</h2><ul className="plain small">
      <li>Big lifts: a heavy top set, then a back-off set about 10% lighter. Other exercises: 1–2 sets at the same weight. All prefilled for you.</li>
      <li>Progress is decided by your <b>first set</b>, the freshest one. Later sets are expected to drop in reps when you train to failure.</li>
      <li><b>Top set hits the top of the range:</b> the weight goes up by your step (+2 steps if you clearly had more, +3 if it was very easy).</li>
      <li><b>Below the range:</b> one or two steps down. <b>In between:</b> same weight, one more rep.</li>
      <li><b>Flagged “felt something”:</b> next time starts one step lighter with controlled reps.</li>
      <li>Warm-ups are calculated from your working weight. Deload weeks use about 90% for one easy set.</li>
    </ul></section>

    <section className="card"><h2>Food for a slow bulk</h2><ul className="plain small">
      <li><b>Until {d(addDays(buildStart(profile), -1))}:</b> eat at maintenance and hold about {profile.holdKg} kg.</li>
      <li><b>From Build 1:</b> about 150 kcal over maintenance, aiming for +0.5 kg a month. After years of training, faster gains are mostly fat.</li>
      <li><b>Protein:</b> 120–150 g a day.</li>
      <li>The weekly check-in reviews your trend every Monday and offers a new calorie target.</li></ul>
      <p className="muted small">General guidance, not medical advice. Your surgeon's instructions come first.</p>
    </section>

    <section className="card"><h2>Your data</h2>
      <p className="small muted">Download everything as spreadsheet files (opens in Excel or Google Sheets), or a full backup.</p>
      <div className="row start">
        <button className="btn ghost sm" onClick={() => download(`rebuild-sets-${stamp}.csv`, setsCsv(st.sessions))}>Sets (CSV)</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-body-${stamp}.csv`, bodyCsv(st.body))}>Body (CSV)</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-backup-${stamp}.json`, backupJson(profile, st.sessions, st.body, st.checkins), "application/json")}>Full backup (JSON)</button>
      </div>
    </section>

    {auth && <section className="card"><div className="row"><span className="small">Signed in as <b>{st.user?.email ?? "you"}</b></span>
      <button className="btn ghost sm" onClick={() => signOut(auth!)}>Sign out</button></div></section>}
  </>;
}
