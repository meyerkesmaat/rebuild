import { useEffect, useRef, useState } from "react";
import { isLocalMode, useStore } from "../lib/store.tsx";
import { isNative } from "../lib/native.ts";
import { sync as ghSync } from "../lib/googleHealth.ts";
import { haptic } from "./motion.tsx";

/** Small cloud next to the big title: saved, saving, or waiting offline. */
export function SyncDot() {
  const { sync } = useStore();
  const [tip, setTip] = useState(false);
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(false), 2600); return () => clearTimeout(t); }, [tip]);
  if (isLocalMode()) return null;
  const text = sync === "saved" ? "Everything is saved online" : sync === "saving" ? "Saving…" : "Offline. Your changes are kept on this phone and sync when you're back online.";
  return <button className={"syncdot " + sync} aria-label={text} onClick={() => setTip(!tip)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z" />
      {sync === "saved" && <path d="M9.5 13.5l2 2 3.5-3.8" />}
      {sync === "offline" && <path d="M4 4l16 16" />}
    </svg>
    {sync === "offline" && <span>Offline</span>}
    {tip && <span className="synctip" role="status">{text}</span>}
  </button>;
}

const PULL = 72;

/** Pull down at the top of a screen to sync with the cloud (and Fitbit in the iPhone app). */
export function PullToRefresh() {
  const { refresh } = useStore();
  const [d, setD] = useState(0), [busy, setBusy] = useState(false);
  const start = useRef<{ y: number; x: number } | null>(null), dist = useRef(0), armed = useRef(false), busyRef = useRef(false);
  useEffect(() => {
    const blocked = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.(".modal, .wheel, .swipewrap, .chart, textarea");
    const ts = (e: TouchEvent) => { if (busyRef.current || e.touches.length !== 1 || window.scrollY > 2 || blocked(e.target)) { start.current = null; return; } start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX }; dist.current = 0; armed.current = false; };
    const tm = (e: TouchEvent) => {
      const s = start.current; if (!s) return;
      const dy = e.touches[0].clientY - s.y, dx = Math.abs(e.touches[0].clientX - s.x);
      if (dy <= 0 || dx > dy) { if (dist.current) { dist.current = 0; setD(0); } return; }
      dist.current = Math.min(PULL * 1.6, dy * 0.55); setD(dist.current);
      if (dist.current >= PULL && !armed.current) { armed.current = true; haptic("tick"); } else if (dist.current < PULL) armed.current = false;
    };
    const te = async () => {
      if (!start.current) return; start.current = null;
      if (dist.current < PULL) { dist.current = 0; setD(0); return; }
      busyRef.current = true; setBusy(true); setD(PULL * 0.75); haptic("tap");
      const t0 = Date.now();
      await Promise.all([refresh(), isNative() ? ghSync(true).catch(() => {}) : Promise.resolve()]);
      await new Promise(r => setTimeout(r, Math.max(0, 700 - (Date.now() - t0))));
      busyRef.current = false; setBusy(false); dist.current = 0; setD(0);
    };
    window.addEventListener("touchstart", ts, { passive: true }); window.addEventListener("touchmove", tm, { passive: true }); window.addEventListener("touchend", te); window.addEventListener("touchcancel", te);
    return () => { window.removeEventListener("touchstart", ts); window.removeEventListener("touchmove", tm); window.removeEventListener("touchend", te); window.removeEventListener("touchcancel", te); };
  }, [refresh]);
  if (!d && !busy) return null;
  const p = Math.min(1, d / PULL);
  return <div className={"ptr" + (busy ? " busy" : "")} style={{ transform: `translate(-50%, ${d - 40}px)`, opacity: busy ? 1 : p }} aria-live="polite" aria-label={busy ? "Syncing" : undefined}>
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: busy ? undefined : `rotate(${p * 270}deg)` }}>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" pathLength={1} strokeDasharray={`${busy ? 0.7 : p * 0.8} 1`} />
    </svg>
  </div>;
}
