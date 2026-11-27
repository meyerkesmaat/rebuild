import { getMessaging, getToken, deleteToken, isSupported } from "firebase/messaging";
import { deleteDoc, doc, setDoc } from "firebase/firestore";
import { app, db } from "./firebase.ts";
import { vapidKey } from "./firebase-config.ts";

export type PushState = "unsupported" | "install-first" | "no-key" | "denied" | "off" | "on";

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const TOKEN_KEY = "rebuild-push-token";

export async function pushState(): Promise<PushState> {
  if (isIOS() && !standalone()) return "install-first";
  if (!("serviceWorker" in navigator) || !("Notification" in window) || !app || !(await isSupported().catch(() => false))) return "unsupported";
  if (!vapidKey) return "no-key";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && localStorage.getItem(TOKEN_KEY) ? "on" : "off";
}

const deviceId = (token: string) => token.slice(-40).replace(/[^A-Za-z0-9_-]/g, "_");

/** Asks for permission (must be called from a tap) and registers this device for reminders. */
export async function enablePush(uid: string): Promise<PushState> {
  if (!app || !db) return "unsupported";
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  if (!token) return "off";
  await setDoc(doc(db, `users/${uid}/devices/${deviceId(token)}`), { token, created: Date.now(), ua: navigator.userAgent.slice(0, 120) });
  localStorage.setItem(TOKEN_KEY, token);
  return "on";
}

export async function disablePush(uid: string): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (!app || !db || !token) return;
  await deleteDoc(doc(db, `users/${uid}/devices/${deviceId(token)}`)).catch(() => {});
  await deleteToken(getMessaging(app)).catch(() => {});
}

/** Shows a notification right away from this device, to check that notifications appear. */
export async function testNotification() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification("Reminders are on", { body: "This is what your reminders will look like.", icon: import.meta.env.BASE_URL + "icons/icon-192.png", badge: import.meta.env.BASE_URL + "icons/favicon.png", tag: "test" });
}
