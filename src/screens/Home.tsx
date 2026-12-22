import { isValidElement, useState, type ReactNode } from "react";
import type { Nav } from "../App.tsx";
import { useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt, wdIdx } from "../lib/dates.ts";
import { targetBW, trendMap, verdictAt } from "../lib/body.ts";
import { currentKcalTarget, kcalForDay } from "../lib/energy.ts";
import { dayDef, dayKey, phase, sessionPlan, thaiDay } from "../lib/program.ts";
import { todoItems, type Todo } from "../lib/todo.ts";
import { checkinDue } from "../lib/checkin.ts";
import { coachLine, homeOrder, type HomeCard } from "../lib/home.ts";
import { useHealth } from "../lib/useHealth.ts";
import { BodyCard, CheckinCard, FatigueCard, RecapCard, RescheduleCard, ThaiLog, TodoBanner } from "../ui/cards.tsx";
import { Sparkline, Title } from "../ui/common.tsx";
import { BlockLine, MilestoneCard, MonthCard, ProgramPrompt, RestDayCard, Rise, RingsCard, useOpening, WeekCard } from "../ui/home.tsx";

export default function Home({ nav }: { nav: Nav }) {
  const st = useStore(), { data: gh } = useHealth();
  const { profile, body, sessions, today } = st;
  const [foodOpen, setFoodOpen] = useState(false);
  const opening = useOpening();
  const due = checkinDue(st.ctx, st.checkins);
  const todos = todoItems(st.ctx, today, due);
  const ph = phase(profile, today), dk = dayKey(profile, today), day = dayDef(profile, dk);
  const s = sessions[`s-${today}-${dk}`];
  const pl = day && today >= profile.clearance ? sessionPlan(profile, today, dk, s).filter(p => !p.skipped) : [];
  const tot = pl.reduce((a, p) => a + p.sets, 0), dn = s ? pl.reduce((a, p) => a + Math.min(p.sets, (s.sets[p.id] || []).filter(x => x.done).length), 0) : 0;
  const tm = trendMap(body, today), trendNow = tm[today];
  const spark = Array.from({ length: 30 }, (_, i) => tm[addDays(today, i - 29)]).filter((x): x is number => x != null);
  const v = verdictAt(profile, body, tm, today);
  const kTarget = kcalForDay(profile, today, currentKcalTarget(profile, body, today, sessions), gh), kToday = body[today]?.kcal || 0;
  const hour = new Date().getHours();
  const hello = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (profile.name ? `, ${profile.name}` : "");

  function onGo(t: Todo) {
    if (t.kind === "ex") nav.go("workout", today);
    else if (t.kind === "bw") { const i = document.getElementById("bw-input"); i?.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => (i as HTMLInputElement | null)?.click(), 350); }
    else if (t.kind === "food") { setFoodOpen(true); setTimeout(() => document.getElementById("food")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50); }
    else document.getElementById("checkin")?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  const restTitle = dk === "mt" ? "Muay Thai" : dk === "moved" ? "Workout moved" : dk === "skipped" ? "Skipped" : "Rest day";
  const restText = dk === "mt" ? "No lifting today." : dk === "moved" ? "Today's workout moved to another day." : "Recover and refuel.";
  const cards: Record<HomeCard, ReactNode> = {
    today: dk === "mt" ? <ThaiLog date={today} /> : <section className="card">
      <div className="row"><span className="eyebrow">Today</span>{day && tot > 0 && <span className="pill">{dn}/{tot} sets</span>}</div>
      {ph.key === "recovery" ? <>
        <h2>Recovery day</h2>
        <p className="small muted">Walk, protein, hold ~{profile.holdKg} kg. Training starts {fmt(profile.clearance)}.</p>
      </> : day ? <>
        <h2>{day.name}{day.optional ? " (optional)" : ""}</h2>
        <p className="small muted">{day.focus}</p>
        {tot > 0 && <div className="bar"><i style={{ width: `${(dn / tot) * 100}%` }} /></div>}
        <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => nav.go("workout", today)}>{s?.finishedAt ? "View workout" : dn ? "Continue workout" : "Start workout"}</button>
      </> : dk === "mt" ? <><h2>{restTitle}</h2><p className="small muted">{restText}</p></> : <RestDayCard title={restTitle} text={restText} />}
    </section>,
    rings: <RingsCard setsDone={dn} setsTotal={tot} restLabel={dk === "mt" ? "Muay Thai" : "Rest day"} />,
    body: <BodyCard date={today} foodOpen={foodOpen} setFoodOpen={setFoodOpen} />
  };
  const order = homeOrder(hour, !!body[today]?.w, !!s?.finishedAt);

  const blocks: ReactNode[] = [
    <TodoBanner key="todo" items={todos} onGo={onGo} />,
    <MilestoneCard key="ms" />,
    <MonthCard key="month" />,
    <ProgramPrompt key="newprog" onOpen={() => nav.go("program")} />,
    <RescheduleCard key="res" />,
    <FatigueCard key="fatigue" />,
    ...order.map(k => <div key={k} className="stackitem">{cards[k]}</div>),
    thaiDay(profile, today) ? (dk === "mt" ? null : <ThaiLog key="thai" date={today} />) : thaiDay(profile, addDays(today, -1)) ? <ThaiLog key="thai" date={addDays(today, -1)} /> : null,
    wdIdx(today) === 6 ? <RecapCard key="recap" /> : null,
    due ? <CheckinCard key="ci" /> : null,
    <WeekCard key="week" onProgress={() => nav.go("progress")} />,
    <div key="tiles" className="grid2">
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
      </section>
    </div>
  ].filter(Boolean);

  return <>
    <Rise i={0} on={opening}>
      <header className="head">
        <span className="eyebrow">{fmt(today, { weekday: "long", day: "numeric", month: "long" })}</span>
        <Title text={hello} />
        <p className="coachline">{coachLine(st.ctx, gh)}</p>
        {ph.key === "recovery" ? <div className="chips"><span className="chip">Recovery · {daysBetween(today, profile.clearance)} days to go</span></div> : <BlockLine />}
      </header>
    </Rise>
    {blocks.map((b, i) => <Rise key={isValidElement(b) && b.key != null ? b.key : i} i={i + 1} on={opening}>{b}</Rise>)}
  </>;
}
