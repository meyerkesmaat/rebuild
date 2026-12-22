import { useEffect, useState, useSyncExternalStore } from "react";
import { applyUpdate, checkForUpdate, NATIVE_API, subscribeUpdate, updateInfo } from "../lib/updater.ts";
import { statusText } from "../lib/version.ts";
import { BUILD_DATE, isNative } from "../lib/native.ts";
import { fmt } from "../lib/dates.ts";
import { haptic } from "./motion.tsx";

/** Program → Version: which version is running, whether there's a newer one, and a button to get it. */
export function VersionCard() {
  const info = useSyncExternalStore(subscribeUpdate, updateInfo), native = isNative();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (info.state === "unknown") checkForUpdate().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dev = info.running === "dev", local = dev && !native; // a development build in the browser has no real version to compare
  const check = async () => { haptic("tap"); setBusy(true); await checkForUpdate().catch(() => {}); setBusy(false); };
  return <section className="card">
    <div className="row"><h2>Version</h2>{!local && info.state === "current" && <span className="pill ok">up to date</span>}{!local && info.state === "ready" && <span className="pill up">update ready</span>}{!local && info.state === "failed" && <span className="pill bad">update failed</span>}{!local && info.state === "needs-app" && <span className="pill warn">new app needed</span>}</div>
    <div className="stats">
      <div className="stat"><b>{dev ? "dev" : info.running}</b><span>version</span></div>
      <div className="stat"><b>{native ? NATIVE_API : "web"}</b><span>{native ? "iPhone app" : "browser"}</span></div>
      <div className="stat"><b>{fmt(BUILD_DATE, { day: "numeric", month: "short" })}</b><span>built</span></div>
    </div>
    <p className="small muted" role="status">{local ? "Development build." : statusText(info.state, info.latest, native, info.needsApi, info.error)}</p>
    <div className="row start">
      {info.state === "ready" && !local && <button className="btn sm" onClick={() => { haptic("success"); applyUpdate().catch(() => {}); }}>{native ? "Restart now" : "Reload"}</button>}
      <button className="btn ghost sm" disabled={busy || info.state === "checking"} onClick={check}>{busy || info.state === "checking" ? "Checking…" : "Check for updates"}</button>
    </div>
    <p className="xs muted">The version goes up by one with every update. The iPhone app number only changes when a new .ipa is needed.</p>
  </section>;
}
