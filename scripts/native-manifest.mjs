// Writes dist/native/version.json for the iPhone app's live updates (see src/lib/updater.ts).
// Usage (CI): node scripts/native-manifest.mjs <version> <zip file name>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";

const [version, zipName] = process.argv.slice(2);
if (!version || !zipName) { console.error("usage: native-manifest.mjs <version> <zip>"); process.exit(1); }
const nativeApi = Number(/export const NATIVE_API = (\d+)/.exec(readFileSync("src/lib/updater.ts", "utf8"))?.[1]);
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? "meyerkesmaat/rebuild").split("/");
const url = `https://${owner}.github.io/${repo}/native/${zipName}`;
mkdirSync("dist/native", { recursive: true });
// The update plugin refuses a download without the zip's SHA-256 checksum, and verifies the file against it.
const checksum = createHash("sha256").update(readFileSync("dist/native/" + zipName)).digest("hex");
writeFileSync("dist/native/version.json", JSON.stringify({ version, nativeApi, url, checksum }, null, 2));
console.log(`native bundle ${version} (api ${nativeApi}, sha256 ${checksum.slice(0, 12)}…) → ${url}`);
