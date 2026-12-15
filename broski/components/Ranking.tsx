"use client";
import { useMemo } from "react";
import { CRIT_LABEL, eur, groupParams, rankResorts, isGem } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

export default function Ranking({ store }: { store: TripStore }) {
  const locked = store.trip.details.locked;
  const history = store.trip.details.history || {};
  const nameOf = (r: any) => store.members.find((m) => m.id === r.userId)?.name || r.name || "Someone";
  const { g, rows } = useMemo(() => {
    const g = groupParams(store.responses);
    const ranked = rankResorts(g, history).map((x: any, i: number) => ({ ...x, pos: i + 1 }));
    const li = ranked.findIndex((x: any) => x.r.id === locked);
    if (li > 0) ranked.unshift(ranked.splice(li, 1)[0]);
    return { g, rows: ranked };
  }, [store.responses, locked, history]);

  const lock = (id: string | undefined) => store.updateDetails((d) => ({ ...d, locked: id }));
  const style = ({ apt: "apartment", hotel: "spa hotel", both: "apartment + spa" } as any)[g.style];

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>Ranking</h2>
        <span className="hint">{g.n ? `${g.n} answered` : "Neutral weights until answers come in"}</span>
      </div>
      <ol className="rank">
        {rows.map((x: any) => {
          const { r, c } = x; const isLocked = r.id === locked;
          const top = Object.entries(x.contrib as Record<string, number>).sort((a, b) => b[1] - a[1]);
          return (
            <li key={r.id} className={`r ${isLocked ? "locked" : ""} ${x.vetoedBy.length ? "vetoed" : ""}`}>
              <div className="pos">{isLocked ? "🔒" : x.pos}</div>
              <div><div className="rname">{r.name}</div><div className="rsub">{r.country} · {r.runs.br} km blue+red · top {r.top.toLocaleString("en-US")} m</div></div>
              <div className="score"><b>{x.score}</b><small>/ 100</small></div>
              <div className="rbody">
                <div className="row" style={{ gap: "6px 14px" }}><span className="money"><b>{eur(c.total)}</b></span><span className="hint">per person · {g.nights} nights · {style}</span></div>
                <div className="chips">
                  {isLocked && <span className="chip good">🔒 Locked in · #{x.pos} by the votes</span>}
                  {x.vetoedBy.length > 0 && <span className="chip bad">Vetoed by {x.vetoedBy.map(nameOf).join(", ")}</span>}
                  {isGem(r) && <span className="chip gem">Hidden gem</span>}
                  {(history[r.id] || []).length > 0 && <span className="chip">Been: {history[r.id].join(", ")}</span>}
                  {g.budgets.length > 0 && (x.over ? <span className="chip warn">Over budget for {x.over} of {g.budgets.length}</span> : <span className="chip good">Within everyone&apos;s budget</span>)}
                  {top.slice(0, 2).filter((t) => t[1] > 0).map((t) => <span key={t[0]} className="chip good">+ {CRIT_LABEL[t[0]]}</span>)}
                </div>
                <details><summary>Cost breakdown</summary>
                  <div className="kv">
                    <span>Flight ({r.air})</span><span className="money">{eur(c.flight)}</span>
                    <span>Transfer</span><span className="money">{eur(c.transfer)}</span>
                    <span>Lift pass, {c.days} days</span><span className="money">{eur(c.pass)}</span>
                    <span>Rental</span><span className="money">{eur(c.rent)}</span>
                    <span>Lodging</span><span className="money">{eur(c.lodge)}</span>
                    <span>Food & drink</span><span className="money">{eur(c.food)}</span>
                  </div>
                  <p className="hint">{r.note}</p>
                </details>
                <div className="row"><button className="btn ghost small" type="button" onClick={() => lock(isLocked ? undefined : r.id)}>{isLocked ? "Unlock" : "🔒 Lock this resort"}</button></div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
