// iPhone app: the rest timer on the lock screen and in the Dynamic Island (a Live Activity).
// Native side: ios/App/App/RestTimerPlugin.swift + the RestTimerWidget extension. Does nothing on the web.
import { registerPlugin } from "@capacitor/core";
import { isNative } from "./native.ts";

interface RestTimerPlugin {
  start(o: { startedAt: number; endsAt: number; exercise: string; next: string }): Promise<void>;
  end(): Promise<void>;
}
const RestTimer = registerPlugin<RestTimerPlugin>("RestTimer");

/** Show or update the countdown. Times in ms since 1970 (Date.now()). */
export function showLiveRest(startedAt: number, endsAt: number, exercise: string, next = "") {
  if (!isNative()) return;
  RestTimer.start({ startedAt, endsAt, exercise, next }).catch(() => { /* Live Activities off or not supported */ });
}

export function endLiveRest() {
  if (!isNative()) return;
  RestTimer.end().catch(() => {});
}
