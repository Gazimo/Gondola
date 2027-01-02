"use client";
import Icon from "./Icon";
import type { Summary } from "@/lib/summary";

// The trip's summary card. It answers what a rider opens the trip to find out, big and in this order:
// which resort, when, my own flight, where we sleep, and what it costs me. Then my next step.
// The same card sits in the side column on a computer, at the top on a phone, on the invite page and the home page.
export default function TripCard({ s, onNext, children, compact, dot }: { s: Summary; onNext?: (to: string) => void; children?: React.ReactNode; compact?: boolean; dot?: boolean }) {
  const open = (f: Summary["where"]) => /^(Not |After |Once )/.test(f.v);
  const rows: [string, string, Summary["where"]][] = [
    ["dates", "Dates", s.when],
    ["plane", "Your flight", s.flight],
    ["house", "Where we sleep", s.stay],
    ["money", "Your share", s.cost],
  ];
  return (
    <section className={`ovw tcard${compact ? " compact" : ""}`} aria-label="Trip summary">
      <div className="ovw-h"><h1>{s.title}</h1>{dot && <span className="evdot" aria-label="New activity" />}</div>
      <p className="tc-who">{s.who.v}{s.who.sub ? ` · ${s.who.sub}` : ""}</p>
      <div className={`tc-where${open(s.where) ? " open" : ""}`}>
        <span className="k">Resort</span>
        <b>{s.where.v}</b>
        {s.where.sub && <small>{s.where.sub}</small>}
      </div>
      <ul className="tc-q">
        {rows.map(([i, k, f]) => (
          <li key={k} className={open(f) ? "open" : ""}>
            <span className="tq-i" aria-hidden><Icon name={i} size={16} /></span>
            <span className="tx"><span className="k">{k}</span><b>{f.v}</b>{f.sub && <small>{f.sub}</small>}</span>
          </li>
        ))}
      </ul>
      {!compact && <div className={`ovw-n${s.next.done ? " done" : ""}`}><span className="k">Your next step</span>
        {s.next.to && onNext ? <button type="button" className="linklike" onClick={() => onNext(s.next.to!)}>{s.next.text} →</button> : <b>{s.next.text}</b>}</div>}
      {children}
    </section>
  );
}
