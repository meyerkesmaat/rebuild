import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { pad } from "../lib/dates.ts";
import { haptic } from "./motion.tsx";
import { isNative } from "../lib/native.ts";
import { cancelRestAlert, prepareRestAlert, scheduleRestAlert } from "../lib/restAlert.ts";

const TimerCtx = createContext<{ start: (sec: number, label: string) => void } | null>(null);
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
  const endRef = useRef(0), labelRef = useRef(""); endRef.current = shown ? end : 0; labelRef.current = label;
  useEffect(() => {
    const v = () => {
      if (document.visibilityState === "visible") { if (isNative()) cancelRestAlert(); if (wantWake.current) keepAwake(); setNow(Date.now()); }
      else if (isNative() && endRef.current > Date.now() + 2000) scheduleRestAlert(endRef.current, labelRef.current);
    };
    document.addEventListener("visibilitychange", v); return () => document.removeEventListener("visibilitychange", v);
  }, [keepAwake]);

  const start = useCallback((sec: number, l: string) => {
    try { actx.current = actx.current || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)(); } catch { /* sound unavailable */ }
    keepAwake(); beeped.current = false; if (isNative()) prepareRestAlert();
    setEnd(Date.now() + sec * 1000); setTotal(sec * 1000); setLabel(l); setShown(true); setNow(Date.now());
  }, [keepAwake]);

  useEffect(() => { if (!shown) return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [shown]);

  const left = Math.max(0, Math.round((end - now) / 1000));
  useEffect(() => {
    if (!shown || left > 0 || beeped.current) return;
    beeped.current = true;
    try {
      const a = actx.current; if (a) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.3, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.6); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.65); }
      navigator.vibrate?.([200, 100, 200]);
    } catch { /* ignore */ }
    const t = setTimeout(() => setShown(false), 6000); return () => clearTimeout(t);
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
      <button onClick={() => { haptic("tick"); setEnd(e => Math.max(e, Date.now()) + 30000); beeped.current = false; }}>+30s</button>
      <button onClick={() => { haptic("tap"); setShown(false); if (isNative()) cancelRestAlert(); }}>Done</button>
    </div>
  </TimerCtx.Provider>;
}
