import type { CapacitorConfig } from "@capacitor/cli";

// The iPhone app: the same React app, bundled into a native shell. Build with `npm run ios:sync`.
const config: CapacitorConfig = {
  appId: "nl.meyerkesmaat.rebuild",
  appName: "Rebuild",
  webDir: "dist-native",
  ios: {
    contentInset: "never",
    backgroundColor: "#0a0a0a"
  },
  plugins: {
    SplashScreen: { launchShowDuration: 300, launchAutoHide: true, backgroundColor: "#0a0a0a", showSpinner: false },
    // Updates are checked by the app itself (src/lib/updater.ts) against GitHub Pages.
    CapacitorUpdater: { autoUpdate: false, appReadyTimeout: 10000 },
    LocalNotifications: { iconColor: "#18a957" }
  }
};

export default config;
