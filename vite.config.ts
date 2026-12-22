import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Two builds from one codebase:
//  - web (default): GitHub Pages serves it from /<repo-name>/ as an installable PWA. Override with BASE_PATH.
//  - native (`vite build --mode native`): bundled into the iPhone app by Capacitor, served from the app itself.
export default defineConfig(({ mode }) => {
  const native = mode === "native";
  const base = native ? "/" : process.env.BASE_PATH ?? "/rebuild/";
  return {
    base,
    // The version shown under Program → Version: the deploy's run number, and the day it was built.
    define: { __BUNDLE_VERSION__: JSON.stringify(process.env.BUNDLE_VERSION ?? "dev"), __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
    build: { outDir: native ? "dist-native" : "dist", emptyOutDir: true },
    plugins: [
      react(),
      VitePWA({
        disable: native,
        registerType: "autoUpdate",
        includeAssets: ["icons/apple-touch-icon.png", "icons/favicon.png"],
        manifest: {
          name: "Rebuild Training",
          short_name: "Rebuild",
          description: "Your training, weights and bodyweight in one place.",
          theme_color: "#0a0a0a",
          background_color: "#f4f4f4",
          display: "standalone",
          orientation: "portrait",
          start_url: base,
          scope: base,
          icons: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
          ]
        },
        workbox: {
          importScripts: ["push-sw.js"],
          globPatterns: ["**/*.{js,css,html,png,svg,woff2}"],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: base + "index.html",
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
              handler: "CacheFirst",
              options: { cacheName: "google-fonts", expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } }
            }
          ]
        }
      })
    ]
  };
});
