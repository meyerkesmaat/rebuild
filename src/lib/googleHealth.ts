// Fitbit data through the Google Health API (the successor of the Fitbit Web API, shut down Nov 2026).
// iPhone app only. Sign-in uses Google OAuth in the system browser (Google forbids in-app web views) with PKCE,
// so no secret has to live in this public repo. Tokens stay on this device. API calls go through native HTTP
// (CapacitorHttp) because the API's browser (CORS) support isn't documented.
// Docs: https://developers.google.com/health/setup  ·  /endpoints  ·  /filters  ·  /aggregate-data
import { CapacitorHttp } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { addDays } from "./dates.ts";
import { dateOf, firstNumber, pad, sumNutrition, type Civil } from "./ghParse.ts";

const API = "https://health.googleapis.com/v4/users/me";
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
export const REDIRECT = "nl.meyerkesmaat.rebuild:/oauth2redirect";
/** Web-type clients (with a secret) need an https redirect; this page forwards to the app's URL scheme. */
export const WEB_REDIRECT = "https://meyerkesmaat.github.io/rebuild/oauth.html";
const redirectFor = (c: GhConfig) => (c.clientSecret ? WEB_REDIRECT : REDIRECT);
const SCOPES = [
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly",
  "https://www.googleapis.com/auth/googlehealth.nutrition.readonly"
];
const K = { cfg: "rebuild-gh-config", tok: "rebuild-gh-tokens", data: "rebuild-gh-data", pending: "rebuild-gh-pending" };

export interface GhConfig { clientId: string; clientSecret?: string }
interface Tokens { access: string; refresh?: string; expiresAt: number }
export type { GhDay, GhData } from "./ghParse.ts";
import type { GhDay, GhData } from "./ghParse.ts";
export type GhStatus = "no-config" | "disconnected" | "connected";

const read = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

// ---- tiny store so screens re-render when data arrives ----
let listeners: (() => void)[] = [];
let version = 0;
const emit = () => { version++; listeners.forEach(f => f()); };
export const subscribe = (f: () => void) => { listeners.push(f); return () => { listeners = listeners.filter(x => x !== f); }; };
export const snapshotVersion = () => version;

export const getConfig = () => read<GhConfig>(K.cfg);
export const setConfig = (c: GhConfig | null) => { write(K.cfg, c); emit(); };
export const getData = () => read<GhData>(K.data);
export function status(): GhStatus { if (!getConfig()?.clientId) return "no-config"; return read<Tokens>(K.tok)?.refresh ? "connected" : "disconnected"; }
export let lastError = "";
/** Set when food logs can't be read because the sign-in predates the food permission: connect again to fix. */
export let foodNeedsReconnect = false;

// ---- PKCE sign-in ----
const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomString = (n = 48) => b64url(crypto.getRandomValues(new Uint8Array(n)));

export async function connect() {
  const cfg = getConfig(); if (!cfg?.clientId) throw new Error("no-config");
  const verifier = randomString(48), state = randomString(16);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  write(K.pending, { verifier, state, redirect: redirectFor(cfg) });
  const q = new URLSearchParams({
    client_id: cfg.clientId, redirect_uri: redirectFor(cfg), response_type: "code", scope: SCOPES.join(" "),
    code_challenge: challenge, code_challenge_method: "S256", access_type: "offline", prompt: "consent", state
  });
  await Browser.open({ url: `${AUTH}?${q}`, presentationStyle: "popover" });
}

