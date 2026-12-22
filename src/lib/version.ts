// Pure version logic (no native imports, so it can be tested in Node).
export interface Manifest { version: string; url: string; nativeApi: number }
export type UpdateState = "unknown" | "checking" | "current" | "ready" | "needs-app" | "offline";

/** What the server's newest version means for the version that's running on an iPhone app with this NATIVE_API. */
export function judge(running: string, nativeApi: number, m: Manifest): { state: UpdateState; latest: string; needsApi?: number } {
  if (m.nativeApi > nativeApi) return { state: "needs-app", latest: m.version, needsApi: m.nativeApi };
  if (m.nativeApi < nativeApi) return { state: "current", latest: running }; // the app is newer than the server (just installed, deploy pending)
  return { state: running === m.version ? "current" : "ready", latest: m.version };
}

/** One line for Program → Version. */
export function statusText(state: UpdateState, latest: string | undefined, native: boolean, needsApi?: number): string {
  switch (state) {
    case "checking": return "Checking for updates…";
    case "current": return "Up to date.";
    case "ready": return native ? `Version ${latest} is downloaded. Restart to use it.` : `Version ${latest} is available. Reload to use it.`;
    case "needs-app": return `Version ${latest} needs iPhone app ${needsApi}. Build and install a new .ipa on the Mac.`;
    case "offline": return "Couldn't check for updates. Try again when you're online.";
    default: return "";
  }
}
