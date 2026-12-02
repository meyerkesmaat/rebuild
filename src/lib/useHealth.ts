import { useSyncExternalStore } from "react";
import { getData, snapshotVersion, status, subscribe } from "./googleHealth.ts";
import { isNative } from "./native.ts";

/** Fitbit/Google Health data for screens; re-renders when a sync finishes. Empty outside the iPhone app. */
export function useHealth() {
  useSyncExternalStore(subscribe, snapshotVersion);
  if (!isNative()) return { data: null, status: "no-config" as const };
  return { data: getData(), status: status() };
}
