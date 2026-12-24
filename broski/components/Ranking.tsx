"use client";
import { useEffect, useMemo, useState } from "react";
import { eur, groupParams, rankResorts, withMatch, standouts, riderTops, startCandidates, tally, CANDIDATES, VOTES_EACH, pickWeek, weekLabel, tripWeeks } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import { track } from "@/lib/track";
import { useFares } from "@/lib/useFares";

const EST_NOTE: Record<string, string> = {
  snow: "Snow ranked by top altitude until snow history arrives",
  apres: "No bar data yet",
  price: "No priced airport within 5 h",
};

const names = (ids: string[], nameOf: (id: string) => string) => ids.map(nameOf).join(", ");

function Row({ x, pos, tags, fans, nameOf, children, dim, top }: { x: any; pos: React.ReactNode; tags?: string[]; fans?: string[]; nameOf: (id: string) => string; children?: React.ReactNode; dim?: boolean; top?: boolean }) {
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
          {x.over > 0 && <span className="chip warn">Over budget for {x.over}</span>}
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

export default function Ranking({ store }: { store: TripStore }) {
  const d = store.trip.details;
  const stage = d.stage || "survey";
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const owner = store.members.find((m) => m.role === "owner")?.name || "The organizer";
  const nameOf = (id: string) => (id === store.meId ? "you" : store.members.find((m) => m.id === id)?.name || "Someone");
  const [showAll, setShowAll] = useState(false);
  const fares = useFares(d.home, d.week || tripWeeks(d)[0]);
  const { g, rows, tags, fans } = useMemo(() => {
    const g = groupParams(store.responses, d);
    const rows = withMatch(rankResorts(g, d));
    return { g, rows, tags: standouts(rows), fans: store.responses.length > 1 ? riderTops(store.responses, d) : {} };
  }, [store.responses, d, fares.ver]); // eslint-disable-line
  const byId = (id: string) => rows.find((x: any) => x.r.id === id);
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const suggested = d.suggested || {};
  const week = d.week || pickWeek(g);

  // The organizer's ticks, before the vote starts: the top five plus what riders suggested.
  const defaults = () => [...new Set([...Object.keys(suggested), ...((d.shortlist || []).length ? d.shortlist! : startCandidates(rows))])].slice(0, CANDIDATES.max);
  const [picked, setPicked] = useState<string[]>(defaults);
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (!touched) setPicked(defaults()); }, [rows, d.suggested, d.shortlist]); // eslint-disable-line

  if (stage === "survey") {
    const base = rows.slice(0, showAll ? 40 : 12);
    const extra = rows.filter((x: any) => (picked.includes(x.r.id) || suggested[x.r.id]) && !base.includes(x));
    const list = [...base, ...extra];
    const mySuggestion = Object.entries(suggested).find(([, u]) => u === store.meId)?.[0];
    const toggle = (id: string) => { setTouched(true); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= CANDIDATES.max ? p : [...p, id])); };
    const suggest = (id: string) => {
      const next = Object.fromEntries(Object.entries(suggested).filter(([, u]) => u !== store.meId));
      if (mySuggestion !== id) { next[id] = store.meId!; track("resort_suggested"); }
      save({ suggested: next });
    };
    const ok = picked.length >= CANDIDATES.min && picked.length <= CANDIDATES.max && g.n > 0;
    return (
      <section className="sec">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>Pick the resorts to vote on</h2>
          <span className="hint">{g.n ? `Based on ${g.n} ${g.n === 1 ? "answer" : "answers"}` : "Neutral until answers come in"} · {rows.length} resorts checked</span>
        </div>
        <div className="steps3">
          <span className="on"><b>1</b> {isOwner ? "You pick" : `${owner} picks`} {CANDIDATES.min} to {CANDIDATES.max}</span>
          <span><b>2</b> Everyone votes: {VOTES_EACH} 👍 and 1 veto</span>
          <span><b>3</b> Lock the winner</span>
        </div>
        <p className="lede">{isOwner
          ? `These fit your crew best, from the survey answers. ★ shows what each one is best at. Tick ${CANDIDATES.min} to ${CANDIDATES.max} with different strengths for the vote.`
          : `These fit the crew best, from everyone's survey answers. ${owner} picks ${CANDIDATES.min} to ${CANDIDATES.max} for a vote. You can suggest one to add.`}</p>
        <ol className="rank">{list.map((x: any, i: number) => {
          const id = x.r.id, by = suggested[id];
          return (
            <Row key={id} x={x} pos={i < base.length ? i + 1 : "·"} tags={tags[id]} fans={fans[id]} nameOf={nameOf} top={isOwner && picked.includes(id)}>
              <div className="row">
                {by && <span className="chip fan">Suggested by {nameOf(by)}</span>}
                {isOwner
                  ? <button className={`btn small ${picked.includes(id) ? "" : "ghost"}`} type="button" aria-pressed={picked.includes(id)} disabled={!picked.includes(id) && picked.length >= CANDIDATES.max} onClick={() => toggle(id)}>{picked.includes(id) ? "✓ In the vote" : "Add to the vote"}</button>
                  : <button className={`btn small ${mySuggestion === id ? "" : "ghost"}`} type="button" aria-pressed={mySuggestion === id} onClick={() => suggest(id)}>{mySuggestion === id ? "✓ You suggested it" : "Suggest for the vote"}</button>}
              </div>
            </Row>
          );
        })}</ol>
        <button className="btn ghost small" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show the top 12" : "Show the top 40"}</button>
        {isOwner && (
          <div className="votebar">
            <span><b>{picked.length}</b> of {CANDIDATES.min}–{CANDIDATES.max} picked{picked.length ? `: ${picked.map((id) => byId(id)?.r.label).filter(Boolean).join(", ")}` : ""}</span>
            <button className="btn" type="button" disabled={!ok} onClick={() => { save({ stage: "shortlist", shortlist: picked, votes: {}, vetoes: {}, locked: undefined }); track("vote_started", { candidates: picked.length, answered: g.n, crew: store.members.length }); }}>Start the vote</button>
            {!g.n && <span className="hint">Needs at least one survey answer.</span>}
          </div>
        )}
      </section>
    );
  }

  const votes = d.votes || {};
  const vetoes = d.vetoes || {};
  const order = rows.map((x: any) => x.r.id);
  const t = tally(d.shortlist || [], votes, vetoes, order);
  const alive = t.filter((x) => !x.out.length);
  const leader = alive[0] && alive[0].up.length > 0 ? alive[0].id : undefined;
  const myVotes = (store.meId && votes[store.meId]) || [];
  const myVeto = store.meId ? vetoes[store.meId] : undefined;
  const voted = new Set([...Object.keys(votes).filter((k) => (votes[k] || []).length), ...Object.keys(vetoes).filter((k) => vetoes[k])]);
  const waiting = store.members.filter((m) => !voted.has(m.id));
  const locked = d.locked ? byId(d.locked) : null;
  const weeks = tripWeeks(d);
  const open = stage === "shortlist";
  const up = (id: string) => {
    const has = myVotes.includes(id);
    if (!has && myVotes.length >= VOTES_EACH) return;
    save({ votes: { ...votes, [store.meId!]: has ? myVotes.filter((x) => x !== id) : [...myVotes, id] }, vetoes: { ...vetoes, [store.meId!]: myVeto === id ? undefined : myVeto } });
    if (!has) track("vote_up");
  };
  const veto = (id: string) => {
    save({ vetoes: { ...vetoes, [store.meId!]: myVeto === id ? undefined : id }, votes: { ...votes, [store.meId!]: myVotes.filter((x) => x !== id) } });
    if (myVeto !== id) track("veto_used");
  };

  return (
    <section className="sec">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{stage === "locked" ? "Locked in" : "Vote on the resort"}</h2>
        {isOwner && <button className="btn ghost small" type="button" onClick={() => { if (confirm("Change the resorts? This clears everyone's votes.")) save({ stage: "survey", votes: {}, vetoes: {}, locked: undefined }); }}>Change the resorts</button>}
      </div>

      {locked && (
        <div className="panel">
          <h3>🔒 {locked.r.label}{d.week ? ` · ${weekLabel(d.week, g.nights)}` : ""}</h3>
          <p className="hint">{eur(locked.c.total)} per person, estimate. Next: flights and lodging in Travel.</p>
          {isOwner && <button className="btn ghost small" type="button" onClick={() => save({ stage: "shortlist", locked: undefined })}>Unlock</button>}
        </div>
      )}

      {open && (
        <div className="panel votehead">
          <div className="steps3">
            <span><b>1</b> {isOwner ? "You picked" : `${owner} picked`} {t.length}</span>
            <span className="on"><b>2</b> Everyone votes</span>
            <span><b>3</b> Lock the winner</span>
          </div>
          <p className="lede" style={{ margin: 0 }}>Give 👍 to up to {VOTES_EACH} resorts you&apos;d love, and veto 1 you won&apos;t go to. A vetoed resort is out. Most 👍 wins, and a tie goes to the better match.</p>
          <div className="chips">
            <span className="chip">{myVotes.length} of {VOTES_EACH} 👍 used</span>
            <span className="chip">{myVeto ? `You vetoed ${byId(myVeto)?.r.label}` : "Veto unused"}</span>
            <span className={`chip ${waiting.length ? "warn" : "good"}`}>{waiting.length ? `Waiting on ${names(waiting.map((m) => m.id), nameOf)}` : "Everyone has voted"}</span>
          </div>
        </div>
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
        {t.map((v, i) => {
          const x = byId(v.id); if (!x) return null;
          const dead = v.out.length > 0, mine = myVotes.includes(v.id);
          return (
            <Row key={v.id} x={x} pos={v.id === d.locked ? "🔒" : dead ? "✕" : i + 1} tags={tags[v.id]} fans={fans[v.id]} nameOf={nameOf} dim={dead} top={v.id === leader}>
              <div className="chips">
                {v.id === leader && !d.locked && <span className="chip good">Leading</span>}
                <span className="chip">👍 {v.up.length}{v.up.length ? ` · ${names(v.up, nameOf)}` : ""}</span>
                {dead && <span className="chip bad">Vetoed by {names(v.out, nameOf)}</span>}
              </div>
              <div className="row">
                {open && <button className={`btn small ${mine ? "" : "ghost"}`} type="button" aria-pressed={mine} disabled={dead || (!mine && myVotes.length >= VOTES_EACH)} onClick={() => up(v.id)}>{mine ? "👍 Your vote" : "👍 Vote"}</button>}
                {open && <button className="btn ghost small" type="button" aria-pressed={myVeto === v.id} onClick={() => veto(v.id)}>{myVeto === v.id ? "Take back my veto" : "Veto"}</button>}
                {isOwner && !dead && v.id !== d.locked && <button className={`btn small ${v.id === leader ? "" : "ghost"}`} type="button" onClick={() => { save({ stage: "locked", locked: v.id, week: d.week || week || undefined }); track("resort_locked", { crew: store.members.length, votes: v.up.length, leader: v.id === leader }); }}>Lock this resort</button>}
              </div>
            </Row>
          );
        })}
      </ol>
    </section>
  );
}
