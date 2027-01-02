"use client";
import Icon from "./Icon";
import { useEffect, useId, useRef, useState } from "react";

// One dropdown for the whole app, in place of the browser's own: the same look, the same motion and the
// same keys everywhere (arrows, Enter, Escape, type a letter to jump).
export type Opt = { value: string | number; label: string; hint?: string; disabled?: boolean };
export default function Select({ value, onChange, options, label, placeholder, className, disabled, icon, id }: {
  value: string | number; onChange: (v: any) => void; options: Opt[]; label: string; placeholder?: string;
  className?: string; disabled?: boolean; icon?: string; id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId(); const lid = `${id || uid}-list`;
  const cur = options.find((o) => String(o.value) === String(value));
  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, options.findIndex((o) => String(o.value) === String(value))); setHi(i);
    const out = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", out); document.addEventListener("touchstart", out);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("touchstart", out); };
  }, [open]); // eslint-disable-line
  useEffect(() => { if (open) (list.current?.children[hi] as HTMLElement | undefined)?.scrollIntoView({ block: "nearest" }); }, [hi, open]);
  const pick = (o: Opt) => { if (o.disabled) return; onChange(o.value); setOpen(false); };
  const move = (d: number) => { let i = hi; for (let n = 0; n < options.length; n++) { i = (i + d + options.length) % options.length; if (!options[i].disabled) break; } setHi(i); };
  const key = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[hi]) pick(options[hi]); }
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) { const i = options.findIndex((o, j) => j > hi && o.label.toLowerCase().startsWith(e.key.toLowerCase())); const k = i >= 0 ? i : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase())); if (k >= 0) setHi(k); }
  };
  return (
    <div className={`sel${open ? " open" : ""}${className ? " " + className : ""}`} ref={box}>
      <button type="button" id={id} className="sel-b" aria-haspopup="listbox" aria-expanded={open} aria-controls={lid} aria-label={`${label}: ${cur?.label || placeholder || ""}`}
        disabled={disabled} onClick={() => setOpen(!open)} onKeyDown={key}>
        {icon && <Icon name={icon} size={14} />}
        <span className={`sel-v${cur ? "" : " sel-ph"}`}>{cur?.label || placeholder || "Choose"}</span>
        <Icon name="chevron" size={16} className="sel-c" />
      </button>
      {open && (
        <ul className="sel-l" role="listbox" id={lid} ref={list} aria-label={label}>
          {options.map((o, i) => (
            <li key={String(o.value)} role="option" aria-selected={String(o.value) === String(value)} aria-disabled={o.disabled || undefined}
              className={`${i === hi ? "hi" : ""}${String(o.value) === String(value) ? " on" : ""}${o.disabled ? " dis" : ""}`}
              onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              <span className="grow">{o.label}{o.hint && <small>{o.hint}</small>}</span>
              {String(o.value) === String(value) && <Icon name="check" size={14} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const TIMES: Opt[] = Array.from({ length: 96 }, (_, i) => { const t = `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`; return { value: t, label: t }; });
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const WD = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
/** A calendar that opens under its button: a month at a time, the trip's days marked, today ringed. */
export function DatePicker({ value, onChange, label, mark = [], placeholder = "Pick a day" }: { value: string; onChange: (v: string) => void; label: string; mark?: string[]; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const start = value || mark[0] || ymd(new Date());
  const [month, setMonth] = useState(start.slice(0, 7));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) setMonth((value || mark[0] || ymd(new Date())).slice(0, 7)); }, [open]); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", out); document.addEventListener("touchstart", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("touchstart", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => ymd(new Date(Date.UTC(y, m - 1, i + 1))))];
  const shift = (k: number) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); setMonth(ymd(d).slice(0, 7)); };
  const today = ymd(new Date());
  const fmt = (v: string) => new Date(v + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <div className={`sel gdp${open ? " open" : ""}`} ref={box}>
      <button type="button" className="sel-b" aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}: ${value ? fmt(value) : placeholder}`} onClick={() => setOpen(!open)}>
        <Icon name="dates" size={15} /><span className={`sel-v${value ? "" : " sel-ph"}`}>{value ? fmt(value) : placeholder}</span><Icon name="chevron" size={16} className="sel-c" />
      </button>
      {open && (
        <div className="dp-pop" role="dialog" aria-label={label}>
          <div className="dp-h">
            <button type="button" className="dp-nav" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="chevron" size={16} className="rot90" /></button>
            <b>{first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</b>
            <button type="button" className="dp-nav" aria-label="Next month" onClick={() => shift(1)}><Icon name="chevron" size={16} className="rot-90" /></button>
          </div>
          <div className="dp-g" role="grid">
            {WD.map((w) => <span key={w} className="dp-w">{w}</span>)}
            {cells.map((c, i) => c ? (
              <button type="button" key={c} role="gridcell" aria-selected={c === value}
                className={`dp-d${c === value ? " on" : ""}${mark.includes(c) ? " trip" : ""}${c === today ? " today" : ""}`}
                onClick={() => { onChange(c); setOpen(false); }}>{+c.slice(8)}</button>
            ) : <span key={"e" + i} />)}
          </div>
          {mark.length > 0 && <p className="dp-k"><i /> Trip days</p>}
        </div>
      )}
    </div>
  );
}

/** A day and a time: the app's calendar and its own time dropdown. The trip's days are marked. */
export function DateTimeSelect({ value, onChange, from, to, label }: { value: string; onChange: (v: string) => void; from: string; to: string; label: string }) {
  const mark: string[] = [];
  if (from) { const a = Date.parse(from + "T12:00:00Z"), b = Date.parse((to || from) + "T12:00:00Z"); for (let t = a; t <= b; t += 864e5) mark.push(new Date(t).toISOString().slice(0, 10)); }
  const day = value ? value.slice(0, 10) : "", time = value ? value.slice(11, 16) : "";
  return (
    <div className="dts">
      <DatePicker label={`${label}, day`} value={day} mark={mark} placeholder="Day" onChange={(d) => onChange(`${d}T${time || "12:00"}`)} />
      <Select label={`${label}, time`} value={time} placeholder="Time" options={TIMES} onChange={(t) => onChange(`${day || mark[0] || new Date().toISOString().slice(0, 10)}T${t}`)} />
    </div>
  );
}
