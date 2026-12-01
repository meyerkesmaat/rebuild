// Writes dist/native/version.json for the iPhone app's live updates (see src/lib/updater.ts).
// Usage (CI): node scripts/native-manifest.mjs <version> <zip file name>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const [version, zipName] = process.argv.slice(2);
if (!version || !zipName) { console.error("usage: native-manifest.mjs <version> <zip>"); process.exit(1); }
const nativeApi = Number(/export const NATIVE_API = (\d+)/.exec(readFileSync("src/lib/updater.ts", "utf8"))?.[1]);
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? "meyerkesmaat/rebuild").split("/");
const url = `https://${owner}.github.io/${repo}/native/${zipName}`;
mkdirSync("dist/native", { recursive: true });
writeFileSync("dist/native/version.json", JSON.stringify({ version, nativeApi, url }, null, 2));
console.log(`native bundle ${version} (api ${nativeApi}) → ${url}`);
