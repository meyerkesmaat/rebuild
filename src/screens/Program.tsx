import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase.ts";
import { isLocalMode, useStore } from "../lib/store.tsx";
import { RemindersCard } from "../ui/reminders.tsx";
import { FitbitCard } from "../ui/fitbit.tsx";
import { addDays, fmt, monday, WD } from "../lib/dates.ts";
import { buildStart, customOn, dayDef, EX, phase, scheduledDay } from "../lib/program.ts";
import { ProgramGenerator } from "../ui/generator.tsx";
import { LibraryList } from "../ui/library.tsx";
import { VersionCard } from "../ui/version.tsx";
import { backupJson, bodyCsv, download, setsCsv } from "../lib/export.ts";
import type { Theme } from "../lib/types.ts";
import { clean, Expand, Seg, Switch, Title } from "../ui/common.tsx";
import { NumInput } from "../ui/numpad.tsx";
import { haptic, hapticsOn, hapticsSupported, setHapticsOn } from "../ui/motion.tsx";

export default function Program() {
  const st = useStore();
  const { profile, today } = st;
  const c = profile.clearance, m = monday(c), cur = phase(profile, today);
  const [name, setName] = useState(profile.name ?? "");
  const [gen, setGen] = useState(false), [confirmBack, setConfirmBack] = useState(false);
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
  const stamp = today;

  return <>
    <header className="head"><Title text="Program" />
      <p className="muted small">{prog ? prog.name : "5 days around Muay Thai · back, arms, forearms, quads first · lower-back friendly"}</p></header>

    <section className="card">
      <div className="row"><h2>Your program</h2>{prog && <span className="pill up">{progOn ? "generated" : "starts " + d(prog.start)}</span>}</div>
      <p className="small muted">{!prog ? "The built-in program. When you want a change, build a new one from your experience, days, focus muscles and split."
        : progOn ? `Block ${cur.block}, week ${cur.wk} of 6 · since ${d(prog.start)}.` : `Your new program starts ${fmt(prog.start, { weekday: "long", day: "numeric", month: "long" })}. Until then you train the current one.`}</p>
      <div className="row start"><button className="btn sm" onClick={() => { haptic("tap"); setGen(true); }}>{prog ? "Change program" : "New program"}</button>
        {prog && <button className="link mut" onClick={() => setConfirmBack(true)}>Back to built-in</button>}</div>
      {confirmBack && <div className="card flat"><p className="small">Go back to the built-in program? Your logged workouts stay; only the plan changes.</p>
        <div className="row start"><button className="btn sm" onClick={() => { haptic("tap"); st.updateProfile({ program: undefined }); setConfirmBack(false); }}>Yes, go back</button><button className="btn ghost sm" onClick={() => setConfirmBack(false)}>Keep it</button></div></div>}
    </section>
    {gen && <ProgramGenerator onClose={() => setGen(false)} />}

    <Expand title="Exercise library"><LibraryList /></Expand>

    {!progOn && <section className="card"><h2>Phases</h2>
      <ol className="ex" style={{ gap: 12 }}>{blocks.map((b, i) => <li key={b.k} style={{ display: "grid", gridTemplateColumns: "14px 1fr", gap: 10 }}>
        <span aria-hidden="true" style={{ width: 14, height: 14, marginTop: 3, borderRadius: "50%", background: i === idx ? "var(--accent)" : i < idx ? "var(--line)" : "var(--field)", border: "2px solid " + (i === idx ? "var(--accent)" : "var(--line)") }} />
        <span><b>{b.t}</b> <span className="muted small">{b.d}</span><br /><span className="small">{b.x}</span></span>
      </li>)}</ol>
    </section>}

    <section className="card"><h2>Weekly layout{prog && !progOn ? " · from " + d(prog.start) : ""}</h2>
      <div className="vol" style={{ gridTemplateColumns: "44px 1fr" }}>{WD.map((_, i) => {
        const kk = scheduledDay(profile, addDays(wk0, i)), day = dayDef(profile, kk);
        return <span key={i} style={{ display: "contents" }}><b>{WD[i]}</b><span>{day ? <>{day.name} <span className="muted">· {day.focus}{day.optional ? " (optional)" : ""}</span></> : kk === "mt" ? "Muay Thai" : "Rest"}{profile.mt && i === 1 && <span className="muted"> + Muay Thai</span>}</span></span>;
      })}</div>
    </section>

    <section className="card"><h2>Settings</h2>
      <label className="field">Your name, for the greeting<input value={name} placeholder="First name" autoCapitalize="words" autoCorrect="off" maxLength={24}
        onChange={e => setName(e.target.value)} onBlur={() => { const n = name.trim(); if (n !== (profile.name ?? "")) st.updateProfile({ name: n || undefined }); }} /></label>
      <div className="toggle"><b>Appearance</b><Seg<Theme> value={profile.theme} onChange={t => st.updateProfile({ theme: t })} label="Appearance" options={[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]} /></div>
      <div className="toggle"><span><b>Weekly waist</b><br /><span className="xs muted">Measure at the navel once a week</span></span><Switch on={!!profile.waistOn} onChange={v => st.updateProfile({ waistOn: v })} label="Weekly waist measurement" /></div>
      <div className="toggle"><b>Muay Thai</b><Switch on={profile.mt} onChange={v => st.updateProfile({ mt: v })} label="Muay Thai is on" /></div>
      {hapticsSupported() && <div className="toggle"><b>Haptics</b>
        <span className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
          <button className="link mut" onClick={() => haptic("success")}>Test</button>
          <Switch on={hapt} onChange={v => { setHapticsOn(v); setHapt(v); if (v) haptic("tap"); }} label="Haptics" />
        </span></div>}
      <div className="grid2">
        <label className="field">Cleared to train from<input type="date" value={c} onChange={e => e.target.value && st.updateProfile({ clearance: e.target.value })} /></label>
        <label className="field">Surgery date<input type="date" value={profile.surgeryDate ?? ""} onChange={e => st.updateProfile({ surgeryDate: e.target.value || null })} /></label>
      </div>
      <div className="row start"><label className="field" style={{ flex: 1 }}>Weight to hold until {d(buildStart(profile))}, kg<NumInput decimal unit="kg" value={hold} title="Weight to hold" onChange={setHold} /></label>
        <button className="btn ghost sm" style={{ alignSelf: "flex-end" }} onClick={() => { const v = parseFloat(clean(hold)); if (!(v > 30 && v < 250)) { setMsg("Enter a weight in kg."); return; } st.updateProfile({ holdKg: Math.round(v * 10) / 10 }); setMsg("Saved."); }}>Save</button></div>
      {msg && <p className="small" role="status">{msg}</p>}
      <div className="stack"><b>Replaced exercises</b>
        {outs.length ? outs.map(id => <div className="row small" key={id}><span>{EX[id].n}{profile.replacements?.[id] && EX[profile.replacements[id]] ? <span className="muted"> → {EX[profile.replacements[id]].n}</span> : null}</span><button className="link" onClick={() => { const u = { ...profile.unavailable }; delete u[id]; const rp = { ...profile.replacements }; delete rp[id]; st.updateProfile({ unavailable: u, replacements: rp }); }}>Put back</button></div>)
          : <p className="xs muted">None. Long-press an exercise (or “More”) → Replace for good.</p>}</div>
      {(steps.length > 0 || machines.length > 0) && <div className="stack"><b>Your exercise settings</b>
        {[...new Set([...steps, ...machines])].map(id => <div className="row small" key={id}><span>{EX[id].n}</span><span className="muted">{profile.steps[id] ? `step ${profile.steps[id]} kg` : ""}{profile.steps[id] && profile.machine[id] ? " · " : ""}{profile.machine[id] ?? ""}</span></div>)}</div>}
      {Object.keys(profile.overrides || {}).length > 0 && <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => st.updateProfile({ overrides: {} })}>Reset moved and skipped days</button>}
    </section>

    {!isLocalMode() && <RemindersCard />}
    {!isLocalMode() && <FitbitCard />}

    <Expand title="How weights are set"><ul className="plain small">
      <li>Big lifts: a heavy top set, then a back-off set about 10% lighter. Other exercises: 1–2 sets at the same weight. All prefilled for you.</li>
      <li>Progress is decided by your <b>first set</b>, the freshest one. Later sets are expected to drop in reps when you train to failure.</li>
      <li><b>Top set hits the top of the range:</b> the weight goes up by your step (+2 steps if you clearly had more, +3 if it was very easy).</li>
      <li><b>Below the range:</b> one or two steps down. <b>In between:</b> same weight, one more rep.</li>
      <li><b>Flagged “felt something”:</b> next time starts one step lighter with controlled reps.</li>
      <li>Warm-ups are calculated from your working weight. Deload weeks use about 90% for one easy set.</li>
    </ul></Expand>

    <Expand title="Food for a slow bulk"><ul className="plain small">
      <li><b>Until {d(addDays(buildStart(profile), -1))}:</b> eat at maintenance and hold about {profile.holdKg} kg.</li>
      <li><b>From Build 1:</b> about 150 kcal over maintenance, aiming for +0.5 kg a month. After years of training, faster gains are mostly fat.</li>
      <li><b>Protein:</b> 120–150 g a day.</li>
      <li>The weekly check-in reviews your trend every Monday and offers a new calorie target.</li></ul>
      <p className="muted small">General guidance, not medical advice. Your surgeon's instructions come first.</p>
    </Expand>

    <section className="card"><h2>Your data</h2>
      <div className="row start">
        <button className="btn ghost sm" onClick={() => download(`rebuild-sets-${stamp}.csv`, setsCsv(st.sessions, profile))}>Sets (CSV)</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-body-${stamp}.csv`, bodyCsv(st.body))}>Body (CSV)</button>
        <button className="btn ghost sm" onClick={() => download(`rebuild-backup-${stamp}.json`, backupJson(profile, st.sessions, st.body, st.checkins), "application/json")}>Full backup (JSON)</button>
      </div>
    </section>

    <VersionCard />

    {auth && <section className="card"><div className="row"><span className="small">Signed in as <b>{st.user?.email ?? "you"}</b></span>
      <button className="btn ghost sm" onClick={() => signOut(auth!)}>Sign out</button></div></section>}
  </>;
}
