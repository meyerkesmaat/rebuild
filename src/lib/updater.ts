// Live updates for the iPhone app: the app ships with a bundled copy of the web app (works offline) and checks
// GitHub Pages for a newer bundle at startup. A newer one is downloaded and applied the next time the app restarts.
// Only bundles built for the same NATIVE_API are applied, so a web update never needs a plugin the app doesn't have.
import { CapacitorUpdater } from "@capgo/capacitor-updater";
import { BUNDLE_VERSION } from "./native.ts";

/** Bump this whenever native plugins or iOS settings change; then build and install a new app on the Mac. */
export const NATIVE_API = 4; // 2: Browser plugin + URL scheme for Google sign-in, bounce. 3: bounce area follows the theme color. 4: lock-screen rest timer (Live Activity plugin + widget extension)
export const UPDATE_MANIFEST = "https://meyerkesmaat.github.io/rebuild/native/version.json";

interface Manifest { version: string; url: string; nativeApi: number }

export async function initUpdater() {
  try { await CapacitorUpdater.notifyAppReady(); } catch { /* first run */ }
  try {
    const res = await fetch(UPDATE_MANIFEST, { cache: "no-store" });
    if (!res.ok) return;
    const m = (await res.json()) as Manifest;
    if (m.nativeApi !== NATIVE_API) return;
    const cur = await CapacitorUpdater.current();
    const running = cur.bundle.version === "builtin" ? BUNDLE_VERSION : cur.bundle.version;
    if (running === m.version) return;
    const { bundles } = await CapacitorUpdater.list();
    const have = bundles.find(b => b.version === m.version && b.status === "success");
    const bundle = have ?? await CapacitorUpdater.download({ url: m.url, version: m.version });
    await CapacitorUpdater.next({ id: bundle.id });
  } catch { /* offline or no update: keep the current version */ }
}
