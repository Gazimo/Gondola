"use client";
import { useMemo, useState } from "react";
import { eur, groupParams, rankResorts, withMatch, standouts, riderTops, pickWeek, weekLabel, tripWeeks, PRIO, SKILL, RIDE } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";

const EST_NOTE: Record<string, string> = {
  snow: "Snow ranked by top altitude until snow history arrives",
  apres: "No bar data yet",
  price: "No priced airport within 5 h",
};

const names = (ids: string[], nameOf: (id: string) => string) => ids.map(nameOf).join(", ");

function Row({ x, pos, tags, fans, cons, nameOf, children, dim, top }: { x: any; pos: React.ReactNode; tags?: string[]; fans?: string[]; cons?: string[]; nameOf: (id: string) => string; children?: React.ReactNode; dim?: boolean; top?: boolean }) {
  const { r, c } = x;
  return (
    <li className={`r ${dim ? "vetoed" : ""} ${top ? "top" : ""}`}>
      <div className="pos">{pos}</div>
      <div><div className="rname">{r.label}</div>
        <div className="rsub">{r.countryName}{r.region ? ` · ${r.region}` : ""} · {Math.round(r.km.total)} km · top {r.maxEl?.toLocaleString("en-US") ?? "?"} m</div></div>
      <div className="score"><b>{x.match}%</b><small>match</small></div>
      <div className="rbody">
        <div className="row" style={{ gap: "6px 14px" }}><span className="money"><b>{eur(c.total)}</b></span>
          <span className="hint">per person, estimate{c.gateway ? ` · fly to ${c.gateway.code}, ${c.gateway.hours} h drive${c.gateway.flightEst ? "" : ", real recent fare"}` : ""}</span></div>
        <div className="chips">
          {(tags || []).map((t) => <span key={t} className="chip gem">★ {t}</span>)}
          {fans && fans.length > 0 && <span className="chip fan">Top 3 for {names(fans, nameOf)}</span>}
          {x.why.map((w: any) => <span key={w.k} className="chip good">+ {w.text}</span>)}
          {x.been && <span className="chip">Been there</span>}
          {(cons || []).map((t) => <span key={t} className="chip warn">{t}</span>)}
          {cons && !cons.length && <span className="chip good">Fits everyone&apos;s budget and level</span>}
        </div>
        <details><summary>Numbers behind the match</summary>
          <div className="kv">
            <span>Runs: easy / intermediate / advanced / freeride</span><span className="money">{Math.round(r.km.easy)} / {Math.round(r.km.inter)} / {Math.round(r.km.adv)} / {Math.round(r.km.free)} km</span>
            <span>Elevation</span><span className="money">{r.minEl ?? "?"}–{r.maxEl ?? "?"} m</span>
            <span>Lifts</span><span className="money">{r.lifts.total} ({r.lifts.cable} gondolas & cable cars)</span>
            <span>Snowfall, upper mountain</span><span className="money">{r.snowHist ? `${r.snowHist.snowfall} cm avg, ${r.snowHist.poor} cm poor season` : "not measured yet"}</span>
            <span>Bars within 5 km</span><span className="money">{r.bars ?? "not counted yet"}</span>
            <span>Flight ({c.gateway?.code ?? "?"}{c.gateway && !c.gateway.flightEst ? ", found recently" : ", estimate"}) + transfer</span><span className="money">{eur(c.flight)} + {eur(c.transfer)}</span>
            <span>Lift pass, {c.days} days</span><span className="money">{eur(c.pass)}{c.passSourced ? "" : " (est.)"}</span>
            <span>Rental, lodging, food</span><span className="money">{eur(c.rent)} · {eur(c.lodge)} · {eur(c.food)}</span>
            <span>Raw fit score</span><span className="money">{x.score} / 100</span>
          </div>
          {x.est.length > 0 && <p className="hint">{x.est.map((k: string) => EST_NOTE[k]).filter(Boolean).join(". ")}.</p>}
          <p className="src">Runs, lifts and elevation: OpenSkiData (© OpenStreetMap contributors). Costs are estimates except where a pass price is published{c.passSrc ? <> (<a href={c.passSrc} target="_blank" rel="noopener noreferrer">source</a>)</> : null}.</p>
        </details>
        {children}
      </div>
    </li>
  );
}

