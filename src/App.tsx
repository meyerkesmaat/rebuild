import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { isNative } from "./lib/native.ts";
import { setStatusBar } from "./lib/nativeInit.ts";
import { syncLocalReminders } from "./lib/localReminders.ts";
import { useHealth } from "./lib/useHealth.ts";
import { isLocalMode, useStore } from "./lib/store.tsx";
import { EASE, haptic } from "./ui/motion.tsx";
import { Skeleton } from "./ui/common.tsx";
import { PullToRefresh } from "./ui/sync.tsx";
import { todayState } from "./lib/todo.ts";
import { checkinDue } from "./lib/checkin.ts";
import SignIn from "./screens/SignIn.tsx";
import Setup from "./screens/Setup.tsx";
import Home from "./screens/Home.tsx";
import Workout from "./screens/Workout.tsx";
import Body from "./screens/Body.tsx";
import Progress from "./screens/Progress.tsx";
import Program from "./screens/Program.tsx";

export type View = "home" | "workout" | "body" | "progress" | "program";
const VIEWS: View[] = ["home", "workout", "body", "progress", "program"];
export interface Nav { go: (v: View, date?: string) => void; date: string; setDate: (d: string) => void }

const icons: Record<View, JSX.Element> = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>,
  workout: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" /></svg>,
  body: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9.5a4 4 0 0 1 6 0M12 9.5l1.2-1.8" /></svg>,
  progress: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 20h18M5 16l5-5 4 3 6-7" /></svg>,
  program: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>
};
const names: Record<View, string> = { home: "Home", workout: "Workout", body: "Body", progress: "Progress", program: "Settings" };

function useHashView(): [View, (v: View) => void] {
  const read = () => { const h = location.hash.replace("#", "") as View; return VIEWS.includes(h) ? h : "home"; };
  const [v, setV] = useState<View>(read);
  useEffect(() => { const f = () => { setV(read()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return [v, (nv: View) => { if (location.hash !== "#" + nv) location.hash = nv; else window.scrollTo(0, 0); }];
}

export default function App() {
  const st = useStore();
  const [view, setView] = useHashView();
  const [date, setDate] = useState(st.today);
  useEffect(() => { setDate(st.today); }, [st.today]);

  useEffect(() => {
    const t = st.profile.theme, root = document.documentElement;
    if (t === "light" || t === "dark") root.setAttribute("data-theme", t); else root.removeAttribute("data-theme");
    try { localStorage.setItem("rebuild-theme", t); } catch { /* private mode */ }
    // The theme color also paints the iPhone app's bounce area above and below the page (see ViewController.swift).
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = t === "dark" || (t === "auto" && mq.matches);
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.removeAttribute("media"); m.setAttribute("content", dark ? "#000000" : "#f4f4f4"); });
      if (isNative()) setStatusBar(dark);
    };
    apply(); mq.addEventListener("change", apply); return () => mq.removeEventListener("change", apply);
  }, [st.profile.theme]);

  // iPhone app: Fitbit weigh-ins fill days you haven't weighed in yourself, and food logged in the Fitbit app
  // fills calories and protein (kept up to date until you type your own numbers for that day).
  const health = useHealth(), { body, updateBody } = st;
  useEffect(() => {
    if (!health.data || !st.loaded) return;
    for (const [d, v] of Object.entries(health.data.days)) {
      if (v.weightKg && !body[d]?.w) updateBody(d, x => ({ ...x, w: v.weightKg, src: "fitbit" }), 500);
      const e = body[d], ours = !e?.kcal || e.foodSrc === "fitbit";
      if (v.foodKcal && ours && (e?.kcal !== v.foodKcal || (v.protein && e?.p !== v.protein)))
        updateBody(d, x => ({ ...x, kcal: v.foodKcal, ...(v.protein ? { p: v.protein } : {}), foodSrc: "fitbit" }), 500);
    }
  }, [health.data, st.loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // iPhone app: keep the on-device reminders in line with what's still open today.
  const { ctx, checkins } = st;
  useEffect(() => {
    if (!isNative() || !st.loaded) return;
    const t = setTimeout(() => { syncLocalReminders(ctx, checkins).catch(() => {}); }, 1500);
    return () => clearTimeout(t);
  }, [ctx, checkins, st.loaded]);

  const go = useCallback((v: View, d?: string) => { if (d) setDate(d); setView(v); }, [setView]);

  if (st.user === undefined || (st.user && !st.loaded)) return <Skeleton />;
  if (!st.user) return <SignIn />;
  if (!st.profile.setupDone) return <Setup />;

  const nav: Nav = { go, date, setDate };
  const open = todayState(st.ctx, st.today, checkinDue(st.ctx, st.checkins)).open;
  return <>
    <PullToRefresh />
    <main className="app">
      <motion.div key={view} className="screen" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }}>
        {view === "home" && <Home nav={nav} />}
        {view === "workout" && <Workout nav={nav} />}
        {view === "body" && <Body />}
        {view === "progress" && <Progress />}
        {view === "program" && <Program />}
      </motion.div>
      {st.saveError && <p className="status error" role="status">{st.saveError}</p>}
      {isLocalMode() && <p className="status">Local mode: your data is saved on this device only, until Firebase is connected.</p>}
    </main>
    <div className="tabs"><nav aria-label="Sections">
      {VIEWS.map(v => <a key={v} href={"#" + v} className={view === v ? "on" : ""} aria-current={view === v ? "page" : undefined}
        onClick={() => { if (view !== v) haptic("tick"); if (v === "workout") setDate(st.today); }}>
        {view === v && <motion.span layoutId="tabpill" className="tabpill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
        {icons[v]}{names[v]}{v === "home" && open > 0 && <motion.span key={open} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="tbadge" aria-label={`${open} open to-dos`}>{open}</motion.span>}
      </a>)}
    </nav></div>
  </>;
}
