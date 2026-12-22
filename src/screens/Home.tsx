import { isValidElement, type ReactNode } from "react";
import type { Nav } from "../App.tsx";
import { useStore } from "../lib/store.tsx";
import { addDays, daysBetween, fmt } from "../lib/dates.ts";
import { targetBW, trendMap, verdictAt } from "../lib/body.ts";
import { phase } from "../lib/program.ts";
import { coachLine } from "../lib/home.ts";
import { useHealth } from "../lib/useHealth.ts";
import { Sparkline, Title } from "../ui/common.tsx";
import { Alerts } from "../ui/alerts.tsx";
import { TodayCard } from "../ui/today.tsx";
import { BlockLine, Rise, useOpening, WeekCard } from "../ui/home.tsx";

/** Home says each thing once: a greeting, at most one alert line, the Today list, the week, and your weight trend. */
export default function Home({ nav }: { nav: Nav }) {
  const st = useStore(), { data: gh } = useHealth();
  const { profile, body, today } = st;
  const opening = useOpening();
  const ph = phase(profile, today);
  const tm = trendMap(body, today), trendNow = tm[today];
  const spark = Array.from({ length: 30 }, (_, i) => tm[addDays(today, i - 29)]).filter((x): x is number => x != null);
  const v = verdictAt(profile, body, tm, today);
  const hour = new Date().getHours();
  const hello = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (profile.name ? `, ${profile.name}` : "");

  const blocks: ReactNode[] = [
    <Alerts key="alerts" onProgram={() => nav.go("program")} />,
    <TodayCard key="today" nav={nav} />,
    <WeekCard key="week" onProgress={() => nav.go("progress")} />,
    <section key="trend" className="card trendcard">
      <div><span className="eyebrow">Weight trend</span>
        <b>{trendNow != null ? trendNow.toFixed(1) + " kg" : "–"}</b>
        <span className="small muted">{v ? (v.r >= 0 ? "+" : "") + v.r.toFixed(2) + " kg a week" : `target ${targetBW(profile, today).toFixed(1)} kg`}</span></div>
      <Sparkline pts={spark} label="Weight trend, last 30 days" />
    </section>
  ];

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
