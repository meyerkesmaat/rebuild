import { useState, type ReactNode } from "react";
import type { Nav } from "../App.tsx";
import { useStore } from "../lib/store.tsx";
import { useHealth } from "../lib/useHealth.ts";
import { addDays, fmt } from "../lib/dates.ts";
import { dayDef, dayKey } from "../lib/program.ts";
import { todayState, type TodayKey } from "../lib/todo.ts";
import { currentKcalTarget, kcalForDay } from "../lib/energy.ts";
import { checkinDue } from "../lib/checkin.ts";
import { CheckinCard, FoodForm, ThaiLog } from "./cards.tsx";
import { RestDayCard } from "./home.tsx";
import { NumPad } from "./numpad.tsx";
import { Collapse, haptic } from "./motion.tsx";
import { clean } from "./common.tsx";

interface Row { key: TodayKey; done: boolean; label: ReactNode; action?: string; primary?: boolean; onAct?: () => void; panel?: ReactNode }

/**
 * Home's Today list: everything for today, each said once, each with its own action.
 * A row either does its thing directly (weigh in opens the number pad, the workout opens the workout)
 * or opens a small panel right under it (food, check-in, Muay Thai, rest-day mobility).
 */
export function TodayCard({ nav }: { nav: Nav }) {
  const st = useStore(), { data: gh } = useHealth();
  const { profile, body, sessions, today } = st;
  const [open, setOpen] = useState<TodayKey | null>(null), [pad, setPad] = useState(false), [err, setErr] = useState("");
  const e = body[today] || { date: today }, dk = dayKey(profile, today), day = dayDef(profile, dk);
  const s = sessions[`s-${today}-${dk}`];
  const kTarget = kcalForDay(profile, today, currentKcalTarget(profile, body, today, sessions), gh, body);
  const toggle = (k: TodayKey) => { haptic("tick"); setOpen(open === k ? null : k); };
  const saveW = (raw: string) => {
    const v = parseFloat(clean(raw));
    if (!(v > 30 && v < 250)) { setErr("Enter your weight in kg, for example 67.2."); return; }
    haptic("success"); setErr(""); st.updateBody(today, x => ({ ...x, w: Math.round(v * 10) / 10 }), 100);
  };

  const state = todayState(st.ctx, today, checkinDue(st.ctx, st.checkins)), yd = addDays(today, -1);
  const dn = state.sets.done, tot = state.sets.total;
  const thaiLabel = (v: string | undefined, idle: string) => (v ? <>Muay Thai · <b>{v === "skip" ? "skipped" : v}</b></> : idle);
  const view: Record<TodayKey, () => Omit<Row, "key" | "done">> = {
    w: () => (e.w ? { label: <>Weigh-in · <b>{(+e.w).toFixed(1)} kg</b></>, action: "Change", onAct: () => setPad(true) } : { label: "Weigh in", action: "Enter kg", onAct: () => setPad(true) }),
    recovery: () => ({ label: <>Recovery day · training starts {fmt(profile.clearance, { day: "numeric", month: "short" })}</> }),
    ex: () => ({ label: <>{day.name} · <b>{dn} of {tot} sets</b></>, action: s?.finishedAt ? "View" : dn ? "Continue" : "Start", primary: !s?.finishedAt, onAct: () => nav.go("workout", today) }),
    rest: () => ({ label: dk === "moved" ? "Workout moved · rest today" : dk === "skipped" ? "Workout skipped · rest today" : "Rest day", action: "Mobility", onAct: () => toggle("rest"), panel: <RestDayCard title="" text="" bare /> }),
    thai: () => ({ label: thaiLabel(e.thai, dk === "mt" ? "Muay Thai today" : "Muay Thai tonight"), action: e.thai ? "Change" : "Log", onAct: () => toggle("thai"), panel: <ThaiLog date={today} bare /> }),
    thaiy: () => ({ label: "Muay Thai last night", action: "Log", onAct: () => toggle("thaiy"), panel: <ThaiLog date={yd} bare /> }),
    arms: () => ({ label: "Free day · lift instead?", action: "Do Arms", onAct: () => { haptic("tap"); st.updateProfile({ overrides: { ...profile.overrides, [today]: "arms" } }); } }),
    food: () => ({ label: <>Food · <b>{(e.kcal || 0).toLocaleString("en-GB")}</b>{kTarget ? ` of ${kTarget.toLocaleString("en-GB")} kcal` : " kcal"}{e.p ? <> · {e.p} g protein</> : null}</>, action: e.kcal ? "Edit" : "Log", onAct: () => toggle("food"), panel: <FoodForm date={today} /> }),
    checkin: () => ({ label: "Weekly check-in", action: "Review", onAct: () => toggle("checkin"), panel: <CheckinCard bare /> })
  };
  const rows: Row[] = state.rows.map(r => ({ key: r.key, done: r.done, ...view[r.key]() }));
  const sorted = [...rows].sort((x, y) => Number(x.done) - Number(y.done)), left = state.open;
  return <section className="card today" aria-label="Today">
    <div className="row"><h2>Today</h2><span className={"pill" + (left ? "" : " ok")}>{left ? `${left} to do` : "All done"}</span></div>
    {sorted.map(r => <div key={r.key} className={"trow" + (r.done ? " done" : "")}>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <span className="tlabel"><i className="tdot" aria-hidden="true">{r.done ? "✓" : ""}</i><span>{r.label}</span></span>
        {r.action && <button className={"btn sm" + (r.primary ? "" : " ghost")} aria-expanded={r.panel ? open === r.key : undefined} onClick={r.onAct}>{r.panel && open === r.key ? "Close" : r.action}</button>}
      </div>
      {r.key === "w" && err && <p className="small" role="alert" style={{ color: "var(--warn)" }}>{err}</p>}
      {r.panel && <Collapse open={open === r.key}><div className="tpanel">{r.panel}</div></Collapse>}
    </div>)}
    {pad && <NumPad title="Bodyweight" unit="kg" decimal value={e.w ? String(e.w) : ""} placeholder="kg" onDone={v => { setPad(false); if (v) saveW(v); }} onClose={() => setPad(false)} />}
  </section>;
}
