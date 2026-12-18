import { useState } from "react";
import { connect, disconnect, foodNeedsReconnect, getConfig, lastError, setConfig, sync, WEB_REDIRECT } from "../lib/googleHealth.ts";
import { useHealth } from "../lib/useHealth.ts";
import { isNative } from "../lib/native.ts";
import { Collapse, haptic } from "./motion.tsx";

/** Program → Fitbit: connect through Google Health, see sync state. iPhone app only. */
export function FitbitCard() {
  const { data, status } = useHealth();
  const cfg = getConfig();
  const [clientId, setClientId] = useState(cfg?.clientId ?? ""), [secret, setSecret] = useState(cfg?.clientSecret ?? "");
  const [adv, setAdv] = useState(!!cfg?.clientSecret), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  if (!isNative()) return null;

  const saveCfg = () => {
    const id = clientId.trim();
    if (!/\.apps\.googleusercontent\.com$/.test(id)) { setMsg("That doesn't look like a Google client ID (it ends in .apps.googleusercontent.com)."); return false; }
    setConfig({ clientId: id, clientSecret: secret.trim() || undefined }); setMsg(""); return true;
  };
  const doConnect = async () => { if (status === "no-config" && !saveCfg()) return; haptic("tap"); setBusy(true); try { await connect(); } catch { setMsg("Couldn't open the Google sign-in."); } finally { setBusy(false); } };
  const doSync = async () => { haptic("tap"); setBusy(true); await sync(true).catch(() => {}); setBusy(false); setMsg(lastError || "Synced."); };
  const ago = data ? Math.max(0, Math.round((Date.now() - data.syncedAt) / 60000)) : null;
  const daysWith = data ? Object.keys(data.days).length : 0;

  return <section className="card">
    <div className="row"><h2>Fitbit</h2>{status === "connected" && <span className="pill ok">Connected</span>}</div>
    {status === "connected" ? <>
      <p className="small muted">{daysWith ? `${daysWith} days of data · synced ${ago === 0 ? "just now" : ago + " min ago"}` : "Connected. Waiting for the first sync."}</p>
      <div className="row start"><button className="btn ghost sm" disabled={busy} onClick={doSync}>{busy ? "Syncing…" : "Sync now"}</button>
        <button className="link mut" onClick={() => { haptic("tap"); disconnect(); setMsg("Disconnected."); }}>Disconnect</button></div>
      {foodNeedsReconnect && <div className="stall"><span className="small"><b>Food log not allowed yet.</b> Add the food permission in Google Cloud (Data Access → googlehealth.nutrition.readonly), then connect again.</span>
        <button className="link" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={doConnect}>Connect again</button></div>}
    </> : <>
      <p className="small muted">Sleep, steps, active calories, resting heart rate, Fitbit scale weigh-ins and your Fitbit food log, through Google Health.</p>
      {status === "no-config" && <label className="field">OAuth client ID (iOS)<input value={clientId} onChange={e => setClientId(e.target.value)} placeholder="1234-abc.apps.googleusercontent.com" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>}
      <button className="btn sm" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={doConnect}>{busy ? "Opening…" : "Connect with Google"}</button>
      {status === "disconnected" && <button className="link mut" style={{ alignSelf: "flex-start" }} onClick={() => { setConfig(null); setClientId(""); }}>Change client ID</button>}
    </>}
    {(lastError || msg) && <p className="small" role="status" style={{ color: lastError ? "var(--warn)" : undefined }}>{lastError || msg}</p>}
    <button className="link mut" style={{ alignSelf: "flex-start" }} aria-expanded={adv} onClick={() => setAdv(!adv)}>Advanced</button>
    <Collapse open={adv}>
      <label className="field">Client secret (only if Google asks for one)<input type="password" value={secret} onChange={e => setSecret(e.target.value)} autoCapitalize="off" autoCorrect="off" /></label>
      <button className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={() => { if (clientId.trim() && saveCfg()) setMsg("Saved on this iPhone only."); }}>Save</button>
      <p className="xs muted">iOS client: no secret needed. Web client: add {WEB_REDIRECT} as redirect URI in Google Cloud. Stored on this iPhone only, never in the code.</p>
    </Collapse>
  </section>;
}
