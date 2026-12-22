import { Capacitor } from "@capacitor/core";

/** True inside the iPhone app (Capacitor), false in a browser or the installed web app. */
export const isNative = () => Capacitor.isNativePlatform();

declare global { const __BUNDLE_VERSION__: string; const __BUILD_DATE__: string; }
/** Version of the web part: the deploy number ("dev" on a development build), and the day it was built. */
export const BUNDLE_VERSION = __BUNDLE_VERSION__;
export const BUILD_DATE = __BUILD_DATE__;
