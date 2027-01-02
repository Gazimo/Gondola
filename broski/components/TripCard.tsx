"use client";
import type { Summary } from "@/lib/summary";

// The trip's summary card: where, when, who, the cost per person and my next step. The same card
// sits in the side column on a computer, at the top on a phone, on the invite page and on the home page.
export default function TripCard({ s, onNext, children, compact, dot }: { s: Summary; onNext?: (to: string) => void; children?: React.ReactNode; compact?: boolean; dot?: boolean }) {
  const rows: [string, Summary["where"]][] = [["Where", s.where], ["When", s.when], ["Who", s.who], ["Per person", s.cost]];
  return (
    <section className={`ovw tcard${compact ? " compact" : ""}`} aria-label="Trip summary">
      <div className="ovw-h"><h1>{s.title}</h1>{dot && <span className="evdot" aria-label="New activity" />}</div>
      <dl className="ovw-f">
        {rows.map(([k, f]) => <div key={k}><dt>{k}</dt><dd>{f.v}{f.sub && <small>{f.sub}</small>}</dd></div>)}
      </dl>
      {!compact && <div className={`ovw-n${s.next.done ? " done" : ""}`}><span className="k">Your next step</span>
        {s.next.to && onNext ? <button type="button" className="linklike" onClick={() => onNext(s.next.to!)}>{s.next.text} →</button> : <b>{s.next.text}</b>}</div>}
      {children}
    </section>
  );
}
