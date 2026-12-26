"use client";
import { useMemo, useState } from "react";
import { addDaysISO, dayLabel, monthLabel, seasonMonths } from "@/lib/engine";

type Range = [string, string];
const todayISO = () => new Date().toISOString().slice(0, 10);
const DOW = ["S", "M", "T", "W", "T", "F", "S"];

function cells(month: string) {
  const first = new Date(month + "-01T00:00:00Z"), pad = first.getUTCDay(), out: (string | null)[] = Array(pad).fill(null);
  for (let d = month + "-01"; d.startsWith(month); d = addDaysISO(d, 1)) out.push(d);
  return out;
}
const inRanges = (d: string, rs: Range[]) => rs.some(([a, b]) => a <= d && d <= b);

// One month at a time. Tap a start day, then an end day. Tap inside a range to remove it.
function Calendar({ months, ranges, onChange, multi, allowed }: { months: string[]; ranges: Range[]; onChange: (r: Range[]) => void; multi: boolean; allowed?: (d: string) => boolean }) {
  const [mi, setMi] = useState(0);
  const [start, setStart] = useState<string | null>(null);
  const m = months[Math.min(mi, months.length - 1)];
  const today = todayISO();
  if (!m) return null;
  const tap = (d: string) => {
    if (!start) {
      if (multi && inRanges(d, ranges)) { onChange(ranges.filter(([a, b]) => !(a <= d && d <= b))); return; }
      setStart(d); return;
    }
    if (d < start) { setStart(d); return; }
    const next: Range = [start, d];
    onChange(multi ? [...ranges.filter(([a, b]) => b < start || a > d), next].sort((x, y) => x[0].localeCompare(y[0])) : [next]);
    setStart(null);
  };
  return (
    <div className="dp-cal">
      <div className="dp-head">
        <button type="button" className="dp-nav" aria-label="Previous month" disabled={mi === 0} onClick={() => setMi(mi - 1)}>‹</button>
        <b>{monthLabel(m, true)}</b>
        <button type="button" className="dp-nav" aria-label="Next month" disabled={mi >= months.length - 1} onClick={() => setMi(mi + 1)}>›</button>
      </div>
      <div className="dp-grid" role="grid" aria-label={monthLabel(m, true)}>
        {DOW.map((d, i) => <span key={i} className="dp-dow" aria-hidden="true">{d}</span>)}
        {cells(m).map((d, i) => {
          if (!d) return <span key={"p" + i} />;
          const off = d < today || (allowed ? !allowed(d) : false);
          const on = inRanges(d, ranges), edge = ranges.some(([a, b]) => a === d || b === d) || d === start;
          return (
            <button key={d} type="button" disabled={off} onClick={() => tap(d)}
              className={`dp-day${on ? " in" : ""}${edge ? " edge" : ""}${d === start ? " start" : ""}`}
              aria-pressed={on || d === start} aria-label={dayLabel(d)}>{+d.slice(8)}</button>
          );
        })}
      </div>
      <p className="hint dp-tip" aria-live="polite">{start ? `From ${dayLabel(start)}. Now tap the last day.` : multi ? "Tap the first day, then the last day. Add as many stretches as you like." : "Tap the first day, then the last day."}</p>
    </div>
  );
}

function MonthChips({ months, value, onChange }: { months: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="opts">
      {months.map((m) => {
        const on = value.includes(m);
        return (
          <label className="opt" key={m}><input type="checkbox" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== m) : [...value, m].sort())} /><span>{monthLabel(m)}</span></label>
        );
      })}
    </div>
  );
}

function Seg({ value, onChange }: { value: "flex" | "dates"; onChange: (v: "flex" | "dates") => void }) {
  return (
    <div className="dp-seg" role="tablist">
      <button type="button" role="tab" aria-selected={value === "dates"} className={value === "dates" ? "on" : ""} onClick={() => onChange("dates")}>Dates</button>
      <button type="button" role="tab" aria-selected={value === "flex"} className={value === "flex" ? "on" : ""} onClick={() => onChange("flex")}>Flexible</button>
    </div>
  );
}

export type Window = { months?: string[]; from?: string; to?: string };

// The captain's window: some months, or one exact range.
export function WindowPicker({ value, onChange }: { value: Window; onChange: (w: Window) => void }) {
  const [tab, setTab] = useState<"flex" | "dates">(value.from ? "dates" : "flex");
  const months = useMemo(() => seasonMonths(new Date(), 5), []);
  return (
    <div className="dp">
      <Seg value={tab} onChange={setTab} />
      {tab === "flex" ? (
        <><div className="hint">Which months could work?</div><MonthChips months={months} value={value.months || []} onChange={(v) => onChange({ months: v })} /></>
      ) : (
        <Calendar months={months} multi={false} ranges={value.from && value.to ? [[value.from, value.to]] : []} onChange={(r) => onChange(r[0] ? { from: r[0][0], to: r[0][1] } : {})} />
      )}
    </div>
  );
}

export type Avail = { ranges: Range[]; months: string[] };

// A rider's free dates inside the captain's window: exact stretches, or whole months.
export function AvailPicker({ value, onChange, months, allowed }: { value: Avail; onChange: (a: Avail) => void; months: string[]; allowed: (d: string) => boolean }) {
  const [tab, setTab] = useState<"flex" | "dates">(value.months.length && !value.ranges.length ? "flex" : "dates");
  return (
    <div className="dp">
      <Seg value={tab} onChange={setTab} />
      {tab === "dates" ? (
        <Calendar months={months} multi ranges={value.ranges} allowed={allowed} onChange={(r) => onChange({ ...value, ranges: r })} />
      ) : (
        <><div className="hint">Any dates in these months work for me</div><MonthChips months={months} value={value.months} onChange={(v) => onChange({ ...value, months: v })} /></>
      )}
      {(value.ranges.length > 0 || value.months.length > 0) && (
        <div className="chips dp-picked">
          {value.ranges.map(([a, b]) => <button type="button" className="chip" key={a + b} aria-label={`Remove ${dayLabel(a)} to ${dayLabel(b)}`} onClick={() => onChange({ ...value, ranges: value.ranges.filter(([x, y]) => x !== a || y !== b) })}>{dayLabel(a)}–{dayLabel(b)} ×</button>)}
          {value.months.map((m) => <button type="button" className="chip" key={m} aria-label={`Remove ${monthLabel(m)}`} onClick={() => onChange({ ...value, months: value.months.filter((x) => x !== m) })}>All of {monthLabel(m)} ×</button>)}
        </div>
      )}
    </div>
  );
}