const form = (o: Record<string, string | undefined>) => Object.entries(o).filter(([, v]) => v != null && v !== "").map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`).join("&");

async function tokenRequest(body: Record<string, string | undefined>) {
  const res = await CapacitorHttp.post({ url: TOKEN, headers: { "Content-Type": "application/x-www-form-urlencoded" }, data: form(body) });
  const d = (typeof res.data === "string" ? JSON.parse(res.data) : res.data) as Record<string, unknown>;
  if (res.status >= 400) throw new Error(String(d.error_description || d.error || `HTTP ${res.status}`));
  return d as { access_token: string; refresh_token?: string; expires_in: number };
}

/** Called when the system browser hands the sign-in result back to the app. */
export async function handleRedirect(url: string): Promise<string | null> {
  if (!url.startsWith(REDIRECT)) return null;
  Browser.close().catch(() => {});
  const p = new URL(url.replace(REDIRECT, "https://x/cb")).searchParams;
  const pending = read<{ verifier: string; state: string; redirect?: string }>(K.pending); write(K.pending, null);
  const cfg = getConfig();
  if (p.get("error")) return lastError = p.get("error") === "access_denied" ? "You cancelled the Google sign-in." : `Google said: ${p.get("error")}`;
  if (!pending || !cfg || p.get("state") !== pending.state || !p.get("code")) return lastError = "The sign-in reply didn't match. Try connecting again.";
  try {
    const t = await tokenRequest({ code: p.get("code")!, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: pending.redirect ?? REDIRECT, grant_type: "authorization_code", code_verifier: pending.verifier });
    write(K.tok, { access: t.access_token, refresh: t.refresh_token, expiresAt: Date.now() + (t.expires_in - 60) * 1000 } satisfies Tokens);
    lastError = "";
    await api("GET", "/identity"); // fails with ACCOUNT_NOT_LINKED if the Google Health app was never linked
    emit(); sync(true).catch(() => {});
    return "";
  } catch (e) { lastError = explain(e); emit(); return lastError; }
}

function explain(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes("ACCOUNT_NOT_LINKED")) return "Open the Google Health (Fitbit) app once and link it to this Google account, then connect again.";
  if (m.includes("client_secret")) return "Google wants a client secret for this login type. Add it under Advanced, or use an iOS client ID.";
  if (m.includes("invalid_grant")) return "Your Google sign-in expired. Connect again.";
  if (m.includes("redirect_uri")) return "Google rejected the redirect. Check that the OAuth client is an iOS client with bundle ID nl.meyerkesmaat.rebuild.";
  return m.length > 140 ? m.slice(0, 140) + "…" : m;
}

export function disconnect() { write(K.tok, null); write(K.data, null); lastError = ""; emit(); }

async function accessToken(): Promise<string> {
  const t = read<Tokens>(K.tok), cfg = getConfig();
  if (!t || !cfg) throw new Error("not connected");
  if (Date.now() < t.expiresAt) return t.access;
  if (!t.refresh) throw new Error("invalid_grant");
  try {
    const n = await tokenRequest({ client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: t.refresh, grant_type: "refresh_token" });
    const next: Tokens = { access: n.access_token, refresh: n.refresh_token ?? t.refresh, expiresAt: Date.now() + (n.expires_in - 60) * 1000 };
    write(K.tok, next); return next.access;
  } catch (e) { if (String(e).includes("invalid_grant")) write(K.tok, null); throw e; }
}

async function api(method: "GET" | "POST", path: string, body?: unknown) {
  const res = await CapacitorHttp.request({ method, url: API + path, headers: { Authorization: `Bearer ${await accessToken()}`, Accept: "application/json", "Content-Type": "application/json" }, data: body });
  const d = typeof res.data === "string" && res.data ? JSON.parse(res.data) : res.data;
  if (res.status >= 400) throw new Error(JSON.stringify(d?.error ?? d ?? res.status));
  return d as Record<string, unknown>;
}

// ---- reading data ----
const civilRange = (from: string, toExclusive: string) => {
  const part = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return { date: { year: y, month: m, day: dd }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } }; };
  return { range: { start: part(from), end: part(toExclusive) }, windowSizeDays: 1 };
};
async function listAll(dataType: string, filter: string, pageSize: number, maxPages = 4) {
  const out: Record<string, unknown>[] = []; let token = "";
  for (let i = 0; i < maxPages; i++) {
    const q = `?page_size=${pageSize}${filter ? `&filter=${encodeURIComponent(filter)}` : ""}${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`;
    const d = await api("GET", `/dataTypes/${dataType}/dataPoints${q}`);
    out.push(...((d.dataPoints as Record<string, unknown>[]) ?? []));
    token = (d.nextPageToken as string) ?? ""; if (!token) break;
  }
  return out;
}

let syncing: Promise<GhData | null> | null = null;
/** Fetches the last 14 days. Each data type is fetched on its own, so one missing permission doesn't block the rest. */
export function sync(force = false): Promise<GhData | null> {
  if (status() !== "connected") return Promise.resolve(null);
  const prev = getData();
  if (!force && prev && Date.now() - prev.syncedAt < 20 * 60_000) return Promise.resolve(prev);
  if (syncing) return syncing;
  syncing = (async () => {
    const today = new Date(); const t = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const from = addDays(t, -13), tomorrow = addDays(t, 1);
    const days: Record<string, GhDay> = {}; const day = (d: string) => (days[d] ??= {});
    const errors: string[] = [];
    const tryIt = async (f: () => Promise<void>) => { try { await f(); } catch (e) { errors.push(explain(e)); } };
    await tryIt(async () => {
      const d = await api("POST", "/dataTypes/steps/dataPoints:dailyRollUp", civilRange(from, tomorrow));
      for (const p of (d.rollupDataPoints as Record<string, unknown>[]) ?? []) { const k = dateOf(p.civilStartTime as Civil); const n = firstNumber(p.steps); if (k && n != null) day(k).steps = Math.round(n); }
    });
    await tryIt(async () => {
      const d = await api("POST", "/dataTypes/active-energy-burned/dataPoints:dailyRollUp", civilRange(from, tomorrow));
      for (const p of (d.rollupDataPoints as Record<string, unknown>[]) ?? []) { const k = dateOf(p.civilStartTime as Civil); const n = firstNumber(p.activeEnergyBurned); if (k && n != null) day(k).kcal = Math.round(n); }
    });
    await tryIt(async () => {
      for (const p of await listAll("sleep", `sleep.interval.civil_end_time >= "${from}"`, 25)) {
        const s = p.sleep as { interval?: { civilEndTime?: Civil; endTime?: string }; summary?: { minutesAsleep?: string } } | undefined;
        const k = dateOf(s?.interval?.civilEndTime) ?? s?.interval?.endTime?.slice(0, 10); const m = Number(s?.summary?.minutesAsleep);
        if (k && m > 0) day(k).sleepMin = (day(k).sleepMin ?? 0) + m; // naps add up
      }
    });
    await tryIt(async () => {
      for (const p of await listAll("daily-resting-heart-rate", `daily_resting_heart_rate.date >= "${from}"`, 100)) {
        const r = p.dailyRestingHeartRate as { date?: Civil; beatsPerMinute?: string } | undefined;
        const k = dateOf(r?.date); const b = Number(r?.beatsPerMinute); if (k && b > 0) day(k).rhr = b;
      }
    });
    await tryIt(async () => {
      for (const p of await listAll("weight", `weight.sample_time.physical_time >= "${from}T00:00:00Z"`, 100)) {
        const w = p.weight as { weightGrams?: number | string; sampleTime?: { civilTime?: Civil; physicalTime?: string } } | undefined;
        const k = dateOf(w?.sampleTime?.civilTime) ?? w?.sampleTime?.physicalTime?.slice(0, 10); const g = Number(w?.weightGrams);
        if (k && g > 0 && day(k).weightKg == null) day(k).weightKg = Math.round(g / 100) / 10; // first reading of the day
      }
    });
    // Food you log in the Fitbit app. The filter field for nutrition logs isn't documented, so try civil time,
    // then physical time, then an unfiltered list.
    try {
      let pts: Record<string, unknown>[] | null = null;
      for (const f of [`nutrition_log.interval.civil_start_time >= "${from}"`, `nutrition_log.interval.start_time >= "${from}T00:00:00Z"`, ""]) {
        try { pts = f ? await listAll("nutrition-log", f, 100, 6) : await listAll("nutrition-log", "", 100, 8); break; }
        catch (e) { if (String(e).includes("MISSING_OAUTH_SCOPE") || String(e).includes("PERMISSION_DENIED") || String(e).includes("insufficient")) throw e; }
      }
      foodNeedsReconnect = false;
      for (const [d, v] of Object.entries(sumNutrition(pts ?? [], from))) if (v.kcal > 0) { day(d).foodKcal = v.kcal; if (v.protein > 0) day(d).protein = v.protein; }
    } catch (e) { foodNeedsReconnect = /MISSING_OAUTH_SCOPE|PERMISSION_DENIED|insufficient/i.test(String(e)); if (!foodNeedsReconnect) errors.push(explain(e)); }
    const got = Object.keys(days).length > 0;
    lastError = got ? "" : errors[0] ?? "";
    if (errors.some(e => e.includes("expired"))) lastError = "Your Google sign-in expired. Connect again.";
    const data: GhData = { days: got ? days : prev?.days ?? {}, syncedAt: Date.now() };
    if (got) write(K.data, data);
    emit();
    return data;
  })().finally(() => { syncing = null; });
  return syncing;
}

export { fmtSleep, rhrDelta, sleepScore } from "./ghParse.ts";
