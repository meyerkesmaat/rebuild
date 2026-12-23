import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useDragControls } from "framer-motion";
import { createPortal } from "react-dom";
import { Collapse, haptic } from "./motion.tsx";
import { fmt, iso, parse } from "../lib/dates.ts";
import { SyncDot } from "./sync.tsx";

/** Renders app-authored text that contains <b> tags. Never pass user input here. */
export const Rich = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => { haptic("tap"); onChange(!on); }} />;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <span className="seg" role="group" aria-label={label}>
    {options.map(([k, l]) => <button key={k} aria-pressed={value === k} onClick={() => { if (value !== k) haptic("tick"); onChange(k); }}>{l}</button>)}
  </span>;
}

export function Rate({ value, onChange, label }: { value?: number; onChange: (v: number) => void; label: string }) {
  return <div className="rate" role="group" aria-label={label}>
    {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={value === n} onClick={() => { haptic("tick"); onChange(n); }}>{n}</button>)}
  </div>;
}

/** Bottom sheet: slides up, closes by tapping outside, Escape, or swiping down. */
/** While a sheet is open the page behind it is pinned in place, so a swipe on the sheet can never scroll it (iOS passes the scroll on when the sheet itself has nothing to scroll). */
let locks = 0, lockY = 0, lockHash = "";
function lockPage() {
  if (locks++ === 0) { lockY = window.scrollY; lockHash = location.hash; const s = document.body.style; s.position = "fixed"; s.top = -lockY + "px"; s.left = "0"; s.right = "0"; }
  return () => { if (--locks === 0) { const s = document.body.style; s.position = ""; s.top = ""; s.left = ""; s.right = ""; window.scrollTo(0, location.hash === lockHash ? lockY : 0); } }; // a sheet that sent you to another tab starts that tab at the top
}

export function Modal({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  const [closing, setClosing] = useState(false);
  useEffect(lockPage, []);
  const drag = useDragControls();
  const close = () => setClosing(true);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") setClosing(true); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  // Rendered at the top of the page, so cards with transforms or clipping around it can never cover or cut it off.
  return createPortal(<motion.div className="modal" role="dialog" aria-modal="true" aria-label={label} onClick={e => { if (e.target === e.currentTarget) close(); }}
    initial={{ backgroundColor: "rgba(10,20,14,0)" }} animate={{ backgroundColor: closing ? "rgba(10,20,14,0)" : "rgba(10,20,14,0.45)" }} transition={{ duration: 0.22 }}>
    <motion.div className="sheet" initial={{ y: "100%" }} animate={{ y: closing ? "110%" : 0 }} transition={closing ? { duration: 0.22, ease: [0.4, 0, 1, 1] } : { type: "spring", stiffness: 420, damping: 40 }}
      drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) { haptic("tap"); close(); } }}
      onAnimationComplete={() => { if (closing) onClose(); }}>
      <div className="grabzone" onPointerDown={e => drag.start(e)}><div className="grab" aria-hidden="true" />
        <button className="sheetx" aria-label="Close" onPointerDown={e => e.stopPropagation()} onClick={() => { haptic("tick"); close(); }}>×</button></div>
      {children}
    </motion.div>
  </motion.div>, document.body);
}

/** Placeholder layout shown while your data loads. */
export function Skeleton() {
  return <main className="app" aria-busy="true" aria-label="Loading your training">
    <div className="sk" style={{ width: "40%", height: 14 }} /><div className="sk" style={{ width: "65%", height: 30 }} />
    <div className="sk" style={{ height: 150, borderRadius: "var(--r-lg)" }} /><div className="sk" style={{ height: 110, borderRadius: "var(--r-lg)" }} />
    <div className="grid2"><div className="sk" style={{ height: 120, borderRadius: "var(--r-lg)" }} /><div className="sk" style={{ height: 120, borderRadius: "var(--r-lg)" }} /></div>
  </main>;
}

export function Confetti() {
  const colors = ["var(--accent)", "var(--warn)", "var(--heat-2)", "var(--bad)"];
  return <div className="confetti" aria-hidden="true">
    {Array.from({ length: 40 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % 4], animationDelay: `${(i % 10) * 0.08}s` }} />)}
  </div>;
}

function niceStep(x: number) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))); const n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }

export type Pt = [string, number, boolean?];
export interface Series { pts: Pt[]; dots?: boolean; line?: boolean }

