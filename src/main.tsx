import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { MotionConfig } from "framer-motion";
import App from "./App.tsx";
import { StoreProvider } from "./lib/store.tsx";
import { TimerProvider } from "./ui/timer.tsx";
import { isNative } from "./lib/native.ts";
import { initNative } from "./lib/nativeInit.ts";
import { keepFocusedFieldVisible } from "./lib/keyboard.ts";
import "./styles.css";

keepFocusedFieldVisible();
if (isNative()) initNative();
else registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <TimerProvider>
          <App />
        </TimerProvider>
      </StoreProvider>
    </MotionConfig>
  </StrictMode>
);
