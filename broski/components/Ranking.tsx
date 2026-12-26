"use client";
import { useMemo, useState } from "react";
import { eur, groupParams, rankResorts, withMatch, standouts, riderTops, pickWeek, weekLabel, stretchLabel, clean } from "@/lib/engine";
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
  const guessWeek = useMemo(() => pickWeek(groupParams(store.responses, d)) || undefined, [store.responses, d]);
  const fares = useFares(d.home, d.week || guessWeek);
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

      <CrewAnswers store={store} />

      <div className="panel">
        <h3>When</h3>
        {d.week && <p className="hint">Locked: <b>{weekLabel(d.week, g.nights)}</b></p>}
        {!when.length && <div className="hint">No overlapping free dates yet. Everyone marks when they&apos;re free in the survey.</div>}
        {when.length > 0 && <div className="whenlist">{when.map((s: any) => (
          <div className="whenrow" key={s.from}>
            <div><b>{stretchLabel(s)}</b><span className="hint">{s.count} of {g.n} can go: {s.who.map((x: string) => nameOf(x)).join(", ")}</span></div>
            {isOwner && <button className={`btn small ${d.week === s.from ? "" : "ghost"}`} type="button" onClick={() => { save({ week: s.from }); track("week_locked"); }}>{d.week === s.from ? "Locked ✓" : "Lock"}</button>}
          </div>
        ))}</div>}
      </div>

      <p className="hint legend">Circles show whose survey each resort fits best. {isOwner ? "👍 and 👎 come from the crew. You make the call." : `Like up to 3 resorts and veto one. ${owner} makes the call.`}</p>
      {voteMsg && <p className="hint" role="alert">{voteMsg}</p>}
      {!isOwner && !mine && <p className="hint">Answer the survey to like or veto resorts.</p>}
      <ol className="rank">{list.map((x: any, i: number) => {
        const id = x.r.id, isLocked = id === d.locked;
        return (
          <Row key={id} x={x} pos={isLocked ? "🔒" : rows.indexOf(x) + 1} tags={tags[id]} fans={fans[id] || []} people={people} cons={g.n ? cons(x) : undefined} nameOf={nameOf} top={isLocked || (!locked && i === 0)} dim={votes(id).vetoes.length > 0}>
            <Votes id={id} />
            {isOwner && !isLocked && <div className="row"><button className={`btn small ${i === 0 && !locked ? "" : "ghost"}`} type="button" onClick={() => lock(id)}>{locked ? "Switch to this one" : "Lock this resort"}</button></div>}
          </Row>
        );
      })}</ol>
      <button className="btn ghost small" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show the top 12" : "Show the top 40"}</button>
    </section>
  );
}
