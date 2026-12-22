// Live updates for the iPhone app: the app ships with a bundled copy of the web app (works offline) and checks
// GitHub Pages for a newer bundle at startup. A newer one is downloaded and applied the next time the app restarts
// (or right away from Program → Version). Only bundles built for the same NATIVE_API are applied, so a web update
// never needs a plugin the app doesn't have.
import { CapacitorUpdater } from "@capgo/capacitor-updater";
import { BUNDLE_VERSION, isNative } from "./native.ts";
import { judge, type Manifest, type UpdateState } from "./version.ts";

/** Bump this whenever native plugins or iOS settings change; then build and install a new app on the Mac. */
export const NATIVE_API = 4; // 2: Browser plugin + URL scheme for Google sign-in, bounce. 3: bounce area follows the theme color. 4: lock-screen rest timer (Live Activity plugin + widget extension)
export const UPDATE_MANIFEST = "https://meyerkesmaat.github.io/rebuild/native/version.json";

/** What Program → Version shows. */
export interface UpdateInfo {
  /** The version running right now, e.g. "18" ("dev" on a development build). */
  running: string;
  /** The newest version on the server, once checked. */
  latest?: string;
  /** current: up to date · ready: downloaded, applies on restart · needs-app: needs a newer iPhone app (.ipa) · offline: couldn't check */
  state: UpdateState;
  /** For needs-app: the iPhone app version the newest update requires. */
  needsApi?: number;
  /** For failed: what went wrong while downloading or installing the update. */
  error?: string;
}
let info: UpdateInfo = { running: BUNDLE_VERSION, state: "unknown" };
let readyId: string | null = null;
let listeners: (() => void)[] = [];
const set = (patch: Partial<UpdateInfo>) => { info = { ...info, ...patch }; listeners.forEach(f => f()); };
export const subscribeUpdate = (f: () => void) => { listeners.push(f); return () => { listeners = listeners.filter(x => x !== f); }; };
export const updateInfo = () => info;

/** Checks the server. In the iPhone app a newer bundle is downloaded and queued for the next start. */
export async function checkForUpdate(): Promise<UpdateInfo> {
  set({ state: "checking", error: undefined });
  let m: Manifest;
  try {
    const res = await fetch(UPDATE_MANIFEST, { cache: "no-store" });
    if (!res.ok) throw new Error("http " + res.status);
    m = (await res.json()) as Manifest;
  } catch { set({ state: "offline" }); return info; }
  try {
    let running = BUNDLE_VERSION;
    if (isNative()) { const cur = await CapacitorUpdater.current(); running = cur.bundle.version === "builtin" ? BUNDLE_VERSION : cur.bundle.version; }
    // On the web there's no app shell to match: any other version on the server is simply newer.
    const j = isNative() ? judge(running, NATIVE_API, m) : judge(running, m.nativeApi, m);
    if (j.state === "ready" && isNative()) {
      const { bundles } = await CapacitorUpdater.list();
      const have = bundles.find(b => b.version === m.version && b.status === "success");
      // The plugin rejects a download without the zip's checksum (and checks the file against it).
      if (!have && !m.checksum) throw new Error("the update has no checksum");
      const bundle = have ?? await CapacitorUpdater.download({ url: m.url, version: m.version, checksum: m.checksum });
      await CapacitorUpdater.next({ id: bundle.id });
      readyId = bundle.id;
    }
    set({ running, ...j });
  } catch (e) {
    // Never fail silently: an update that can't be installed is shown under Program → Version.
    const msg = e instanceof Error ? e.message : String(e);
    set({ state: "failed", latest: m.version, error: msg.length > 120 ? msg.slice(0, 120) + "…" : msg });
  }
  return info;
}

/** Switch to the downloaded version now (the app reloads). On the web: reload the page. */
export async function applyUpdate() {
  if (!isNative()) { location.reload(); return; }
  if (readyId) await CapacitorUpdater.set({ id: readyId });
}

export async function initUpdater() {
  try { await CapacitorUpdater.notifyAppReady(); } catch { /* first run */ }
  await checkForUpdate();
}
