"use client";
import { useMemo, useState } from "react";
import { eur, groupParams, rankResorts, withMatch, standouts, riderTops, pickWeek, weekLabel, stretchLabel, clean, fareFor } from "@/lib/engine";
import CrewAnswers, { Initial } from "./CrewAnswers";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";

const EST_NOTE: Record<string, string> = {
  snow: "Snow ranked by top altitude until snow history arrives",
  apres: "No bar data yet",
  price: "No priced airport within 5 h",
};

const names = (ids: string[], nameOf: (id: string) => string) => ids.map(nameOf).join(", ");

function Row({ x, pos, tags, fans, cons, nameOf, children, dim, top, people }: { x: any; pos: React.ReactNode; tags?: string[]; fans?: string[]; cons?: string[]; nameOf: (id: string) => string; children?: React.ReactNode; dim?: boolean; top?: boolean; people?: (id: string) => string }) {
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
          {x.why.filter((w: any) => w.k !== "price").map((w: any) => <span key={w.k} className="chip good">{w.text}</span>)}
          {x.been && <span className="chip">Been there</span>}
          {(cons || []).map((t) => <span key={t} className="chip warn">{t}</span>)}
          {cons && !cons.length && <span className="chip good">Fits everyone&apos;s budget and level</span>}
        </div>
        {fans && fans.length > 0 && people && <div className="bestfit"><span>Best fit for</span>{fans.map((id) => <Initial key={id} id={id} name={people(id)} size={20} />)}<span className="sr-only">{names(fans, nameOf)}</span></div>}
        <details><summary>Numbers behind the match</summary>
          <div className="kv2">
            <div className="full"><small>Runs, km</small><div className="runs">
              <span className="run e">{Math.round(r.km.easy)} easy</span><span className="run i">{Math.round(r.km.inter)} intermediate</span><span className="run a">{Math.round(r.km.adv)} advanced</span><span className="run f">{Math.round(r.km.free)} freeride</span></div></div>
            <div><small>Elevation</small><b>{r.minEl?.toLocaleString("en-US") ?? "?"}–{r.maxEl?.toLocaleString("en-US") ?? "?"} m</b></div>
            <div><small>Lifts</small><b>{r.lifts.total}</b> <span className="hint">({r.lifts.cable} gondolas)</span></div>
            <div><small>Snowfall, average</small><b>{r.snowHist ? `${r.snowHist.snowfall} cm` : "Not measured"}</b></div>
            <div><small>Snowfall, poor season</small><b>{r.snowHist ? `${r.snowHist.poor} cm` : "Not measured"}</b></div>
            <div><small>Bars within 5 km</small><b>{r.bars ?? "Not counted"}</b></div>
            <div><small>Flight + transfer</small><b>{eur(c.flight)} + {eur(c.transfer)}</b> <span className="hint">{c.gateway?.code ?? "?"}{c.gateway && !c.gateway.flightEst ? ", found recently" : ", estimate"}</span></div>
            <div><small>Lift pass, {c.days} days</small><b>{eur(c.pass)}</b>{c.passSourced ? null : <span className="hint"> est.</span>}</div>
            <div><small>Rental · lodging · food</small><b>{eur(c.rent)} · {eur(c.lodge)} · {eur(c.food)}</b></div>
            <div><small>Fit score</small><b>{x.score} / 100</b></div>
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
  const [selId, setSelId] = useState<string | null>(null);
  const [selWeek, setSelWeek] = useState<string | null>(null);
  const guessWeek = useMemo(() => pickWeek(groupParams(store.responses, d)) || undefined, [store.responses, d]);
  const fares = useFares(d.home || "TLV", d.week || guessWeek);
  const people = (id: string) => store.members.find((m) => m.id === id)?.name || "Someone";
  const mine = store.responses.find((r) => r.userId === store.meId);
  const [voteMsg, setVoteMsg] = useState("");
  // Likes and vetoes live on each rider's own answers, so two people voting at once never overwrite each other.
  const vote = async (id: string, kind: "like" | "veto") => {
    if (!mine) return;
    let likes = [...(mine.likes || [])], veto = mine.veto || "";
    if (kind === "like") {
      if (likes.includes(id)) likes = likes.filter((x) => x !== id);
      else { if (likes.length >= 3) { setVoteMsg("You can like up to 3 resorts. Remove one first."); return; } likes.push(id); if (veto === id) veto = ""; }
    } else { veto = veto === id ? "" : id; likes = likes.filter((x) => x !== id); }
    setVoteMsg("");
    try { await store.saveAnswers(clean({ ...mine, likes, veto })); track(kind === "like" ? "vote_up" : "veto_used"); }
    catch { setVoteMsg("Couldn't save your vote. Try again."); }
  };
  const votes = (id: string) => ({
    likes: store.responses.filter((r) => (r.likes || []).includes(id)).map((r) => r.userId),
    vetoes: store.responses.filter((r) => r.veto === id).map((r) => r.userId),
  });
  const Votes = ({ id }: { id: string }) => {
    const v = votes(id), iLike = v.likes.includes(store.meId || ""), iVeto = v.vetoes.includes(store.meId || "");
    const canVote = !isOwner && !!mine;
    if (!canVote && !v.likes.length && !v.vetoes.length) return null;
    return (
      <div className="votes">
        {canVote ? <>
          <button type="button" className={`vbtn${iLike ? " on" : ""}`} aria-pressed={iLike} onClick={() => vote(id, "like")}>👍 {v.likes.length || ""}<span className="sr-only"> Like</span></button>
          <button type="button" className={`vbtn veto${iVeto ? " on" : ""}`} aria-pressed={iVeto} onClick={() => vote(id, "veto")}>👎 {v.vetoes.length || ""}<span className="sr-only"> Veto</span></button>
        </> : <>
          {v.likes.length > 0 && <span className="vcount">👍 {v.likes.length}</span>}
          {v.vetoes.length > 0 && <span className="vcount veto">👎 {v.vetoes.length}</span>}
        </>}
        {(v.likes.length > 0 || v.vetoes.length > 0) && <span className="hint vwho">{[v.likes.length ? `Liked by ${v.likes.map((x) => nameOf(x)).join(", ")}` : "", v.vetoes.length ? `Vetoed by ${v.vetoes.map((x) => nameOf(x)).join(", ")}` : ""].filter(Boolean).join(" · ")}</span>}
      </div>
    );
  };
  const { g, rows, tags, fans } = useMemo(() => {
    const g = groupParams(store.responses, d);
    const rows = withMatch(rankResorts(g, d));
    return { g, rows, tags: standouts(rows), fans: store.responses.length > 1 ? riderTops(store.responses, d) : {} };
  }, [store.responses, d, fares.ver]); // eslint-disable-line
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const week = d.week || pickWeek(g);
  const when = (g.when || []).slice(0, 3);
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

  // Once the resort is locked, this tab is a short summary; the ranking waits behind a button.
  if (locked && !browse) return (
    <section className="sec">
      {!bare && <h2>Locked in</h2>}
      {!bare && <p className="lede">{d.week ? `${weekLabel(d.week, g.nights)} · ` : ""}{isOwner ? "You picked this from the crew's surveys." : `${owner} picked this from the crew's surveys.`} Next: mark what you book in Booked.</p>}
      <ol className="rank">
        <Row x={locked} pos="🔒" tags={tags[locked.r.id]} fans={fans[locked.r.id] || []} people={people} cons={g.n ? cons(locked) : undefined} nameOf={nameOf} top />
      </ol>
      <CrewAnswers store={store} />
      <div className="row">
        <button className="btn ghost small" type="button" onClick={() => setBrowse(true)}>{isOwner ? "Change the resort or week" : "See the other resorts"}</button>
      </div>
    </section>
  );

  // Gondola's pick: one resort and one week, worked out from everyone's answers, with one Lock.
  // Where recent fares are known, a resort with flights found that month comes first.
  const home = d.home || "TLV";
  const hasFare = (x: any) => !!x.c.gateway && !x.c.gateway.flightEst;
  const okRows = rows.filter((x: any) => !votes(x.r.id).vetoes.length);
  const best = (fares.live && fares.n ? okRows.find(hasFare) : null) || okRows[0] || rows[0];
  const sel = rows.find((x: any) => x.r.id === (selId || (browse && d.locked) || "")) || best;
  const wk = selWeek || (browse && d.week) || when[0]?.from || week || null;
  const stretch = when.find((s: any) => s.from === wk);
  const fare = sel?.c.gateway ? fareFor(home, sel.c.gateway.code) : null;
  const flightLine = !fares.live || !sel?.c.gateway ? "" : fare?.live
    ? `${fare.direct ? "Direct flights" : fare.direct === false ? "Flights with a stop" : "Flights"} to ${sel.c.gateway.code} seen recently from ${eur(fare.amount)}`
    : `No recent fares seen to ${sel.c.gateway.code} that month`;
  const lockIt = () => { if (!sel) return; save({ stage: "locked", locked: sel.r.id, week: wk || undefined }); setBrowse(false); track("resort_locked", { crew: store.members.length, answered: g.n, rank: rows.indexOf(sel) + 1, rec: sel === best }); };
  const c0 = sel ? cons(sel) : [];
  const v0 = sel ? votes(sel.r.id) : { likes: [], vetoes: [] };
  const alts = rows.slice(0, showAll ? 40 : 8);

  return (
    <section className="sec">
      {!sel ? <div className="panel"><p className="hint">No resorts to show yet.</p></div> : <div className="panel rec">
        <span className="rec-k">{browse ? "Change the pick" : sel === best ? "Gondola's pick" : "Your choice"}</span>
        <h3 className="rec-t">{sel.r.label}</h3>
        <p className="rec-w">{wk ? weekLabel(wk, g.nights) : "Dates not set yet"}{stretch ? ` · ${stretch.count} of ${g.n} can go` : ""}</p>
        <ul className="rec-f">
          <li><b>{eur(sel.c.total)}</b> per person, estimate</li>
          {flightLine && <li>{flightLine}</li>}
          <li className={c0.length ? "warn" : "good"}>{c0.length ? c0.join(" · ") : "Fits everyone's budget and level"}</li>
          {isOwner && (v0.likes.length > 0 || v0.vetoes.length > 0) && <li>{[v0.likes.length ? `Liked by ${v0.likes.map(nameOf).join(", ")}` : "", v0.vetoes.length ? `Vetoed by ${v0.vetoes.map(nameOf).join(", ")}` : ""].filter(Boolean).join(" · ")}</li>}
        </ul>
        {isOwner ? <button className="btn" type="button" onClick={lockIt}>{browse ? "Switch to this" : "Lock it"}</button>
          : <><p className="hint">{owner} locks the trip.</p><Votes id={sel.r.id} /></>}
        {browse && <button className="quiet" type="button" onClick={() => setBrowse(false)}>Keep {locked?.r.label}</button>}
        {voteMsg && <p className="hint" role="alert">{voteMsg}</p>}
      </div>}

      {when.length > 1 && <details className="panel alt"><summary>Other dates</summary>
        <ul className="pick-l">{when.map((s: any) => (
          <li key={s.from}><button type="button" aria-pressed={wk === s.from} onClick={() => setSelWeek(s.from)}>
            <span className="grow"><b>{stretchLabel(s)}</b><span className="hint">{s.count} of {g.n} can go</span></span>{wk === s.from && <span className="pick-ok">✓</span>}</button></li>
        ))}</ul>
      </details>}

      <details className="panel alt"><summary>Other resorts</summary>
        <ul className="pick-l">{alts.map((x: any, i: number) => (
          <li key={x.r.id} className={votes(x.r.id).vetoes.length ? "vetoed" : ""}><button type="button" aria-pressed={sel === x} onClick={() => setSelId(x.r.id)}>
            <span className="pick-n">{i + 1}</span><span className="grow"><b>{x.r.label}</b><span className="hint">{eur(x.c.total)} · {x.r.countryName}</span></span><span className="pick-m">{x.match}%</span>{sel === x && <span className="pick-ok">✓</span>}</button></li>
        ))}</ul>
        <button className="quiet" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : "Show the top 40"}</button>
      </details>

      <CrewAnswers store={store} />
    </section>
  );
}
