// iPhone app reminders: scheduled on the phone itself (exact time, works offline), no server needed.
// Today's reminders are only scheduled if that thing is still open; they're rescheduled whenever your data changes,
// so logging your weight cancels the weigh-in reminder. Future days are scheduled in advance in case the app isn't opened.
import { LocalNotifications } from "@capacitor/local-notifications";
import { addDays, wdIdx } from "./dates.ts";
import { dayDef, dayKey } from "./program.ts";
import { reminderMessage, REMINDER_ORDER } from "./reminders.ts";
import { DEFAULT_REMINDERS, type Ctx, type ReminderKey, type WeeklyCheckin } from "./types.ts";

const DAYS_AHEAD = 7;
const FLAG = "rebuild-native-reminders";
export const localRemindersOn = () => { try { return localStorage.getItem(FLAG) === "on"; } catch { return false; } };
export const setLocalRemindersOn = (on: boolean) => { try { localStorage.setItem(FLAG, on ? "on" : "off"); } catch { /* ignore */ } };

export async function localReminderState(): Promise<"on" | "off" | "denied"> {
  const p = await LocalNotifications.checkPermissions();
  if (p.display === "denied") return "denied";
  return p.display === "granted" && localRemindersOn() ? "on" : "off";
}
export async function enableLocalReminders(): Promise<"on" | "off" | "denied"> {
  const p = await LocalNotifications.requestPermissions();
  if (p.display !== "granted") return p.display === "denied" ? "denied" : "off";
  setLocalRemindersOn(true);
  return "on";
}
const idFor = (date: string, k: ReminderKey) => Number(date.replace(/-/g, "")) * 10 + REMINDER_ORDER.indexOf(k);
const at = (date: string, time: string) => { const [y, m, d] = date.split("-").map(Number), [h, mi] = time.split(":").map(Number); return new Date(y, m - 1, d, h, mi, 0); };

/** Generic messages for future days, where we can't know yet whether you'll have done it. */
function futureMessage(k: ReminderKey, ctx: Ctx, date: string) {
  switch (k) {
    case "weigh": return { title: "Morning weigh-in", body: "Step on the scale before you eat or drink.", url: "#home" };
    case "streak": return null; // depends on that morning; only scheduled for today
    case "food": return { title: "Log today's food", body: "Calories and protein keep your target accurate.", url: "#home" };
    case "checkin": return wdIdx(date) === 0 ? { title: "Weekly check-in", body: "Review last week and set your calories.", url: "#home" } : null;
    case "workout": {
      const dk = dayKey(ctx.profile, date), day = dayDef(ctx.profile, dk);
      if (!day || day.optional || !ctx.profile.clearance || date < ctx.profile.clearance) return null;
      return { title: `${day.name} day`, body: `${day.focus}. Time to train?`, url: "#workout" };
    }
  }
}

export async function syncLocalReminders(ctx: Ctx, checkins: Record<string, WeeklyCheckin>) {
  const pending = await LocalNotifications.getPending();
  const ours = pending.notifications.filter(n => n.id >= 200000000 && n.id < 400000000);
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(n => ({ id: n.id })) });

  const r = { ...DEFAULT_REMINDERS, ...ctx.profile.reminders, items: { ...DEFAULT_REMINDERS.items, ...ctx.profile.reminders?.items } };
  if (!r.enabled || !localRemindersOn()) return;
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== "granted") return;

  const now = Date.now(), list = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = addDays(ctx.today, i);
    for (const k of REMINDER_ORDER) {
      const item = r.items[k];
      if (!item.on) continue;
      const when = at(date, item.time);
      if (when.getTime() <= now + 30_000) continue;
      const msg = i === 0 ? reminderMessage(k, ctx, checkins, date) : futureMessage(k, ctx, date);
      if (!msg) continue;
      list.push({ id: idFor(date, k), title: msg.title, body: msg.body, schedule: { at: when, allowWhileIdle: true }, extra: { url: msg.url } });
    }
  }
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

export async function testLocalNotification() {
  await LocalNotifications.schedule({ notifications: [{ id: 199999999, title: "Reminders are on", body: "This is what your reminders will look like.", schedule: { at: new Date(Date.now() + 1500) } }] });
}
