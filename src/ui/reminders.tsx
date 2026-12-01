import { useEffect, useState } from "react";
import { useStore } from "../lib/store.tsx";
import { disablePush, enablePush, pushState, testNotification, type PushState } from "../lib/push.ts";
import { REMINDER_INFO, REMINDER_ORDER } from "../lib/reminders.ts";
import { DEFAULT_REMINDERS, type ReminderKey, type Reminders } from "../lib/types.ts";
import { Switch } from "./common.tsx";
import { haptic } from "./motion.tsx";
import { isNative } from "../lib/native.ts";
import { enableLocalReminders, localReminderState, setLocalRemindersOn, syncLocalReminders, testLocalNotification } from "../lib/localReminders.ts";

const STATE_TEXT: Record<PushState, string> = {
  unsupported: "This browser can't show notifications. On Android use Chrome; on iPhone add the app to your home screen first.",
  "install-first": "On iPhone, reminders only work from the home-screen app. Tap Share → Add to Home Screen, open it from there, then turn reminders on.",
  "no-key": "Notifications aren't set up in Firebase yet (the web push key is missing).",
  denied: "Notifications are blocked for this app. Allow them in your phone's settings (Settings → Notifications), then come back.",
  off: "Only sent when something is still open.",
  on: ""
};

export function RemindersCard() {
  const st = useStore();
  const r: Reminders = { ...DEFAULT_REMINDERS, ...st.profile.reminders, items: { ...DEFAULT_REMINDERS.items, ...st.profile.reminders?.items } };
  const [state, setState] = useState<PushState | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const native = isNative();
  useEffect(() => { (native ? localReminderState() : pushState()).then(setState); }, [native]);
  const uid = st.user?.uid;
  const save = (next: Reminders) => st.updateProfile({ reminders: next });
  const setItem = (k: ReminderKey, patch: Partial<{ on: boolean; time: string }>) => save({ ...r, items: { ...r.items, [k]: { ...r.items[k], ...patch } } });
  const test = () => (native ? testLocalNotification() : testNotification());

  async function turnOn() {
    if (!uid) return; setBusy(true); setMsg("");
    try {
      const s = native ? await enableLocalReminders() : await enablePush(uid); setState(s);
      if (s === "on") { save({ ...r, enabled: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || r.tz }); await test(); haptic("success"); setMsg("On. Test sent."); }
    } catch { setMsg("Turning on reminders didn't work. Try again."); }
    finally { setBusy(false); }
  }
  async function turnOff() {
    if (!uid) return; setBusy(true);
    if (native) { setLocalRemindersOn(false); await syncLocalReminders(st.ctx, st.checkins).catch(() => {}); } else await disablePush(uid);
    setState("off"); setBusy(false); setMsg("Reminders are off on this device.");
  }

  if (!state) return null;
  const on = state === "on" && r.enabled;
  return <section className="card">
    <div className="row"><h2>Reminders</h2>{on && <span className="pill ok">On</span>}</div>
    {STATE_TEXT[on ? "on" : state === "on" ? "off" : state] && <p className="small muted">{STATE_TEXT[on ? "on" : state === "on" ? "off" : state]}</p>}
    {(state === "off" || (state === "on" && !r.enabled)) && <button className="btn sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={turnOn}>{busy ? "Turning on…" : "Turn on reminders"}</button>}
    {on && <>
      {REMINDER_ORDER.map(k => <div className="toggle" key={k}>
        <span style={{ minWidth: 0 }}><b className="small">{REMINDER_INFO[k].label}</b>{k === "checkin" && <span className="muted xs"> · Mon</span>}</span>
        <span className="row" style={{ flexWrap: "nowrap", gap: 8 }}>
          <input type="time" className="num" style={{ width: 92, opacity: r.items[k].on ? 1 : 0.4 }} value={r.items[k].time} disabled={!r.items[k].on} aria-label={`${REMINDER_INFO[k].label} time`}
            onChange={e => e.target.value && setItem(k, { time: e.target.value })} />
          <Switch on={r.items[k].on} onChange={v => setItem(k, { on: v })} label={REMINDER_INFO[k].label} />
        </span>
      </div>)}
      <p className="xs muted">{native ? "On time, scheduled on this iPhone." : "Within ~15 min of the set time."}</p>
      <div className="row start"><button className="btn ghost sm" onClick={() => test().then(() => setMsg("Test sent."))}>Send test</button>
        <button className="link mut" disabled={busy} onClick={turnOff}>Turn off on this device</button></div>
    </>}
    {msg && <p className="small" role="status">{msg}</p>}
  </section>;
}
