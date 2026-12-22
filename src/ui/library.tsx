import { useState } from "react";
import { EX, MUSCLES, type Muscle } from "../lib/program.ts";
import { CUES } from "../lib/cues.ts";
import { useStore } from "../lib/store.tsx";
import { hintUsed, markHint, Modal } from "./common.tsx";
import { ExFigure, WatchHow } from "./figure.tsx";
import { haptic } from "./motion.tsx";

/** Short tags that tell exercises apart in a list. */
export const exTags = (id: string) => { const e = EX[id]; return [e.c ? "Big lift" : "Isolation", e.bw ? "bodyweight" : null, e.lb ? "loads the lower back" : null].filter(Boolean).join(" · "); };

/** Everything about one exercise: large drawing, cues, and the video link. */
export function ExerciseInfo({ id, onClose }: { id: string; onClose: () => void }) {
  const e = EX[id];
  return <Modal label={e.n} onClose={onClose}>
    <div className="head"><span className="eyebrow">{e.m}</span><h2>{e.n}</h2><p className="small muted">{e.s} × {e.r[0]}–{e.r[1]} · rest {Math.round((e.rest / 60) * 10) / 10} min · {exTags(id)}</p></div>
    <div className="infofig"><ExFigure id={id} size={168} /></div>
    <ul className="cues">{(CUES[id] ?? []).map(c => <li key={c}>{c}</li>)}</ul>
    {e.note && <p className="small muted">{e.note}</p>}
    {e.lb && <p className="small" style={{ color: "var(--warn)" }}>Loads the lower back. The app never picks this one for you.</p>}
    <div className="row"><WatchHow id={id} /><button className="btn sm" onClick={onClose}>Close</button></div>
  </Modal>;
}

/** Program → Exercise library: browse every exercise by muscle. */
export function LibraryList() {
  const { profile } = useStore();
  const [m, setM] = useState<Muscle>("Back"), [info, setInfo] = useState<string | null>(null);
  const ids = Object.keys(EX).filter(id => EX[id].m === m).sort((a, b) => Number(!!EX[a].lb) - Number(!!EX[b].lb) || Number(!!EX[b].c) - Number(!!EX[a].c));
  return <>
    {!hintUsed("library") && <p className="small muted">Tap an exercise for its drawing, cues and a video. To use one, long-press an exercise in a workout and choose Swap today or Replace for good.</p>}
    <div className="tags" role="group" aria-label="Muscle">{MUSCLES.map(k => <button key={k} className="tag pick" aria-pressed={m === k} onClick={() => { haptic("tick"); setM(k); }}>{k}</button>)}</div>
    <div className="liblist">{ids.map(id => <button key={id} onClick={() => { markHint("library"); setInfo(id); }}>
      <ExFigure id={id} size={52} />
      <span><b>{EX[id].n}</b><br /><span className="xs muted">{EX[id].r[0]}–{EX[id].r[1]} reps · {exTags(id)}{profile.unavailable?.[id] ? " · replaced" : ""}</span></span>
    </button>)}</div>
    {info && <ExerciseInfo id={info} onClose={() => setInfo(null)} />}
  </>;
}
