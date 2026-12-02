import { useEffect, useState } from "react";
import { Modal } from "./common.tsx";
import { haptic } from "./motion.tsx";

/** Big in-app number keys instead of the iOS keyboard, so the screen never jumps. */
export function NumPad({ title, value, unit, decimal, negative, placeholder, onDone, onClose }: {
  title: string; value: string; unit?: string; decimal?: boolean; negative?: boolean; placeholder?: string;
  onDone: (v: string) => void; onClose: () => void;
}) {
  const [v, setV] = useState(value), [fresh, setFresh] = useState(true);
  const press = (k: string) => {
    haptic("tick");
    setV(cur => {
      const base = fresh ? "" : cur;
      if (k === "⌫") return fresh ? "" : cur.slice(0, -1);
      if (k === "±") return cur.startsWith("-") ? cur.slice(1) : "-" + cur;
      if (k === "." && (base.includes(".") || !decimal)) return base || cur;
      if (k === "." && !base) return "0.";
      if (base.replace(/[-.]/g, "").length >= 5) return base;
      return base + k;
    });
    setFresh(false);
  };
  const done = () => { haptic("tap"); onDone(v.replace(/\.$/, "")); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if ((e.key === "." || e.key === ",") && decimal) press(".");
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Enter") done();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", decimal ? "." : negative ? "±" : "", "0", "⌫"];
  return <Modal label={title} onClose={onClose}>
    <div className="row"><h2>{title}</h2>{negative && decimal && <button className="link mut" onClick={() => press("±")}>+/−</button>}</div>
    <div className={"padshow" + (fresh ? " fresh" : "")} aria-live="polite">{v || <span className="muted">{placeholder || "0"}</span>}{unit && <span className="unit">{unit}</span>}</div>
    <div className="pad">
      {keys.map((k, i) => k ? <button key={i} onClick={() => press(k)} aria-label={k === "⌫" ? "Delete" : k === "±" ? "Plus or minus" : k}>{k}</button> : <span key={i} />)}
    </div>
    <button className="btn block" onClick={done}>Done</button>
  </Modal>;
}

/** A number field that opens the number pad. Looks like a normal input. */
export function NumInput({ value, onChange, title, unit, decimal, negative, placeholder, className, id, label }: {
  value: string; onChange: (v: string) => void; title: string; unit?: string; decimal?: boolean; negative?: boolean;
  placeholder?: string; className?: string; id?: string; label?: string;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <input id={id} className={className} readOnly inputMode="none" value={value} placeholder={placeholder} aria-label={label ?? title}
      onClick={() => { haptic("tick"); setOpen(true); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } }} />
    {open && <NumPad title={title} value={value} unit={unit} decimal={decimal} negative={negative} placeholder={placeholder}
      onDone={v => { onChange(v); setOpen(false); }} onClose={() => setOpen(false)} />}
  </>;
}
