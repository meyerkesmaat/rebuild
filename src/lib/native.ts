import { Capacitor } from "@capacitor/core";

/** True inside the iPhone app (Capacitor), false in a browser or the installed web app. */
export const isNative = () => Capacitor.isNativePlatform();

declare global { const __BUNDLE_VERSION__: string; }
export const BUNDLE_VERSION = __BUNDLE_VERSION__;
