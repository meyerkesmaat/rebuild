import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useStore } from "../lib/store.tsx";
import { useHealth } from "../lib/useHealth.ts";
import { WD } from "../lib/dates.ts";
import { streak } from "../lib/body.ts";
import { blockProgress, milestones, PROTEIN_GOAL, STEP_GOAL, weekDots } from "../lib/home.ts";
import { monthRecap } from "../lib/recap.ts";
import { EX, phase } from "../lib/program.ts";
import { Confetti } from "./common.tsx";
import { EASE, haptic, motionOK } from "./motion.tsx";

// The opening animation plays once per app launch, not on every tab switch.
let played = false;
export function useOpening() { const [first] = useState(() => !played && motionOK()); useEffect(() => { played = true; }, []); return first; }
/** Slides a Home section in, one after another, the first time Home shows after opening the app. */
export function Rise({ i, on, children }: { i: number; on: boolean; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return <motion.div className="rise" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.07, duration: 0.45, ease: EASE }}>{children}</motion.div>;
}

/** Program position as a small segmented line: "Build 2 · week 5 of 6 · Deload next week". */
export function BlockLine() {
  const { ctx } = useStore(), b = blockProgress(ctx);
  if (!b) return null;
  return <div className="blockline">
    <div className="row small"><b>{b.label}</b><span className="muted">{b.detail}</span></div>
    <div className="segs" aria-hidden="true">{Array.from({ length: b.total }, (_, i) => <i key={i} className={i < b.done - 1 ? "on" : i === b.done - 1 ? "cur" : ""} />)}</div>
  </div>;
}

function Ring({ r, p, closed, quiet }: { r: number; p: number; closed: boolean; quiet?: boolean }) {
  return <g>
    <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="9" />
    <motion.circle cx="50" cy="50" r={r} fill="none" stroke={quiet ? "var(--muted)" : closed ? "var(--signal)" : "var(--ink)"} strokeOpacity={quiet ? 0.35 : 1} strokeWidth="9" strokeLinecap="round" pathLength={1}
      strokeDasharray="1 1" initial={{ strokeDashoffset: 1 }} animate={{ strokeDashoffset: 1 - Math.max(0.001, Math.min(1, p)) }} transition={{ duration: 1, ease: EASE, delay: 0.25 }}
      transform="rotate(-90 50 50)" />
  </g>;
}

/** Three rings that fill during the day: sets, protein, steps (or the weigh-in without Fitbit). */
export function RingsCard({ setsDone, setsTotal, restLabel = "Rest day" }: { setsDone: number; setsTotal: number; restLabel?: string }) {
  const { body, today } = useStore(), { data: gh } = useHealth();
  const e = body[today], prot = e?.pOk ? PROTEIN_GOAL : e?.p ?? 0, steps = gh?.days[today]?.steps;
  const rings = [
    setsTotal > 0 ? { k: "Sets", v: `${setsDone}/${setsTotal}`, p: setsDone / setsTotal } : { k: restLabel, v: restLabel === "Muay Thai" ? "on the mats" : "recover", p: 1, rest: true },
    { k: "Protein", v: e?.pOk && !e?.p ? "hit" : `${prot}/${PROTEIN_GOAL} g`, p: prot / PROTEIN_GOAL },
    steps != null ? { k: "Steps", v: `${steps.toLocaleString("en-GB")}`, p: steps / STEP_GOAL } : { k: "Weigh-in", v: e?.w ? `${(+e.w).toFixed(1)} kg` : "not yet", p: e?.w ? 1 : 0 }
  ];
  return <section className="card rings">
    <svg viewBox="0 0 100 100" role="img" aria-label={rings.map(r => `${r.k} ${r.v}`).join(", ")}>
      {rings.map((r, i) => <Ring key={r.k} r={44 - i * 12} p={r.p} closed={r.p >= 1 && !("rest" in r)} quiet={"rest" in r} />)}
    </svg>
    <div className="ringlegend">
      {rings.map((r, i) => <div key={r.k}><span className="xs muted">{r.k}</span><b className={r.p >= 1 && !("rest" in r) ? "closed" : ""}>{r.v}</b>{i === 2 && steps != null && <span className="xs muted"> / {STEP_GOAL.toLocaleString("en-GB")}</span>}</div>)}
    </div>
  </section>;
}

/** Mon–Sun dots: filled when you trained, a small dot under it when you weighed in. */
export function WeekCard({ onProgress }: { onProgress: () => void }) {
  const { ctx, body, today } = useStore(), days = weekDots(ctx), st = streak(body, today);
  const done = days.filter(d => d.did).length, planned = days.filter(d => d.planned).length;
  return <section className="card">
    <div className="row"><span className="eyebrow">This week</span>{st > 1 && <span className="pill up">{st}-day streak</span>}</div>
    <div className="weekdots">{days.map((d, i) => <div key={d.d} className={"wd2" + (d.today ? " today" : "")}>
      <span className="xs muted">{WD[i][0]}</span>
      <i className={d.did ? "did" : d.planned ? (d.future || d.today ? "plan" : "miss") : d.mt ? "mt" : "rest"} aria-label={`${WD[i]}: ${d.did ? "trained" : d.planned ? (d.future ? "planned" : "not trained") : d.mt ? "Muay Thai" : "rest"}`} />
      <s className={d.weighed ? "on" : ""} aria-hidden="true" />
    </div>)}</div>
    <div className="row"><b>{done} of {planned} workouts</b><button className="link" onClick={onProgress}>Progress →</button></div>
  </section>;
}