export default function Ranking({ store, bare }: { store: TripStore; bare?: boolean }) {
  const d = store.trip.details;
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const owner = store.members.find((m) => m.role === "owner")?.name || "The captain";
  const nameOf = (id: string) => (id === store.meId ? "you" : store.members.find((m) => m.id === id)?.name || "Someone");
  const [showAll, setShowAll] = useState(false);
  const [browse, setBrowse] = useState(false);
  const fares = useFares(d.home, d.week || tripWeeks(d)[0]);
  const { g, rows, tags, fans } = useMemo(() => {
    const g = groupParams(store.responses, d);
    const rows = withMatch(rankResorts(g, d));
    return { g, rows, tags: standouts(rows), fans: store.responses.length > 1 ? riderTops(store.responses, d) : {} };
  }, [store.responses, d, fares.ver]); // eslint-disable-line
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const week = d.week || pickWeek(g);
  const weeks = tripWeeks(d);
  const answered = new Set(store.responses.map((r) => r.userId));
  const missing = store.members.filter((m) => !answered.has(m.id));

  // Each rider's own limits, checked against a resort: over their budget, or few runs at their level.
  const cons = (x: any) => store.responses.flatMap((r) => {
    const out: string[] = [], n = nameOf(r.userId), t = x.r.km.total || 1;
    if (r.budget && r.budget < x.c.total) out.push(`Over ${n}'s budget (${eur(r.budget)})`);
    if (+r.skill === 1 && x.r.km.easy / t < 0.2) out.push(`Few easy runs for ${n}`);
    if (+r.skill >= 4 && (x.r.km.adv + x.r.km.free) / t < 0.15) out.push(`Tame for ${n}`);
    return out;
  });

  const locked = d.locked ? rows.find((x: any) => x.r.id === d.locked) : null;
  const list = rows.slice(0, showAll ? 40 : 12);
  if (locked && !list.includes(locked)) list.unshift(locked);
  const lock = (id: string) => { save({ stage: "locked", locked: id, week: d.week || week || undefined }); track("resort_locked", { crew: store.members.length, answered: g.n, rank: rows.findIndex((x: any) => x.r.id === id) + 1 }); };

  const crewAnswers = (
    <ul className="crewlist">
      {store.responses.map((r) => {
        const top = PRIO.filter((p: any) => (r.prio as any)?.[p.k] >= 5).map((p: any) => p.l.toLowerCase());
        return (
          <li key={r.userId}><b>{nameOf(r.userId)}</b>
            <span>{eur(r.budget)} budget · {SKILL.find((s: any) => s.v === +r.skill)?.l || "?"} · {RIDE.find((x: any) => x.v === r.ride)?.l || "Ski"}{top.length ? ` · wants ${top.join(", ")}` : ""}</span></li>
        );
      })}
    </ul>
  );

  // Once the resort is locked, this tab is a short summary; the ranking waits behind a button.
  if (locked && !browse) return (
    <section className="sec">
      {!bare && <h2>Locked in</h2>}
      {!bare && <p className="lede">{d.week ? `${weekLabel(d.week, g.nights)} · ` : ""}{isOwner ? "You picked this from the crew's surveys." : `${owner} picked this from the crew's surveys.`} Next: mark what you book in Booked.</p>}
      <ol className="rank">
        <Row x={locked} pos="🔒" tags={tags[locked.r.id]} fans={fans[locked.r.id] || []} cons={g.n ? cons(locked) : undefined} nameOf={nameOf} top />
      </ol>
      <details className="panel crewans">
        <summary>The crew&apos;s answers</summary>
        {crewAnswers}
      </details>
      <div className="row">
        <button className="btn ghost small" type="button" onClick={() => setBrowse(true)}>{isOwner ? "Change the resort or week" : "See the other resorts"}</button>
      </div>
    </section>
  );

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        {!bare && <h2>{locked ? "Locked in" : "Pick the resort"}</h2>}
        <span className="hint">{g.n ? `From ${g.n} ${g.n === 1 ? "survey" : "surveys"}` : "Neutral until surveys come in"} · {rows.length} resorts checked</span>
      </div>

      {locked ? (
        <div className="panel">
          <h3>🔒 {locked.r.label}{d.week ? ` · ${weekLabel(d.week, g.nights)}` : ""}</h3>
          <p className="hint">{eur(locked.c.total)} per person, estimate. {isOwner ? "Switch to another resort below, or unlock to start over." : ""}</p>
          <div className="row">
            <button className="btn small" type="button" onClick={() => setBrowse(false)}>Back to the summary</button>
            {isOwner && <button className="btn ghost small" type="button" onClick={() => { save({ stage: "survey", locked: undefined }); setBrowse(false); }}>Unlock the resort</button>}
          </div>
        </div>
      ) : (
        bare ? null : <p className="lede">{isOwner
          ? "The best fits for your crew, from their surveys. Each one shows what it's best at and whose limits it breaks. Lock the one you want; you don't need to wait for anyone."
          : `The best fits for the crew, from everyone's surveys. ${owner} picks the resort.`}</p>
      )}

      <div className="panel crewans">
        <h3>The crew&apos;s answers</h3>
        <ul className="crewlist">
          {store.responses.map((r) => {
            const top = PRIO.filter((p: any) => (r.prio as any)?.[p.k] >= 5).map((p: any) => p.l.toLowerCase());
            return (
              <li key={r.userId}><b>{nameOf(r.userId)}</b>
                <span>{eur(r.budget)} budget · {SKILL.find((s: any) => s.v === +r.skill)?.l || "?"} · {RIDE.find((x: any) => x.v === r.ride)?.l || "Ski"}{top.length ? ` · wants ${top.join(", ")}` : ""}</span></li>
            );
          })}
        </ul>
        {missing.length > 0 && <p className="hint">No survey yet from {missing.map((m) => nameOf(m.id)).join(", ")}. {isOwner ? "You can still pick now." : ""}</p>}
      </div>

      <div className="panel">
        <h3>Week</h3>
        {!weeks.length && <div className="hint">No candidate weeks yet. The captain adds them in Survey → Trip setup.</div>}
        <div className="chips">
          {weeks.map((w) => <span key={w} className={"chip" + (w === week ? " good" : "")}>{weekLabel(w, g.nights)} · {g.weekVotes[w] || 0} can make it</span>)}
        </div>
        {isOwner && week && <div className="row"><button className="btn ghost small" type="button" onClick={() => { save({ week }); track("week_locked"); }}>{d.week === week ? "Week locked ✓" : `Lock ${weekLabel(week, g.nights)}`}</button></div>}
      </div>

      <ol className="rank">{list.map((x: any, i: number) => {
        const id = x.r.id, isLocked = id === d.locked;
        return (
          <Row key={id} x={x} pos={isLocked ? "🔒" : rows.indexOf(x) + 1} tags={tags[id]} fans={fans[id] || []} cons={g.n ? cons(x) : undefined} nameOf={nameOf} top={isLocked || (!locked && i === 0)}>
            {isOwner && !isLocked && <div className="row"><button className={`btn small ${i === 0 && !locked ? "" : "ghost"}`} type="button" onClick={() => lock(id)}>{locked ? "Switch to this one" : "Lock this resort"}</button></div>}
          </Row>
        );
      })}</ol>
      <button className="btn ghost small" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show the top 12" : "Show the top 40"}</button>
    </section>
  );
}
