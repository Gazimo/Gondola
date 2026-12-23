"use client";
import { useMemo, useState } from "react";
import { eur, groupParams, rankResorts, makeShortlist, pickWeek, weekLabel, tripWeeks, SHORTLIST_SIZE } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";

const EST_NOTE: Record<string, string> = {
  snow: "Snow ranked by top altitude until snow history arrives",
  apres: "No bar data yet",
  price: "No priced airport within 5 h",
};

function Row({ x, pos, children, dim }: { x: any; pos: React.ReactNode; children?: React.ReactNode; dim?: boolean }) {
  const { r, c } = x;
  return (
    <li className={`r ${dim ? "vetoed" : ""}`}>
      <div className="pos">{pos}</div>
      <div><div className="rname">{r.label}</div>
        <div className="rsub">{r.countryName}{r.region ? ` · ${r.region}` : ""} · {Math.round(r.km.total)} km · top {r.maxEl?.toLocaleString("en-US") ?? "?"} m</div></div>
      <div className="score"><b>{x.score}</b><small>/ 100</small></div>
      <div className="rbody">
        <div className="row" style={{ gap: "6px 14px" }}><span className="money"><b>{eur(c.total)}</b></span>
          <span className="hint">per person, estimate{c.gateway ? ` · fly to ${c.gateway.code}, ${c.gateway.hours} h drive${c.gateway.flightEst ? "" : ", real recent fare"}` : ""}</span></div>
        <div className="chips">
          {x.why.map((w: any) => <span key={w.k} className="chip good">+ {w.text}</span>)}
          {x.been && <span className="chip">Been there</span>}
          {x.over > 0 && <span className="chip warn">Over budget for {x.over}</span>}
        </div>
        <details><summary>Numbers behind the score</summary>
          <div className="kv">
            <span>Runs: easy / intermediate / advanced / freeride</span><span className="money">{Math.round(r.km.easy)} / {Math.round(r.km.inter)} / {Math.round(r.km.adv)} / {Math.round(r.km.free)} km</span>
            <span>Elevation</span><span className="money">{r.minEl ?? "?"}–{r.maxEl ?? "?"} m</span>
            <span>Lifts</span><span className="money">{r.lifts.total} ({r.lifts.cable} gondolas & cable cars)</span>
            <span>Snowfall, upper mountain</span><span className="money">{r.snowHist ? `${r.snowHist.snowfall} cm avg, ${r.snowHist.poor} cm poor season` : "not measured yet"}</span>
            <span>Bars within 5 km</span><span className="money">{r.bars ?? "not counted yet"}</span>
            <span>Flight ({c.gateway?.code ?? "?"}{c.gateway && !c.gateway.flightEst ? ", found recently" : ", estimate"}) + transfer</span><span className="money">{eur(c.flight)} + {eur(c.transfer)}</span>
            <span>Lift pass, {c.days} days</span><span className="money">{eur(c.pass)}{c.passSourced ? "" : " (est.)"}</span>
            <span>Rental, lodging, food</span><span className="money">{eur(c.rent)} · {eur(c.lodge)} · {eur(c.food)}</span>
          </div>
          {x.est.length > 0 && <p className="hint">{x.est.map((k: string) => EST_NOTE[k]).filter(Boolean).join(". ")}.</p>}
          <p className="src">Runs, lifts and elevation: OpenSkiData (© OpenStreetMap contributors). Costs are estimates except where a pass price is published{c.passSrc ? <> (<a href={c.passSrc} target="_blank" rel="noopener noreferrer">source</a>)</> : null}.</p>
        </details>
        {children}
      </div>
    </li>
  );
}