/** A milestone you haven't seen yet, with confetti. Existing ones are marked seen silently the first time. */
export function MilestoneCard() {
  const st = useStore(), all = milestones(st.ctx), seen = st.profile.milestonesSeen;
  useEffect(() => { if (st.loaded && !seen) st.updateProfile({ milestonesSeen: all.map(m => m.id) }); }, [st.loaded, seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = seen ? all.filter(m => !seen.includes(m.id)) : [];
  useEffect(() => { if (fresh.length) haptic("success"); }, [fresh.length]);
  if (!fresh.length) return null;
  const m = fresh[fresh.length - 1];
  return <motion.section className="card milestone" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 24 }}>
    <Confetti />
    <span className="eyebrow">Milestone{fresh.length > 1 ? ` · ${fresh.length} new` : ""}</span>
    <h2>{m.title}</h2>
    <p className="small">{m.text}</p>
    <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => { haptic("tap"); st.updateProfile({ milestonesSeen: [...(seen || []), ...fresh.map(x => x.id)] }); }}>Nice</button>
  </motion.section>;
}

const MOBILITY: [string, string][] = [
  ["Cat-cow", "10 slow reps"], ["90/90 hip switches", "8 per side"], ["Half-kneeling hip flexor stretch", "40 s per side"],
  ["Dead bug", "8 per side"], ["Glute bridge", "12 reps, 2 s squeeze"], ["Child's pose", "45 s"]
];

/** Rest days: a short back- and hip-friendly mobility routine, plus steps and protein. */
export function RestDayCard({ title, text }: { title: string; text: string }) {
  const { body, today } = useStore(), { data: gh } = useHealth(), steps = gh?.days[today]?.steps;
  const key = "rebuild-mob-" + today;
  const [done, setDone] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } });
  const toggle = (i: number) => { haptic("tick"); const n = done.includes(i) ? done.filter(x => x !== i) : [...done, i]; setDone(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* ignore */ } if (n.length === MOBILITY.length) haptic("success"); };
  const prot = body[today]?.p;
  return <>
    <h2>{title}</h2>
    <p className="small muted">{text}</p>
    <div className="row small"><b>Mobility · about 8 min</b><span className="muted">{done.length}/{MOBILITY.length}</span></div>
    <ul className="mob">{MOBILITY.map(([n, d], i) => <li key={n}><button aria-pressed={done.includes(i)} onClick={() => toggle(i)}><span className="tick" aria-hidden="true">✓</span><span><b>{n}</b> <span className="muted">· {d}</span></span></button></li>)}</ul>
    <p className="xs muted">{steps != null ? `${steps.toLocaleString("en-GB")} of ${STEP_GOAL.toLocaleString("en-GB")} steps` : `Walk: aim for ${STEP_GOAL.toLocaleString("en-GB")} steps`} · protein {prot ? `${prot} of ${PROTEIN_GOAL} g` : `${PROTEIN_GOAL} g today`}</p>
  </>;
}

/** First days of a new month: how last month went. Tap "Got it" to hide it until next month. */
export function MonthCard() {
  const st = useStore(), today = st.today;
  const [y, m] = today.split("-").map(Number), month = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const key = "rebuild-month-seen-" + month;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  if (hidden || +today.slice(8) > 3) return null;
  const r = monthRecap(st.ctx, month);
  if (!r.workouts) return null;
  const name = new Date(y, m - 2, 15).toLocaleDateString("en-GB", { month: "long" });
  return <section className="card">
    <div className="row"><h2>{name} in review</h2><span className="pill up">month</span></div>
    <div className="stats">
      <div className="stat"><b>{r.workouts}</b><span>workouts</span></div>
      <div className="stat"><b>{r.prs}</b><span>records</span></div>
      <div className="stat"><b>{r.trend != null ? `${r.trend >= 0 ? "+" : ""}${r.trend.toFixed(1)}` : "–"}</b><span>kg trend</span></div>
    </div>
    {r.lifts.length > 0 && <div className="stack" style={{ gap: 4 }}>{r.lifts.map(l => <div key={l.id} className="row small" style={{ flexWrap: "nowrap" }}>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{EX[l.id]?.n.split(",")[0]}</span>
      <span style={{ flex: "none" }}><span className="muted">{l.from} → </span><b className={l.to > l.from ? "upc" : ""}>{l.to} kg</b> <span className="xs muted">1RM</span></span></div>)}</div>}
    {r.waist != null && <p className="small muted">Waist {r.waist >= 0 ? "+" : ""}{r.waist.toFixed(1)} cm</p>}
    <button className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={() => { haptic("tap"); setHidden(true); try { localStorage.setItem(key, "1"); } catch { /* ignore */ } }}>Got it</button>
  </section>;
}

/** After every 2 build blocks (12 weeks), in the deload week: time to review or build a new program. */
export function ProgramPrompt({ onOpen }: { onOpen: () => void }) {
  const { profile, today } = useStore(), ph = phase(profile, today);
  const key = `rebuild-newprog-${profile.program?.start ?? "base"}-${ph.block}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  const pending = !!profile.program && profile.program.start > today;
  if (hidden || pending || ph.key !== "build" || ph.wk !== 6 || ph.block % 2 !== 0) return null;
  const hide = () => { setHidden(true); try { localStorage.setItem(key, "1"); } catch { /* ignore */ } };
  return <section className="card">
    <div className="row"><h2>{ph.block * 6} weeks done</h2><span className="pill up">new program?</span></div>
    <p className="small muted">Two blocks on the same plan. A good moment to change your split, days or focus muscles, or to keep going if it still works.</p>
    <div className="row start"><button className="btn sm" onClick={() => { haptic("tap"); hide(); onOpen(); }}>Build my next program</button>
      <button className="btn ghost sm" onClick={() => { haptic("tap"); hide(); }}>Keep this one</button></div>
  </section>;
}
