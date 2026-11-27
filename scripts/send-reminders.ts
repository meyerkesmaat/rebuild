// Scheduled reminder sender. Runs every 15 minutes on GitHub Actions (.github/workflows/reminders.yml).
// For each person with reminders on, it checks what's still open today in their own time zone
// and sends a push notification to their devices. Logs only counts: this repo's Action logs are public.
import { cert, initializeApp } from "firebase-admin/app";
import { FieldPath, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { addDays, monday } from "../src/lib/dates.ts";
import { dayKey } from "../src/lib/program.ts";
import { reminderMessage, REMINDER_ORDER } from "../src/lib/reminders.ts";
import { DEFAULT_PROFILE, DEFAULT_REMINDERS, type BodyEntry, type Ctx, type Profile, type Session, type WeeklyCheckin } from "../src/lib/types.ts";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.log("FIREBASE_SERVICE_ACCOUNT secret is not set; nothing to do."); process.exit(0); }
initializeApp({ credential: cert(JSON.parse(raw)) });
const db = getFirestore(), fcm = getMessaging();
const WINDOW_MIN = 120; // send late reminders up to 2 hours after their time, never later

function localNow(tz: string, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

let users = 0, sent = 0, removed = 0;
const snap = await db.collection("users").get();
for (const u of snap.docs) {
  const profile = { ...DEFAULT_PROFILE, ...(u.data() as Partial<Profile>) };
  const r = { ...DEFAULT_REMINDERS, ...profile.reminders, items: { ...DEFAULT_REMINDERS.items, ...profile.reminders?.items } };
  if (!r.enabled || !profile.setupDone) continue;
  const devices = await u.ref.collection("devices").get();
  if (devices.empty) continue;
  users++;

  const { date, min } = localNow(r.tz);
  const metaRef = u.ref.collection("meta").doc("reminders");
  const sentLog = ((await metaRef.get()).data()?.sent ?? {}) as Record<string, string>;
  const due = REMINDER_ORDER.filter(k => r.items[k].on && sentLog[k] !== date && min >= toMin(r.items[k].time) && min - toMin(r.items[k].time) < WINDOW_MIN);
  if (!due.length) continue;

  const bodySnap = await u.ref.collection("body").where(FieldPath.documentId(), ">=", addDays(date, -60)).get();
  const body: Record<string, BodyEntry> = {}; bodySnap.forEach(d => { body[d.id] = d.data() as BodyEntry; });
  const sid = `s-${date}-${dayKey(profile, date)}`, sDoc = await u.ref.collection("sessions").doc(sid).get();
  const sessions: Record<string, Session> = sDoc.exists ? { [sid]: sDoc.data() as Session } : {};
  const cDoc = await u.ref.collection("checkins").doc(monday(date)).get();
  const checkins: Record<string, WeeklyCheckin> = cDoc.exists ? { [cDoc.id]: cDoc.data() as WeeklyCheckin } : {};
  const ctx: Ctx = { profile, sessions, body, today: date };

  const done: Record<string, string> = {};
  for (const k of due) {
    done[k] = date; // mark as handled even when the condition is already met, so it isn't re-checked all evening
    const msg = reminderMessage(k, ctx, checkins, date);
    if (!msg) continue;
    for (const d of devices.docs) {
      try {
        await fcm.send({ token: d.get("token"), data: { title: msg.title, body: msg.body, url: msg.url, tag: k }, webpush: { headers: { Urgency: "high", TTL: "7200" } } });
        sent++;
      } catch (e) {
        const code = (e as { code?: string }).code ?? "";
        if (code.includes("registration-token-not-registered") || code.includes("invalid-registration-token")) { await d.ref.delete(); removed++; }
        else console.log("send failed:", code || "unknown error");
      }
    }
  }
  await metaRef.set({ sent: { ...sentLog, ...done } }, { merge: true });
}
console.log(`checked ${users} people with reminders on; sent ${sent} notifications; removed ${removed} expired devices`);
