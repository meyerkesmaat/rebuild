import { useState } from "react";
import { useStore } from "../lib/store.tsx";
import { Switch } from "../ui/common.tsx";

export default function Setup() {
  const { updateProfile, today } = useStore();
  const [surgery, setSurgery] = useState(""), [clearance, setClearance] = useState(today), [kg, setKg] = useState(""), [mt, setMt] = useState(false), [kcal, setKcal] = useState(""), [err, setErr] = useState("");

  function save(e: React.FormEvent) {
    e.preventDefault();
    const w = parseFloat(kg.replace(",", "."));
    if (!clearance) { setErr("Pick the date you're allowed to start training."); return; }
    if (!(w > 30 && w < 250)) { setErr("Enter your current weight in kg, for example 67."); return; }
    const k = parseInt(kcal, 10);
    updateProfile({ setupDone: true, surgeryDate: surgery || null, clearance, holdKg: Math.round(w * 10) / 10, mt, kcalStart: k > 1000 && k < 6000 ? k : null });
  }

  return <div className="center"><form className="card" onSubmit={save}>
    <div className="head"><span className="eyebrow">Set up</span><h1>Your starting point</h1>
      <p className="muted small">This builds your phases and targets. You can change everything later under Program.</p></div>
    <label className="field">Surgery date (optional)<input type="date" value={surgery} onChange={e => setSurgery(e.target.value)} /></label>
    <label className="field">Cleared to train from<input type="date" value={clearance} onChange={e => setClearance(e.target.value)} required /></label>
    <label className="field">Current weight, kg<input inputMode="decimal" value={kg} onChange={e => setKg(e.target.value)} placeholder="67" required /></label>
    <label className="field">Usual daily calories (optional)<input inputMode="numeric" value={kcal} onChange={e => setKcal(e.target.value)} placeholder="2500" /></label>
    <div className="toggle"><span><b>Muay Thai is on</b><br /><span className="muted small">Tuesday and Thursday; Thursday's arms day then becomes Muay Thai.</span></span><Switch on={mt} onChange={setMt} label="Muay Thai is on" /></div>
    {err && <p className="error" role="alert">{err}</p>}
    <button className="btn block">Start</button>
  </form></div>;
}
