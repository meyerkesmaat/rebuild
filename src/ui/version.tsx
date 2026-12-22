import { useEffect, useState, useSyncExternalStore } from "react";
import { applyUpdate, checkForUpdate, NATIVE_API, subscribeUpdate, updateInfo } from "../lib/updater.ts";
import { statusText } from "../lib/version.ts";
import { BUILD_DATE, isNative } from "../lib/native.ts";
import { fmt } from "../lib/dates.ts";
import { haptic } from "./motion.tsx";

/** Settings → Version: one row with the version and a button; a second line only when there's something to tell. */
export function VersionCard() {
  const info = useSyncExternalStore(subscribeUpdate, updateInfo), native = isNative();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (info.state === "unknown") checkForUpdate().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dev = info.running === "dev", local = dev && !native; // a development build in the browser has no real version to compare
  const check = async () => { haptic("tap"); setBusy(true); await checkForUpdate().catch(() => {}); setBusy(false); };
  const quiet = local || info.state === "current" || info.state === "unknown";
  return <section className="card">
    <div className="row" style={{ flexWrap: "nowrap" }}>
      <span style={{ minWidth: 0 }}><b>Version {dev ? "dev" : info.running}</b>{!local && info.state === "current" && <span className="muted"> · up to date</span>}<br />
        <span className="xs muted">{native ? `iPhone app ${NATIVE_API} · ` : ""}built {fmt(BUILD_DATE, { day: "numeric", month: "short" })}</span></span>
      {info.state === "ready" && !local ? <button className="btn sm" onClick={() => { haptic("success"); applyUpdate().catch(() => {}); }}>{native ? "Restart now" : "Reload"}</button>
        : <button className="btn ghost sm" disabled={busy || info.state === "checking"} onClick={check}>{busy || info.state === "checking" ? "Checking…" : "Check"}</button>}
    </div>
    {!quiet && info.state !== "checking" && <p className="small" role="status" style={{ color: info.state === "failed" || info.state === "needs-app" ? "var(--warn)" : undefined }}>{statusText(info.state, info.latest, native, info.needsApi, info.error)}</p>}
  </section>;
}
