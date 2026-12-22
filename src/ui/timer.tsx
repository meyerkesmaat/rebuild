import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { pad } from "../lib/dates.ts";
import { haptic } from "./motion.tsx";
import { isNative } from "../lib/native.ts";
import { cancelRestAlert, prepareRestAlert, scheduleRestAlert } from "../lib/restAlert.ts";
import { endLiveRest, showLiveRest } from "../lib/liveTimer.ts";

const TimerCtx = createContext<{ start: (sec: number, label: string, next?: string) => void } | null>(null);
export const useTimer = () => useContext(TimerCtx)!;

export function TimerProvider({ children }: { children: ReactNode }) {
  const [end, setEnd] = useState(0), [total, setTotal] = useState(1), [label, setLabel] = useState(""), [now, setNow] = useState(Date.now()), [shown, setShown] = useState(false);
  const actx = useRef<AudioContext | null>(null), wake = useRef<WakeLockSentinel | null>(null), wantWake = useRef(false), beeped = useRef(false);

  const keepAwake = useCallback(() => {
    wantWake.current = true;
    if (wake.current || !("wakeLock" in navigator)) return;
    navigator.wakeLock.request("screen").then(l => { wake.current = l; l.addEventListener("release", () => { wake.current = null; }); }).catch(() => {});
  }, []);
  // iPhone app: when you lock the phone or switch apps during rest, a notification tells you when rest is over.
  const endRef = useRef(0), labelRef = useRef(""), shownRef = useRef(false), startedRef = useRef(0), nextRef = useRef("");
  endRef.current = shown ? end : 0; labelRef.current = label; shownRef.current = shown;
  useEffect(() => {
    const v = () => {
      if (document.visibilityState === "visible") { if (isNative()) { cancelRestAlert(); if (!shownRef.current) endLiveRest(); } if (wantWake.current) keepAwake(); setNow(Date.now()); }
      else if (isNative() && endRef.current > Date.now() + 2000) scheduleRestAlert(endRef.current, labelRef.current);
    };
    document.addEventListener("visibilitychange", v); return () => document.removeEventListener("visibilitychange", v);
  }, [keepAwake]);

  // The same countdown also runs on the lock screen and in the Dynamic Island (iPhone app, iOS 16.2+).
  const start = useCallback((sec: number, l: string, next = "") => {
    try { actx.current = actx.current || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { /* sound unavailable */ }
    keepAwake(); beeped.current = false; if (isNative()) prepareRestAlert();
    const t0 = Date.now(); startedRef.current = t0; nextRef.current = next;
    setEnd(t0 + sec * 1000); setTotal(sec * 1000); setLabel(l); setShown(true); setNow(t0);
    showLiveRest(t0, t0 + sec * 1000, l, next);
  }, [keepAwake]);

  useEffect(() => { if (!shown) { wantWake.current = false; wake.current?.release().catch(() => {}); wake.current = null; } }, [shown]);
  useEffect(() => { if (!shown) return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [shown]);

  const left = Math.max(0, Math.round((end - now) / 1000));
  useEffect(() => {
    if (!shown || left > 0 || beeped.current) return;
    beeped.current = true;
    try {
      const a = actx.current; if (a) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.3, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.6); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.65); }
      navigator.vibrate?.([200, 100, 200]);
    } catch { /* ignore */ }
    const t = setTimeout(() => { setShown(false); if (document.visibilityState === "visible") endLiveRest(); }, 6000); return () => clearTimeout(t);
  }, [left, shown]);

  return <TimerCtx.Provider value={{ start }}>
    {children}
    <div className={"timer" + (left > 0 && left <= 10 ? " ending" : "") + (left === 0 ? " over" : "")} hidden={!shown} aria-live="polite">
      <svg className="ring" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3.5" />
        <circle cx="18" cy="18" r="15" fill="none" stroke="var(--signal)" strokeWidth="3.5" strokeLinecap="round" pathLength={1}
          strokeDasharray="1" strokeDashoffset={1 - Math.max(0, Math.min(1, (end - now) / total))} transform="rotate(-90 18 18)" style={{ transition: "stroke-dashoffset .25s linear" }} />
      </svg>
      <strong>{Math.floor(left / 60)}:{pad(left % 60)}</strong>
      <span className="lbl">{left > 0 ? "Rest · " + label : "Rest over. Next set!"}</span>
      <button onClick={() => { haptic("tick"); const e2 = Math.max(end, Date.now()) + 30000; setEnd(e2); setTotal(e2 - startedRef.current); beeped.current = false; showLiveRest(startedRef.current, e2, label, nextRef.current); }}>+30s</button>
      <button onClick={() => { haptic("tap"); setShown(false); if (isNative()) cancelRestAlert(); endLiveRest(); }}>Done</button>
    </div>
  </TimerCtx.Provider>;
}
