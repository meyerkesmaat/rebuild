import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Modal } from "./common.tsx";
import { haptic } from "./motion.tsx";
import { r1 } from "../lib/program.ts";

const ROW = 44;

/** iOS-style scroll wheel for picking a weight, with a haptic tick on every step. */
export function WeightWheel({ value, step, allowNegative, title, onDone, onType, onClose }: {
  value: number; step: number; allowNegative?: boolean; title: string;
  onDone: (v: number) => void; onType: () => void; onClose: () => void;
}) {
  const values = useMemo(() => {
    const start = allowNegative ? value - 40 * step : Math.max(0, value - 40 * step);
    const out: number[] = [];
    for (let v = start, i = 0; i < 120; i++, v += step) out.push(r1(v));
    return out;
  }, [value, step, allowNegative]);
  const startIdx = Math.max(0, values.findIndex(v => Math.abs(v - value) < step / 2));
  const [idx, setIdx] = useState(startIdx);
  const box = useRef<HTMLDivElement>(null), last = useRef(startIdx), raf = useRef(0);

  useLayoutEffect(() => { if (box.current) box.current.scrollTop = startIdx * ROW; }, [startIdx]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const i = Math.min(values.length - 1, Math.max(0, Math.round((box.current?.scrollTop ?? 0) / ROW)));
      if (i !== last.current) { last.current = i; setIdx(i); haptic("tick"); }
    });
  };
  const pick = (i: number) => box.current?.scrollTo({ top: i * ROW, behavior: "smooth" });

  return <Modal label={title} onClose={onClose}>
    <div className="row"><h2>{title}</h2><button className="link mut" onClick={onType}>Type instead</button></div>
    <div className="wheel">
      <div className="wheel-band" aria-hidden="true" />
      <div className="wheel-list" ref={box} onScroll={onScroll} role="listbox" aria-label={title} aria-activedescendant={`wv-${idx}`} tabIndex={0}
        onKeyDown={e => { if (e.key === "ArrowDown") { e.preventDefault(); pick(Math.min(values.length - 1, idx + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); pick(Math.max(0, idx - 1)); } }}>
        <div style={{ height: ROW * 2 }} />
        {values.map((v, i) => <div key={i} id={`wv-${i}`} role="option" aria-selected={i === idx} className={"wheel-row" + (i === idx ? " on" : "")} onClick={() => pick(i)}>
          {v} <span>kg</span></div>)}
        <div style={{ height: ROW * 2 }} />
      </div>
    </div>
    <button className="btn block" onClick={() => { haptic("tap"); onDone(values[idx]); }}>Use {values[idx]} kg</button>
  </Modal>;
}