export default function Ranking({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const stage = d.stage || "survey";
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const nameOf = (id: string) => store.members.find((m) => m.id === id)?.name || "Someone";
  const [showAll, setShowAll] = useState(false);
  const fares = useFares(d.home, d.week || tripWeeks(d)[0]);
  const { g, rows } = useMemo(() => {
    const g = groupParams(store.responses, d);
    return { g, rows: rankResorts(g, d) };
  }, [store.responses, d, fares.ver]); // eslint-disable-line
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const vetoes = d.vetoes || {};
  const vetoedBy = (id: string) => Object.entries(vetoes).filter(([, v]) => v === id).map(([u]) => nameOf(u));
  const myVeto = store.meId ? vetoes[store.meId] : undefined;
  const week = d.week || pickWeek(g);

  if (stage === "survey") {
    const list = rows.slice(0, showAll ? 40 : 12);
    return (
      <section className="sec">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>Ranking</h2>
          <span className="hint">{g.n ? `${g.n} answered` : "Neutral weights until answers come in"} · {rows.length} resorts</span>
        </div>
        <p className="lede">Live ranking of every Alpine ski area with 30 km of runs or more. Next, the organizer makes a shortlist of {SHORTLIST_SIZE}, and then everyone gets one veto.</p>
        {isOwner && <div className="row"><button className="btn" type="button" disabled={!g.n} onClick={() => { save({ stage: "shortlist", shortlist: makeShortlist(g, d), vetoes: {} }); track("shortlist_made", { answered: g.n, crew: store.members.length }); }}>Make the shortlist ({SHORTLIST_SIZE})</button>
          {!g.n && <span className="hint">Needs at least one answer.</span>}</div>}
        {!isOwner && <div className="editing">Vetoes open once {store.members.find((m) => m.role === "owner")?.name || "the organizer"} makes the shortlist.</div>}
        <ol className="rank">{list.map((x: any, i: number) => <Row key={x.r.id} x={x} pos={i + 1} />)}</ol>
        <button className="btn ghost small" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show top 12" : "Show top 40"}</button>
      </section>
    );
  }

  const short = rows.filter((x: any) => (d.shortlist || []).includes(x.r.id));
  const alive = short.filter((x: any) => vetoedBy(x.r.id).length === 0);
  const dead = short.filter((x: any) => vetoedBy(x.r.id).length > 0);
  const locked = d.locked ? rows.find((x: any) => x.r.id === d.locked) : null;
  const weeks = tripWeeks(d);

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{stage === "locked" ? "Locked in" : "Shortlist"}</h2>
        {isOwner && <button className="btn ghost small" type="button" onClick={() => save({ stage: "survey", shortlist: [], vetoes: {}, locked: undefined })}>Start over</button>}
      </div>

      {locked && (
        <div className="panel">
          <h3>🔒 {locked.r.label}{d.week ? ` · ${weekLabel(d.week, g.nights)}` : ""}</h3>
          <p className="hint">{eur(locked.c.total)} per person, estimate. Next: flights and lodging in Travel.</p>
          {isOwner && <button className="btn ghost small" type="button" onClick={() => save({ stage: "shortlist", locked: undefined })}>Unlock</button>}
        </div>
      )}

      {stage === "shortlist" && (
        <p className="lede">Everyone can veto one resort. A vetoed resort is out. {myVeto ? `Your veto: ${rows.find((x: any) => x.r.id === myVeto)?.r.label}.` : "You haven't used your veto."}</p>
      )}

      <div className="panel">
        <h3>Week</h3>
        {!weeks.length && <div className="hint">No candidate weeks yet. The organizer adds them in Survey → Trip setup.</div>}
        <div className="chips">
          {weeks.map((w) => <span key={w} className={"chip" + (w === week ? " good" : "")}>{weekLabel(w, g.nights)} · {g.weekVotes[w] || 0} {(g.weekVotes[w] || 0) === 1 ? "vote" : "votes"}</span>)}
        </div>
        {isOwner && week && <div className="row"><button className="btn ghost small" type="button" onClick={() => { save({ week }); track("week_locked"); }}>{d.week === week ? "Week locked ✓" : `Lock ${weekLabel(week, g.nights)}`}</button></div>}
      </div>

      <ol className="rank">
        {alive.map((x: any, i: number) => (
          <Row key={x.r.id} x={x} pos={x.r.id === d.locked ? "🔒" : i + 1}>
            <div className="row">
              {stage === "shortlist" && <button className="btn ghost small" type="button" onClick={() => { save({ vetoes: { ...vetoes, [store.meId!]: myVeto === x.r.id ? undefined : x.r.id } }); if (myVeto !== x.r.id) track("veto_used"); }}>{myVeto === x.r.id ? "Take back my veto" : "Veto"}</button>}
              {isOwner && x.r.id !== d.locked && <button className="btn small" type="button" onClick={() => { save({ stage: "locked", locked: x.r.id, week: d.week || week || undefined }); track("resort_locked", { crew: store.members.length }); }}>Lock this resort</button>}
            </div>
          </Row>
        ))}
        {dead.map((x: any) => (
          <Row key={x.r.id} x={x} pos="✕" dim>
            <div className="chips"><span className="chip bad">Vetoed by {vetoedBy(x.r.id).join(", ")}</span></div>
            {myVeto === x.r.id && stage === "shortlist" && <button className="btn ghost small" type="button" onClick={() => save({ vetoes: { ...vetoes, [store.meId!]: undefined } })}>Take back my veto</button>}
          </Row>
        ))}
      </ol>
    </section>
  );
}
