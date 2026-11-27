import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const motionOK = () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A tiny vibration on devices that allow it (Android). iPhone browsers ignore it. */
export function haptic(ms = 10) { try { if (motionOK()) navigator.vibrate?.(ms); } catch { /* not supported */ } }

/** Odometer-style roll on an input after +/−: the new value slides in from the direction of change. */
export function roll(id: string, dir: 1 | -1) {
  const el = document.getElementById(id);
  if (!el || !motionOK() || !el.animate) return;
  el.animate([{ transform: `translateY(${dir * 70}%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
}

/** Smoothly opens and closes its children with a height animation. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return <AnimatePresence initial={false}>
    {open && <motion.div key="c" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.24, ease: EASE }} style={{ overflow: "hidden" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>{children}</div>
    </motion.div>}
  </AnimatePresence>;
}

/** Counts a number up from 0 when it first appears. */
export function CountUp({ value, duration = 700, format = (n: number) => Math.round(n).toLocaleString("en-GB") }: { value: number; duration?: number; format?: (n: number) => string }) {
  const [n, setN] = useState(motionOK() ? 0 : value);
  useEffect(() => {
    if (!motionOK()) { setN(value); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const p = Math.min(1, (t - t0) / duration); setN(value * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format(n)}</>;
}

/** Briefly scales its child when `trigger` changes (not on first render). */
export function Bump({ trigger, children }: { trigger: unknown; children: ReactNode }) {
  const first = useRef(true), [k, setK] = useState(0);
  useEffect(() => { if (first.current) { first.current = false; return; } setK(x => x + 1); }, [trigger]);
  return <motion.span key={k} style={{ display: "inline-block" }} initial={k ? { scale: 1 } : false} animate={k ? { scale: [1, 1.25, 1] } : undefined} transition={{ duration: 0.4, ease: EASE }}>{children}</motion.span>;
}
