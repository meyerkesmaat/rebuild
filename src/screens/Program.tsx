import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase.ts";
import { isLocalMode, useStore } from "../lib/store.tsx";
import { RemindersCard } from "../ui/reminders.tsx";
import { FitbitCard } from "../ui/fitbit.tsx";
import { addDays, fmt, monday, WD } from "../lib/dates.ts";
import { buildStart, customOn, dayDef, EX, phase, scheduledDay, switchProgram, thaiDays } from "../lib/program.ts";
import { ProgramGenerator } from "../ui/generator.tsx";
import { LibraryList } from "../ui/library.tsx";
import { VersionCard } from "../ui/version.tsx";
import { backupJson, bodyCsv, download, setsCsv } from "../lib/export.ts";
import type { Theme } from "../lib/types.ts";
import { clean, Expand, hintUsed, markHint, Seg, Switch, Title, useHint } from "../ui/common.tsx";
import { NumInput } from "../ui/numpad.tsx";
import { Collapse, haptic, hapticsOn, hapticsSupported, setHapticsOn } from "../ui/motion.tsx";

/** The Settings tab: your program, preferences, connections and the app itself, in four groups. */
export default function Program() {
  const st = useStore();
  const { profile, today } = st;
  const c = profile.clearance, m = monday(c), cur = phase(profile, today);
  const [name, setName] = useState(profile.name ?? "");
  const [gen, setGen] = useState(false), [confirmBack, setConfirmBack] = useState(false), [timeline, setTimeline] = useState(false);
  const prog = profile.program, progOn = customOn(profile, today), wk0 = monday(progOn || !prog ? today : prog.start);
  const [hold, setHold] = useState(String(profile.holdKg || "")), [msg, setMsg] = useState(""), [hapt, setHapt] = useState(hapticsOn());
  const d = (x: string) => fmt(x, { day: "numeric", month: "short" });
  const blocks = [
    { k: "recovery", t: "Recovery", d: "Until " + d(addDays(c, -1)), x: "No gym. Walk, maintenance calories." },
    { k: "re", t: "Re-entry · 3 weeks", d: `${d(c)} – ${d(addDays(m, 20))}`, x: "RPE 6 → 8, no failure. Chest eases back in." },
    { k: "b1", t: "Build 1 · 6 weeks", d: `${d(addDays(m, 21))} – ${d(addDays(m, 62))}`, x: "1–2 sets to failure. Week 6 deload." },
    { k: "b2", t: "Build 2 and on", d: "From " + d(addDays(m, 63)), x: "Repeats with alternating exercises." }
  ];
  const curK = cur.key === "build" ? (cur.block === 1 ? "b1" : "b2") : cur.key, idx = blocks.findIndex(b => b.k === curK);
  const outs = Object.keys(profile.unavailable || {}).filter(id => profile.unavailable[id] && EX[id]);
  const steps = Object.keys(profile.steps || {}).filter(id => EX[id]), machines = Object.keys(profile.machine || {}).filter(id => EX[id]);
  const tuned = [...new Set([...steps, ...machines])];
  const stamp = today;
  const hint = useHint(!!prog || hintUsed("program"));
  const where = cur.key === "recovery" ? "Recovery" : cur.key === "re" ? `Re-entry · week ${cur.wk} of 3` : `${cur.name} · week ${cur.wk} of 6${cur.deload ? " · deload" : ""}`;

  return <>
    <header className="head"><Title text="Settings" /></header>

    <h3 className="group">Program</h3>
    <section className="card">
      <div className="row"><h2>Your program {hint.button}</h2>{prog && <span className="pill">{progOn ? "generated" : "starts " + d(prog.start)}</span>}</div>
      {hint.show && <p className="small muted">The built-in program fits 5 lifting days around Muay Thai. When you want a change, build a new one from your experience, days, focus muscles and split.</p>}
      <div className="row small" style={{ flexWrap: "nowrap" }}><b>{prog && progOn ? prog.name : where}</b>
        {!progOn && <button className="link mut" aria-expanded={timeline} onClick={() => setTimeline(!timeline)}>{timeline ? "Hide timeline" : "Timeline"}</button>}</div>
      {prog && progOn && <p className="small muted">{where}</p>}
      {prog && !progOn && <p className="small muted">Your new program starts {fmt(prog.start, { weekday: "long", day: "numeric", month: "long" })}.</p>}
      {!progOn && <Collapse open={timeline}><ol className="ex" style={{ gap: 12 }}>{blocks.map((b, i) => <li key={b.k} style={{ display: "grid", gridTemplateColumns: "14px 1fr", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 14, height: 14, marginTop: 3, borderRadius: "50%", background: i === idx ? "var(--accent)" : i < idx ? "var(--line)" : "var(--field)", border: "2px solid " + (i === idx ? "var(--accent)" : "var(--line)") }} />
        <span><b>{b.t}</b> <span className="muted small">{b.d}</span><br /><span className="small">{b.x}</span></span>
      </li>)}</ol></Collapse>}
      <div className="weeklist" aria-label={"Weekly layout" + (prog && !progOn ? " from " + d(prog.start) : "")}>{WD.map((w, i) => {
        const kk = scheduledDay(profile, addDays(wk0, i)), day = dayDef(profile, kk);
        return <div key={w}><span className="muted">{w}</span><b>{day ? day.name : kk === "mt" ? "Muay Thai" : "Rest"}</b></div>;
      })}</div>
      <div className="row start"><button className="btn sm" onClick={() => { haptic("tap"); markHint("program"); setGen(true); }}>{prog ? "Change program" : "New program"}</button>
        {prog && <button className="link mut" onClick={() => setConfirmBack(true)}>Back to built-in</button>}</div>
      {confirmBack && <div className="card flat"><p className="small">Go back to the built-in program? It takes over next Monday; this week and your logged workouts stay as they are.</p>
        <div className="row start"><button className="btn sm" onClick={() => { haptic("tap"); st.updateProfile(switchProgram(profile, null, today)); setConfirmBack(false); }}>Yes, go back</button><button className="btn ghost sm" onClick={() => setConfirmBack(false)}>Keep it</button></div></div>}
    </section>
    {gen && <ProgramGenerator onClose={() => setGen(false)} />}

    <Expand title="Exercise library"><LibraryList /></Expand>
    <Expand title={`Replaced exercises${outs.length ? " · " + outs.length : ""}`}>
      {outs.length ? outs.map(id => <div className="row small" key={id}><span>{EX[id].n}{profile.replacements?.[id] && EX[profile.replacements[id]] ? <span className="muted"> → {EX[profile.replacements[id]].n}</span> : null}</span><button className="link" onClick={() => { const u = { ...profile.unavailable }; delete u[id]; const rp = { ...profile.replacements }; delete rp[id]; st.updateProfile({ unavailable: u, replacements: rp }); }}>Put back</button></div>)
        : <p className="small muted">None yet. Long-press an exercise in a workout and choose Replace for good.</p>}
    </Expand>
    {tuned.length > 0 && <Expand title={`Weight steps and machine settings · ${tuned.length}`}>
      {tuned.map(id => <div className="row small" key={id}><span>{EX[id].n}</span><span className="muted">{profile.steps[id] ? `step ${profile.steps[id]} kg` : ""}{profile.steps[id] && profile.machine[id] ? " · " : ""}{profile.machine[id] ?? ""}</span></div>)}
    </Expand>}
    <Expand title="How weights are set"><ul className="plain small">
      <li>Big lifts: a heavy top set, then a back-off set about 10% lighter. Other exercises: 1–2 sets at the same weight. All prefilled for you.</li>
      <li>Progress is decided by your <b>first set</b>, the freshest one.</li>
      <li><b>Top set hits the top of the range:</b> the weight goes up. On light exercises, where one step is a big jump, you first add 2 reps past the range.</li>
      <li><b>Below the range:</b> one or two steps down. <b>In between:</b> same weight, one more rep.</li>
      <li><b>A different top set than planned:</b> the back-off set is recalculated on the spot.</li>
      <li><b>10+ days without training a muscle:</b> you start 5–10% lighter and build back.</li>
      <li><b>Flagged pain:</b> next time starts one step lighter with controlled reps.</li>
    </ul></Expand>
    <Expand title="Food for a slow bulk"><ul className="plain small">
      <li><b>Until {d(addDays(buildStart(profile), -1))}:</b> eat at maintenance and hold about {profile.holdKg} kg.</li>
      <li><b>After that:</b> a small surplus over your measured maintenance, sized to your pace. Change the pace under Body → Calories → Adjust.</li>
      <li><b>Protein:</b> 120–150 g a day.</li>
      <li>The weekly check-in reviews your trend and your lifts every Monday and offers a new target.</li></ul>
      <p className="muted small">General guidance, not medical advice. Your surgeon's instructions come first.</p>
    </Expand>

    <h3 className="group">Preferences</h3>
    <section className="card">
      <label className="field">Your name, for the greeting<input value={name} placeholder="First name" autoCapitalize="words" autoCorrect="off" maxLength={24}
        onChange={e => setName(e.target.value)} onBlur={() => { const n = name.trim(); if (n !== (profile.name ?? "")) st.updateProfile({ name: n || undefined }); }} /></label>
      <div className="toggle"><b>Appearance</b><Seg<Theme> value={profile.theme} onChange={t => st.updateProfile({ theme: t })} label="Appearance" options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} /></div>
      {hapticsSupported() && <div className="toggle"><b>Haptics</b>
        <span className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
          <button className="link mut" onClick={() => haptic("success")}>Test</button>
          <Switch on={hapt} onChange={v => { setHapticsOn(v); setHapt(v); if (v) haptic("tap"); }} label="Haptics" />
        </span></div>}
      <div className="toggle"><b>Muay Thai</b><Switch on={profile.mt} onChange={v => st.updateProfile({ mt: v })} label="Muay Thai is on" /></div>
      {profile.mt && <>
        <div className="daypick" role="group" aria-label="Muay Thai days">{WD.map((w, i) => <button key={w} aria-pressed={thaiDays(profile).includes(i)} onClick={() => { haptic("tick"); const cur = thaiDays(profile); st.updateProfile({ mtDays: cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i].sort((a, b) => a - b) }); }}>{w}</button>)}</div>
        <div className="toggle"><span><b>Short lifting on Muay Thai days</b><br /><span className="xs muted">Starts as the 30-minute version; one tap for the full session</span></span>
          <Switch on={profile.mtShort !== false} onChange={v => st.updateProfile({ mtShort: v })} label="Short lifting session on Muay Thai days" /></div>
      </>}
      <div className="toggle"><b>Weekly waist measurement</b><Switch on={!!profile.waistOn} onChange={v => st.updateProfile({ waistOn: v })} label="Weekly waist measurement" /></div>
    </section>
    <Expand title="Dates and starting weight">
      <div className="grid2">
        <label className="field">Cleared to train from<input type="date" value={c} onChange={e => e.target.value && st.updateProfile({ clearance: e.target.value })} /></label>
        <label className="field">Surgery date<input type="date" value={profile.surgeryDate ?? ""} onChange={e => st.updateProfile({ surgeryDate: e.target.value || null })} /></label>
      </div>
      <div className="row start"><label className="field" style={{ flex: 1 }}>Weight to hold until {d(buildStart(profile))}, kg<NumInput decimal unit="kg" value={hold} title="Weight to hold" onChange={setHold} /></label>
        <button className="btn ghost sm" style={{ alignSelf: "flex-end" }} onClick={() => { const v = parseFloat(clean(hold)); if (!(v > 30 && v < 250)) { setMsg("Enter a weight in kg."); return; } st.updateProfile({ holdKg: Math.round(v * 10) / 10 }); setMsg("Saved."); }}>Save</button></div>
      {msg && <p className="small" role="status">{msg}</p>}
      {Object.keys(profile.overrides || {}).some(d2 => d2 >= today) && <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => st.updateProfile({ overrides: Object.fromEntries(Object.entries(profile.overrides).filter(([d2]) => d2 < today)) })}>Reset moved and skipped days from today</button>}
    </Expand>

    {!isLocalMode() && <>
      <h3 className="group">Connections</h3>
      <RemindersCard />
      <FitbitCard />
    </>}

    <h3 className="group">App</h3>
    <VersionCard />
    <section className="card"><div className="row"><b>Your data</b>
      <span className="row" style={{ gap: 6 }}>
        <button className="btn ghost sm" onClick={() => download(`rebuild-sets-${stamp}.csv`, setsCsv(st.sessions, profile))}>Sets</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-body-${stamp}.csv`, bodyCsv(st.body))}>Body</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-backup-${stamp}.json`, backupJson(profile, st.sessions, st.body, st.checkins), "application/json")}>Backup</button>
      </span></div></section>
    {auth && <section className="card"><div className="row"><span className="small">Signed in as <b>{st.user?.email ?? "you"}</b></span>
      <button className="btn ghost sm" onClick={() => signOut(auth!)}>Sign out</button></div></section>}
  </>;
}