export function LineChart({ series, label, band }: { series: Series[]; label: string; band?: (d: string) => number }) {
  const all = series.flatMap(s => s.pts);
  if (!all.length) return null;
  const W = 520, H = 220, L = 52, R = 14, T = 16, B = 32;
  const ds = all.map(p => p[0]).sort(), t0 = parse(ds[0]).getTime(), t1 = Math.max(parse(ds[ds.length - 1]).getTime(), t0 + 6 * 864e5);
  const ys = all.map(p => p[1]);
  if (band) ds.forEach(d => ys.push(band(d) - 0.5, band(d) + 0.5));
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pY = Math.max(0.5, (y1 - y0) * 0.12); y0 = Math.floor(y0 - pY); y1 = Math.ceil(y1 + pY);
  const X = (d: string) => L + ((parse(d).getTime() - t0) / (t1 - t0)) * (W - L - R), Y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const step = niceStep((y1 - y0) / 4), grid: number[] = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) grid.push(v);
  let bandPts = "";
  if (band) {
    const days = Math.round((t1 - t0) / 864e5), st = Math.max(1, Math.floor(days / 40)), top: string[] = [], bot: string[] = [];
    for (let i = 0; i <= days; i += st) { const d = iso(new Date(t0 + i * 864e5)), x = X(d).toFixed(1); top.push(`${x},${Y(band(d) + 0.5).toFixed(1)}`); bot.unshift(`${x},${Y(band(d) - 0.5).toFixed(1)}`); }
    bandPts = top.concat(bot).join(" ");
  }
  const single = series.length === 1;
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
    {grid.map(v => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth={1} /><text x={L - 8} y={Y(v) + 6} textAnchor="end">{+v.toFixed(1)}</text></g>)}
    {band && <polygon points={bandPts} fill="var(--accent)" opacity={0.14} />}
    {series.map((s, si) => <g key={si}>
      {s.dots && s.pts.map((p, i) => <circle key={i} className="fadein" style={{ animationDelay: `${(i / s.pts.length) * 0.6}s` }} cx={X(p[0])} cy={Y(p[1])} r={3} fill={p[2] ? "var(--warn)" : "var(--muted)"} opacity={p[2] ? 1 : 0.55} />)}
      {s.line && s.pts.length > 0 && <>
        {single && <polygon className="fadein" style={{ animationDelay: ".5s" }} points={`${X(s.pts[0][0])},${H - B} ${s.pts.map(p => `${X(p[0])},${Y(p[1])}`).join(" ")} ${X(s.pts[s.pts.length - 1][0])},${H - B}`} fill="var(--accent)" opacity={0.1} />}
        <polyline className="draw" pathLength={1} points={s.pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {single && s.pts.length < 40 && s.pts.map((p, i) => <circle key={i} className="fadein" style={{ animationDelay: `${(i / s.pts.length) * 0.8}s` }} cx={X(p[0])} cy={Y(p[1])} r={2.5} fill="var(--accent)" />)}
        <circle className="popin" cx={X(s.pts[s.pts.length - 1][0])} cy={Y(s.pts[s.pts.length - 1][1])} r={5} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2.5} />
      </>}
    </g>)}
    <text x={L} y={H - 8}>{fmt(ds[0], { day: "numeric", month: "short" })}</text>
    <text x={W - R} y={H - 8} textAnchor="end">{fmt(iso(new Date(t1)), { day: "numeric", month: "short" })}</text>
  </svg>;
}

export function Sparkline({ pts, label }: { pts: number[]; label: string }) {
  if (pts.length < 2) return null;
  const W = 120, H = 36, min = Math.min(...pts), max = Math.max(...pts), rng = max - min || 1;
  const P = 6; // padding: the end dot is 3.5 px plus its 2 px line
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * (W - 2 * P) + P, H - P - ((v - min) / rng) * (H - 2 * P)]);
  const last = xy[xy.length - 1];
  return <svg className="spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
    <polyline className="draw" pathLength={1} points={xy.map(p => p.join(",")).join(" ")} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    <circle className="popin" cx={last[0]} cy={last[1]} r={3.5} fill="var(--surface)" stroke="var(--accent)" strokeWidth={2} />
  </svg>;
}

export const clean = (v: string) => String(v || "").replace(",", ".").replace(/[^0-9.\-]/g, "");

const HINT = "rebuild-hint-";
/** Has this feature been used on this device? (For helper text that isn't tied to saved data.) */
export const hintUsed = (id: string) => { try { return localStorage.getItem(HINT + id) === "1"; } catch { return false; } };
export const markHint = (id: string) => { try { localStorage.setItem(HINT + id, "1"); } catch { /* ignore */ } };
/**
 * Helper text that explains a feature: shown until you've used it, after that only when you tap the (i).
 * Put `button` next to the heading and render the explanation when `show` is true.
 */
export function useHint(used: boolean) {
  const [open, setOpen] = useState(false);
  const button = used ? <button className="infobtn" aria-label="What is this?" aria-expanded={open} onClick={e => { e.stopPropagation(); haptic("tick"); setOpen(!open); }}>i</button> : null;
  return { show: !used || open, button };
}

/** A card that shows only its title until tapped, for reference info most people won't need every day. */
export function Expand({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <section className="card">
    <button className="disclose expand" aria-expanded={open} onClick={() => setOpen(!open)}><span className="t">{title}</span><span aria-hidden="true">›</span></button>
    <Collapse open={open}>{children}</Collapse>
  </section>;
}

/** iOS-style large title: as it scrolls away, a compact frosted bar with the same title takes over at the top. */
export function Title({ text, extra }: { text: string; extra?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null), [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    // The compact bar takes over only once the big title has fully left the visible area (below the status bar on iPhone).
    const safeTop = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--sat")) || 0;
    const io = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting && e.boundingClientRect.top < 60), { rootMargin: `-${safeTop + 6}px 0px 0px 0px` });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <>
    <div className={"topbar" + (compact ? " show" : "")} aria-hidden="true"><span>{text}</span></div>
    <div className="titlerow"><h1 ref={ref} className="largetitle">{text}{extra && <> {extra}</>}</h1><SyncDot /></div>
  </>;
}
