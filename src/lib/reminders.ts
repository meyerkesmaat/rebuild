// Which reminders are due, shared by the app (settings screen) and the scheduled sender (scripts/send-reminders.ts).
import { wdIdx } from "./dates.ts";
import { streak } from "./body.ts";
import { dayDef, dayKey } from "./program.ts";
import { checkinDue } from "./checkin.ts";
import type { Ctx, ReminderKey, WeeklyCheckin } from "./types.ts";

export const REMINDER_INFO: Record<ReminderKey, { label: string; detail: string }> = {
  weigh: { label: "Weigh-in", detail: "If you haven't logged your weight yet" },
  streak: { label: "Streak saver", detail: "Second nudge if you still haven't weighed in and have a 3+ day streak" },
  workout: { label: "Workout", detail: "On training days, if no sets are logged yet" },
  food: { label: "Food log", detail: "If calories or protein are still missing" },
  checkin: { label: "Weekly check-in", detail: "Mondays, if the check-in isn't done" }
};
export const REMINDER_ORDER: ReminderKey[] = ["weigh", "streak", "workout", "food", "checkin"];

export interface Message { title: string; body: string; url: string }

/** The message for a reminder if its condition holds on `date` (the person's local date), else null. */
export function reminderMessage(key: ReminderKey, ctx: Ctx, checkins: Record<string, WeeklyCheckin>, date: string): Message | null {
  const { profile, body, sessions } = ctx, e = body[date];
  switch (key) {
    case "weigh":
      return e?.w ? null : { title: "Morning weigh-in", body: "Step on the scale before you eat or drink. It takes 10 seconds.", url: "#home" };
    case "streak": {
      if (e?.w) return null;
      const s = streak(body, date);
      return s >= 3 ? { title: `Keep your ${s}-day streak`, body: "You haven't weighed in yet today. Log it now so the streak stays alive.", url: "#home" } : null;
    }
    case "workout": {
      const dk = dayKey(profile, date), day = dayDef(profile, dk);
      if (!day || day.optional || !profile.clearance || date < profile.clearance) return null;
      const s = sessions[`s-${date}-${dk}`];
      if (s?.finishedAt || (s && Object.values(s.sets || {}).some(a => a.some(x => x.done)))) return null;
      return { title: `${day.name} day`, body: `${day.focus}. Nothing logged yet today. Time to train?`, url: "#workout" };
    }
    case "food": {
      const missK = !e?.kcal, missP = !e?.p && !e?.pOk;
      if (!missK && !missP) return null;
      const what = missK && missP ? "calories and protein" : missK ? "calories" : "protein";
      return { title: "Log today's food", body: `Your ${what} for today ${missK && missP ? "are" : "is"} still missing. It keeps your calorie target accurate.`, url: "#home" };
    }
    case "checkin":
      if (wdIdx(date) !== 0 || !checkinDue({ ...ctx, today: date }, checkins)) return null;
      return { title: "Weekly check-in", body: "Review last week and approve your new calorie target.", url: "#home" };
  }
}
