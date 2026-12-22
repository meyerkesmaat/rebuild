import { Browser } from "@capacitor/browser";
import { figureFor, watchUrl } from "../lib/figures.ts";
import { EX } from "../lib/program.ts";
import { isNative } from "../lib/native.ts";
import { haptic } from "./motion.tsx";

/** The line drawing for an exercise: position in black, equipment in gray, the working muscle in green. */
export function ExFigure({ id, size = 72 }: { id: string; size?: number }) {
  const f = figureFor(id);
  if (!f) return null;
  return <svg className="exfig" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`Drawing of ${EX[id]?.n ?? "the exercise"}`}>
    {f.e && <path className="fe" d={f.e} />}
    {f.c?.map(([x, y, r], i) => <circle key={i} className="fe" cx={x} cy={y} r={r} />)}
    <circle className="fh" cx={f.h[0]} cy={f.h[1]} r={8} />
    <path className="fb" d={f.b} />
    {f.g && <path className="fg" d={f.g} />}
  </svg>;
}

/** Opens a video search for the exercise: in the in-app browser on iPhone, a new tab on the web. */
export function WatchHow({ id, label = "Watch how" }: { id: string; label?: string }) {
  const open = () => { haptic("tap"); const url = watchUrl(EX[id].n); if (isNative()) Browser.open({ url }).catch(() => {}); else window.open(url, "_blank", "noopener"); };
  return <button className="link watch" onClick={open}><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>{label}</button>;
}
