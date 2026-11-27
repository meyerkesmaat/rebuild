import { useState } from "react";
import type { Nav } from "../App.tsx";
import { useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt, monday } from "../lib/dates.ts";
import { currentKcalTarget, streak, targetBW, trendMap, verdictAt } from "../lib/body.ts";
import { DAYS, dayKey, phase, sessionPlan } from "../lib/program.ts";
import { todoItems, type Todo } from "../lib/todo.ts";
import { checkinDue } from "../lib/checkin.ts";
import { BodyCard, CheckinCard, RescheduleCard, TodoBanner } from "../ui/cards.tsx";
import { Sparkline } from "../ui/common.tsx";

export default function Home({ nav }: { nav: Nav }) {
  const st = useStore();
  const { profile, body, sessions, today } = st;
  const [foodOpen, setFoodOpen] = useState(false);
  const due = checkinDue(st.ctx, st.checkins);
  const todos = todoItems(st.ctx, today, due);
  const ph = phase(profile, today), dk = dayKey(profile, today), day = DAYS[dk];
  const s = sessions[`s-${today}-${dk}`];
  const pl = day && today >= profile.clearance ? sessionPlan(profile, today, dk, s).filter(p => !p.skipped) : [];
  const tot = pl.reduce((a, p) => a + p.sets, 0), dn = s ? pl.reduce((a, p) => a + Math.min(p.sets, (s.sets[p.id] || []).filter(x => x.done).length), 0) : 0;
  const tm = trendMap(body, today), trendNow = tm[today];
  const spark = Array.from({ length: 30 }, (_, i) => tm[addDays(today, i - 29)]).filter((x): x is number => x != null);
  const v = verdictAt(profile, body, tm, today);
  const kTarget = currentKcalTarget(profile, body, today), kToday = body[today]?.kcal || 0;
  const m = monday(today);
  let wDone = 0, wPlan = 0;
  for (let d = m; d <= addDays(m, 6); d = addDays(d, 1)) {
    const k = dayKey(profile, d); if (!DAYS[k] || DAYS[k].optional || d < profile.clearance) continue; wPlan++;
    const x = sessions[`s-${d}-${k}`]; if (x && Object.values(x.sets || {}).some(a => a.some(y => y.done))) wDone++;
  }
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  function onGo(t: Todo) {
    if (t.kind === "ex") nav.go("workout", today);
    else if (t.kind === "bw") { const i = document.getElementById("bw-input"); i?.scrollIntoView({ block: "center", behavior: "smooth" }); (i as HTMLInputElement | null)?.focus({ preventScroll: true }); }
    else if (t.kind === "food") { setFoodOpen(true); setTimeout(() => document.getElementById("food")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50); }
    else document.getElementById("checkin")?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  return <>
    <header className="head">
      <span className="eyebrow">{fmt(today, { weekday: "long", day: "numeric", month: "long" })}</span>
      <h1>{hello}</h1>
      <div className="chips">
        <span className="chip">{ph.key === "recovery" ? `Recovery · ${daysBetween(today, profile.clearance)} days to go` : ph.key === "re" ? `Re-entry · week ${ph.wk} of 3` : `${ph.name} · week ${ph.wk}${ph.deload ? " · deload" : ""}`}</span>
        {profile.mt && (dk === "mt" || new Date().getDay() === 2) && <span className="chip warn">Muay Thai today</span>}
      </div>
    </header>

    <TodoBanner items={todos} onGo={onGo} />
    <RescheduleCard />

    <section className="card">
      <div className="row"><span className="eyebrow">Today</span>{day && tot > 0 && <span className="pill">{dn}/{tot} sets</span>}</div>
      {ph.key === "recovery" ? <>
        <h2>Recovery day</h2>
        <p className="small muted">Walk 30–45 minutes, hit your protein, and hold your weight around {profile.holdKg} kg. Training starts {fmt(profile.clearance, { weekday: "long", day: "numeric", month: "short" })}.</p>
      </> : day ? <>
        <h2>{day.name}{day.optional ? " (optional)" : ""}</h2>
        <p className="small muted">{day.focus}</p>
        {tot > 0 && <div className="bar"><i style={{ width: `${(dn / tot) * 100}%` }} /></div>}
        <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => nav.go("workout", today)}>{s?.finishedAt ? "View workout" : dn ? "Continue workout" : "Start workout"}</button>
      </> : <>
        <h2>{dk === "mt" ? "Muay Thai" : dk === "moved" ? "Workout moved" : dk === "skipped" ? "Skipped" : "Rest day"}</h2>
        <p className="small muted">{dk === "mt" ? "No lifting today." : "Recover: protein, a walk, 8 hours of sleep."}</p>
      </>}
    </section>

    {due && <CheckinCard />}

    <BodyCard date={today} foodOpen={foodOpen} setFoodOpen={setFoodOpen} />

    <div className="grid2">
      <section className="card">
        <span className="eyebrow">Weight trend</span>
        <b style={{ fontSize: "1.3rem" }}>{trendNow != null ? trendNow.toFixed(1) + " kg" : "–"}</b>
        <Sparkline pts={spark} label="Weight trend, last 30 days" />
        <span className="small muted">{v ? (v.r >= 0 ? "+" : "") + v.r.toFixed(2) + " kg/wk" : `target ${targetBW(profile, today).toFixed(1)} kg`}</span>
      </section>
      <section className="card">
        <span className="eyebrow">Calories left</span>
        <b style={{ fontSize: "1.3rem" }}>{kTarget ? Math.max(0, kTarget - kToday).toLocaleString("en-GB") : "–"}</b>
        <span className="small muted">{kTarget ? `of ${kTarget.toLocaleString("en-GB")} kcal` : "Set calories in Body"}</span>
        <span className="small muted">Protein: {body[today]?.p ? body[today]!.p + " g" : body[today]?.pOk ? "hit ✓" : "not logged"}</span>
      </section>
    </div>

    <section className="card">
      <div className="row"><span className="eyebrow">This week</span><span className="small muted">{streak(body, today)}-day weigh-in streak</span></div>
      <div className="row"><b>{wDone} of {wPlan} workouts</b><button className="link" onClick={() => nav.go("progress")}>Progress →</button></div>
      <div className="bar"><i style={{ width: `${wPlan ? (wDone / wPlan) * 100 : 0}%` }} /></div>
    </section>
  </>;
}
