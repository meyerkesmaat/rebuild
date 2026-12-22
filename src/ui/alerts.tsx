import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "../lib/store.tsx";
import { fmt, monday, wdIdx } from "../lib/dates.ts";
import { dayDef, dayKey, missedDay, phase } from "../lib/program.ts";
import { fatigue } from "../lib/progression.ts";
import { milestones } from "../lib/home.ts";
import { monthRecap } from "../lib/recap.ts";
import { FatigueCard, RecapCard, RescheduleCard } from "./cards.tsx";
import { MilestoneCard, MonthCard, ProgramPrompt } from "./home.tsx";
import { haptic } from "./motion.tsx";

type Tone = "warn" | "up" | "";
interface Alert { key: string; line: string; tone: Tone; node: ReactNode }
const seen = (k: string) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };

/**
 * Everything that wants your attention, as one line. Tap it to open the card; the others wait behind "2 more".
 * Each alert's own card decides what it shows and how it's dismissed; this only decides which ones are active.
 * `only` limits it to certain alerts (the workout screen only shows training ones).
 */
export function Alerts({ only, onProgram }: { only?: string[]; onProgram?: () => void }) {
  const st = useStore(), { profile, sessions, today } = st;
  const [open, setOpen] = useState<string | null>(null), [, bump] = useState(0);
  // First run: everything reached so far counts as seen, so only new milestones are celebrated.
  useEffect(() => { if (st.loaded && !profile.milestonesSeen) st.updateProfile({ milestonesSeen: milestones(st.ctx).map(m => m.id) }); }, [st.loaded, profile.milestonesSeen]); // eslint-disable-line react-hooks/exhaustive-deps
  const list: Alert[] = [];
  const wk = monday(today), ph = phase(profile, today);

  const down = !profile.deloads?.includes(wk) && !seen("rebuild-fatigue-" + wk) ? fatigue(st.ctx, today) : [];
  if (down.length) list.push({ key: "fatigue", line: `${down.length} lifts down · Deload?`, tone: "warn", node: <FatigueCard /> });

  const missed = missedDay(profile, sessions, today), tdk = dayKey(profile, today), ts = sessions[`s-${today}-${tdk}`];
  if (missed && !(ts && Object.values(ts.sets || {}).some(a => a.some(x => x.done))))
    list.push({ key: "missed", line: `Missed ${dayDef(profile, missed.dk).name} on ${fmt(missed.date, { weekday: "long" })}`, tone: "warn", node: <RescheduleCard /> });

  const fresh = profile.milestonesSeen ? milestones(st.ctx).filter(m => !profile.milestonesSeen!.includes(m.id)) : [];
  if (fresh.length) list.push({ key: "milestone", line: fresh[fresh.length - 1].title + (fresh.length > 1 ? ` · +${fresh.length - 1}` : ""), tone: "up", node: <MilestoneCard /> });

  const pending = !!profile.program && profile.program.start > today;
  if (onProgram && !pending && ph.key === "build" && ph.wk === 6 && ph.block % 2 === 0 && !seen(`rebuild-newprog-${profile.program?.start ?? "base"}-${ph.block}`))
    list.push({ key: "newprog", line: `${ph.block * 6} weeks done · New program?`, tone: "", node: <ProgramPrompt onOpen={onProgram} /> });

  const [y, m] = today.split("-").map(Number), month = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  if (+today.slice(8) <= 3 && !seen("rebuild-month-seen-" + month) && monthRecap(st.ctx, month).workouts)
    list.push({ key: "month", line: `${new Date(y, m - 2, 15).toLocaleDateString("en-GB", { month: "long" })} in review`, tone: "", node: <MonthCard /> });

  if (wdIdx(today) === 6) list.push({ key: "recap", line: "Your week in review", tone: "", node: <RecapCard /> });
  if (profile.deloads?.includes(wk)) list.push({ key: "deload", line: "Deload week · started by you", tone: "", node: <FatigueCard /> });

  const shown = only ? list.filter(a => only.includes(a.key)) : list;
  if (!shown.length) return null;
  const cur = shown.find(a => a.key === open);
  // After any tap inside an open card (Start deload, Nice, Got it…) look again at what's still active.
  return <div className="alerts" onClickCapture={() => setTimeout(() => bump(x => x + 1), 80)}>
    {cur ? <>
      {cur.node}
      {shown.filter(a => a !== cur).map(a => <button key={a.key} className={"alertbar " + a.tone} onClick={() => { haptic("tick"); setOpen(a.key); }}><span>{a.line}</span><span aria-hidden="true">›</span></button>)}
      <button className="link mut" style={{ alignSelf: "center" }} onClick={() => setOpen(null)}>Close</button>
    </> : <button className={"alertbar " + shown[0].tone} aria-expanded={false} onClick={() => { haptic("tick"); setOpen(shown[0].key); }}>
      <span>{shown[0].line}</span><span>{shown.length > 1 ? `${shown.length - 1} more ›` : "›"}</span>
    </button>}
  </div>;
}
