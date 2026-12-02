// iPhone app: "rest is over" notification while the phone is locked or you're in another app.
// Scheduled only when the app goes to the background and cancelled when you come back, so it never doubles the in-app beep.
import { LocalNotifications } from "@capacitor/local-notifications";

const ID = 199999990;
const ASKED = "rebuild-rest-alert-asked";

/** Ask for notification permission once, the first time a rest timer starts. */
export function prepareRestAlert() {
  try { if (localStorage.getItem(ASKED)) return; localStorage.setItem(ASKED, "1"); } catch { /* ignore */ }
  LocalNotifications.requestPermissions().catch(() => {});
}

export function scheduleRestAlert(at: number, label: string) {
  LocalNotifications.schedule({ notifications: [{ id: ID, title: "Rest over", body: label ? `${label}: time for your next set.` : "Time for your next set.", schedule: { at: new Date(at), allowWhileIdle: true }, extra: { url: "#workout" } }] }).catch(() => {});
}

export function cancelRestAlert() {
  LocalNotifications.cancel({ notifications: [{ id: ID }] }).catch(() => {});
}
