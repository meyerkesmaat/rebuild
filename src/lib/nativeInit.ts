// One-time setup when running inside the iPhone app.
import { App } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { initUpdater } from "./updater.ts";
import { handleRedirect, sync } from "./googleHealth.ts";

export async function initNative() {
  // Tapping a reminder opens the right screen.
  LocalNotifications.addListener("localNotificationActionPerformed", e => {
    const url = (e.notification.extra as { url?: string } | undefined)?.url;
    if (url) location.hash = url.replace(/^#/, "");
  });
  // Coming back to the app: tell screens to refresh "today" and reminders.
  App.addListener("resume", () => { window.dispatchEvent(new Event("rebuild:resume")); sync().catch(() => {}); });
  // Google sign-in (Fitbit data) comes back to the app through its URL scheme.
  App.addListener("appUrlOpen", e => { handleRedirect(e.url).catch(() => {}); });
  sync().catch(() => {});
  setTimeout(() => SplashScreen.hide().catch(() => {}), 150);
  initUpdater();
}

/** Light text on dark screens, dark text on light ones. */
export function setStatusBar(dark: boolean) {
  StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
}
