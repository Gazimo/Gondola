"use client";
import Icon from "./Icon";
import { DEFAULT_HOME } from "@/lib/home";
import { useMemo, useState } from "react";
import { useConfirm } from "./Modal";
import { useFlights, addDays } from "@/lib/useFlights";
import { tripNights } from "@/lib/stage";
import { logEvent } from "@/lib/events";
import { eur, groupParams, rankResorts, withMatch, standouts, riderTops, pickWeek, weekLabel, stretchLabel, clean, fareFor } from "@/lib/engine";
import CrewAnswers, { Initial } from "./CrewAnswers";
import { splits, gives, voters, type Give } from "@/lib/differ";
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
          {(tags || []).map((t) => <span key={t} className="chip gem"><Icon name="star" size={12} /> {t}</span>)}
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


// One option in the decision, built to be read at a glance: the resort, four facts with icons (cost,
// dates, who can go, the flight), who gives something up as small pills, and the crew's votes as faces.
// A like or a dislike is a toggle: tap it again to take it back. Both move the option in the ranking.
function OptionCard({ x, wk, nights, stretch, n, home, label, gv, votes, isOwner, canVote, onVote, onLock, lockWhy, picked, face }: {
  x: any; wk: string | null; nights: number; stretch?: any; n: number; home: string; label: string; gv: Give[];
  votes: { likes: string[]; downs: string[]; likeNames: string[]; downNames: string[] }; isOwner: boolean; canVote: boolean;
  onVote: (kind: "like" | "down") => void; onLock: () => void; lockWhy: string; picked?: boolean; face: (id: string) => React.ReactNode;
}) {
  const gw = x.c.gateway?.code;
  const fl = useFlights(home, gw, wk || undefined, wk ? addDays(wk, nights) : undefined);
  const cheapest = fl.flights[0];
  const mine = (k: "likes" | "downs") => votes[k].includes("me");
  const [pop, setPop] = useState<"" | "like" | "down">("");
  const tap = (k: "like" | "down") => { setPop(k); setTimeout(() => setPop(""), 450); onVote(k); };
  const flight = !gw ? "No airport" : cheapest ? `${gw} from ${eur(cheapest.price)}` : `${gw} · ${x.c.gateway.hours} h`;
  const downByMe = mine("downs");
  return (
    <li className={`opt4${picked ? " picked" : ""}`}>
      <div className="o-top"><span className="rec-k">{label}</span><span className="o-match" title="How well it fits the crew">{x.match}%</span></div>
      <h3 className="rec-t">{x.r.label}<small>{x.r.countryName}</small></h3>
      <ul className="o-facts">
        <li title="Per person, estimate"><Icon name="money" size={15} /><b>{eur(x.c.total)}</b><span className="sr-only"> per person, estimate</span></li>
        <li title="Dates"><Icon name="dates" size={15} />{wk ? weekLabel(wk, nights) : "No dates yet"}</li>
        {stretch && <li title="Who can go" className={stretch.count < n ? "warn" : ""}><Icon name="users" size={15} />{stretch.count}/{n}<span className="sr-only"> ({stretch.count} of {n} can go)</span></li>}
        <li title={gw ? `Fly to ${gw}, ${x.c.gateway?.hours} h drive` : ""}><Icon name="plane" size={15} />{fl.loading ? gw : flight}</li>
      </ul>
      <div className="o-mid">
        {gv.length ? (
          <details className="o-gives">
            <summary>{gv.map((g, i) => <span key={i} className="gpill" title={g.text}><Icon name={g.icon} size={13} />{g.who}</span>)}<span className="sr-only">Who gives something up: {gv.map((g) => g.text).join(". ")}</span></summary>
            <ul>{gv.map((g, i) => <li key={i}><Icon name={g.icon} size={13} /> {g.text}</li>)}</ul>
          </details>
        ) : <p className="o-ok"><Icon name="ok" size={15} /> No one gives anything up</p>}
      </div>
      <div className="o-act">
        <div className="o-votes" aria-label={`${votes.likes.length} likes, ${votes.downs.length} dislikes`}>
          {votes.likes.length > 0 && <span className="vg"><Icon name="like" size={14} />{votes.likes.map((id) => <span key={id}>{face(id)}</span>)}<span className="sr-only">Liked by {votes.likeNames.join(", ")}</span></span>}
          {votes.downs.length > 0 && <span className="vg down"><Icon name="veto" size={14} />{votes.downs.map((id) => <span key={id}>{face(id)}</span>)}<span className="sr-only">Disliked by {votes.downNames.join(", ")}</span></span>}
        </div>
        {canVote && <>
          <button type="button" className={`vbtn2${mine("likes") ? " on" : ""}${pop === "like" ? " pop" : ""}`} aria-pressed={mine("likes")} title={mine("likes") ? "Take back your like" : "Like"} onClick={() => tap("like")}><Icon name="like" size={18} /><span className="sr-only">Like</span></button>
          <button type="button" className={`vbtn2 veto${downByMe ? " on" : ""}${pop === "down" ? " pop" : ""}`} aria-pressed={downByMe} title={downByMe ? "Take back your dislike" : "Dislike"} onClick={() => tap("down")}><Icon name="veto" size={18} /><span className="sr-only">Dislike</span></button>
        </>}
      </div>
      {isOwner && <button className="btn small o-lock" type="button" disabled={!!lockWhy} onClick={onLock}><Icon name="lock" size={15} /> Lock</button>}
      {isOwner && lockWhy && <p className="hint warn-t">{lockWhy}</p>}
    </li>
  );
}

export default function Ranking({ store, bare, onEditAnswers }: { store: TripStore; bare?: boolean; onEditAnswers?: () => void }) {
  const d = store.trip.details;
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const owner = (store.members.find((m) => m.role === "owner")?.name || "The captain").split(" ")[0];
  const nameOf = (id: string) => (id === store.meId ? "you" : store.members.find((m) => m.id === id)?.name || "Someone");
  const [dialog, ask] = useConfirm();
  const [showAll, setShowAll] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [more, setMore] = useState(false);
  // Filters to narrow the options: a country, everyone's budget, a short transfer.
  const [country, setCountry] = useState("");
  const [fitBudget, setFitBudget] = useState(false);
  const [shortHop, setShortHop] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [selWeek, setSelWeek] = useState<string | null>(null);
  const guessWeek = useMemo(() => pickWeek(groupParams(store.responses, d)) || undefined, [store.responses, d]);
  const fares = useFares(d.home || DEFAULT_HOME, d.week || guessWeek);
  const people = (id: string) => store.members.find((m) => m.id === id)?.name || "Someone";
  const mine = store.responses.find((r) => r.userId === store.meId);
  const [voteMsg, setVoteMsg] = useState("");
  // Likes and dislikes live on each rider's own answers, so two people voting at once never overwrite each
  // other. Each is a toggle, and a resort is liked or disliked, never both.
  const vote = async (id: string, kind: "like" | "down") => {
    if (!mine) return;
    let likes = [...(mine.likes || [])], downs = [...(mine.dislikes || [])];
    const [on, off] = kind === "like" ? [likes, downs] : [downs, likes];
    if (on.includes(id)) on.splice(on.indexOf(id), 1);
    else {
      if (on.length >= 5) { setVoteMsg(`You can ${kind === "like" ? "like" : "dislike"} up to 5 resorts. Take one back first.`); return; }
      on.push(id); if (off.includes(id)) off.splice(off.indexOf(id), 1);
    }
    setVoteMsg("");
    try {
      await store.saveAnswers(clean({ ...mine, likes, dislikes: downs, veto: "" }));
      track(kind === "like" ? "vote_up" : "vote_down");
    } catch { setVoteMsg("Couldn't save your vote. Try again."); }
  };
  const votes = (id: string) => ({
    likes: store.responses.filter((r) => (r.likes || []).includes(id)).map((r) => r.userId),
    downs: store.responses.filter((r) => (r.dislikes || []).includes(id) || r.veto === id).map((r) => r.userId),
  });
  const { g, rows, tags, fans } = useMemo(() => {
    const g = groupParams(store.responses, d);
    const rows = withMatch(rankResorts(g, d));
    return { g, rows, tags: standouts(rows), fans: store.responses.length > 1 ? riderTops(store.responses, d) : {} };
  }, [store.responses, d, fares.ver]); // eslint-disable-line
  const save = (patch: any) => store.updateDetails((x) => ({ ...x, ...patch }));
  const nights = tripNights(store.responses, d);
  const week = d.week || pickWeek(g);
  const when = (g.when || []).slice(0, 3);
  const answered = new Set(store.responses.map((r) => r.userId));
  const missing = store.members.filter((m) => !answered.has(m.id));

  // Who gives something up with a resort: over their budget, off their level, can't make the dates,
  // or weak on what they rated top. Shown on every option, so the trade-off is out in the open.
  const gv = (x: any, st?: any) => gives(x, store.responses, nameOf, st);
  const cons = (x: any, st?: any) => gv(x, st).map((g) => g.text);
  const face = (id: string) => <Initial id={id} name={people(id)} size={22} />;

  const locked = d.locked ? rows.find((x: any) => x.r.id === d.locked) : null;
  const lockKey = `${d.locked}|${d.week || ""}`;
  const cantGo = store.responses.filter((r) => r.cantGo && r.cantGo === lockKey).map((r) => r.userId);
  const iCant = !!mine && mine.cantGo === lockKey;
  const setCant = async (on: boolean) => {
    if (!mine) return;
    if (on && !(await ask({ title: `Can't make ${locked?.r.label || "the trip"}?`, body: <p>{owner} sees it right away and decides whether to reopen the decision. Nothing you booked is removed.</p>, yes: "I can't make it" }))) return;
    const next: any = { ...mine }; if (on) next.cantGo = lockKey; else delete next.cantGo;
    await store.saveAnswers(clean(next)); track(on ? "cant_make_it" : "can_make_it_again");
    if (on) logEvent(store, "cantgo", { resort: d.locked });
  };
  const reopen = async () => {
    if (!(await ask({ title: "Reopen the decision?", body: <p>The resort and dates unlock and everyone can vote again. What the crew already marked as booked stays.</p>, yes: "Reopen" }))) return;
    await save({ stage: "survey", locked: undefined, week: undefined, nights: undefined }); setBrowse(false);
    track("decision_reopened"); logEvent(store, "reopened", {});
  };

  // Once the resort is locked, this step is a short summary; the ranking waits behind a button.
  if (locked && !browse) return (
    <section className="sec">
      {dialog}
      {!bare && <h2>Locked in</h2>}
      {cantGo.length > 0 && (
        <div className="panel warnbox" role="status">
          <b>{cantGo.map((id) => (id === store.meId ? "You" : people(id).split(" ")[0])).join(", ")} can&apos;t make it</b>
          <p className="hint">{isOwner ? "You can reopen the decision and pick again, or keep the trip as it is." : `${owner} decides whether to reopen the decision.`}</p>
          {isOwner && <div className="row"><button className="btn small" type="button" onClick={reopen}>Reopen the decision</button></div>}
        </div>
      )}
      <ol className="rank">
        <Row x={locked} pos={<Icon name="lock" size={16} />} tags={tags[locked.r.id]} fans={fans[locked.r.id] || []} people={people} cons={g.n ? cons(locked) : undefined} nameOf={nameOf} top />
      </ol>
      <div className="row">
        {isOwner ? <>
          <button className="btn ghost small" type="button" onClick={() => setBrowse(true)}>Change the resort or week</button>
          <button className="btn ghost small" type="button" onClick={reopen}>Reopen the vote</button>
        </> : mine && (iCant
          ? <button className="btn ghost small" type="button" onClick={() => setCant(false)}>I can make it after all</button>
          : <button className="btn ghost small" type="button" onClick={() => setCant(true)}>I can&apos;t make it</button>)}
      </div>
    </section>
  );

  // The decision: Gondola's ranking for the best dates, the same for everyone. The crew likes or dislikes,
  // which moves a resort up or down; the captain locks one. Dates fewer than half
  // the crew can make can't be locked; dates that leave someone out ask first.
  const home = d.home || DEFAULT_HOME;
  const budgets = store.responses.map((r) => +r.budget || 0).filter((b) => b > 0);
  const minBudget = budgets.length ? Math.min(...budgets) : 0;
  const countries = [...new Set(rows.slice(0, 60).map((x: any) => x.r.countryName).filter(Boolean))].sort() as string[];
  // Each like lifts a resort and each dislike drops it; ties keep Gondola's order.
  const net = (x: any) => { const v = votes(x.r.id); return v.likes.length - v.downs.length; };
  const pool = rows.filter((x: any) => (!country || x.r.countryName === country) && (!fitBudget || !minBudget || x.c.total <= minBudget) && (!shortHop || (x.c.gateway && x.c.gateway.hours <= 2)))
    .map((x: any, i: number) => ({ x, s: i - 3 * net(x) })).sort((a: any, b: any) => a.s - b.s).map((o: any) => o.x);
  const shownN = more ? 12 : 6;
  const topN = pool.slice(0, shownN);
  const custom = selId ? rows.find((x: any) => x.r.id === selId) : null;
  const options = custom && !topN.includes(custom) ? [custom, ...topN.slice(0, shownN - 1)] : topN;
  const wk = selWeek || (browse && d.week) || when[0]?.from || week || null;
  const stretch = when.find((s: any) => s.from === wk);
  const lockWhy = !store.responses.length ? "Answer the survey first, so Gondola has something to rank."
    : stretch && stretch.count * 2 < g.n ? `Only ${stretch.count} of ${g.n} can go on these dates. Pick dates more of the crew can make.` : "";
  const voted = voters(store.responses);
  const lockIt = async (x: any) => {
    const v = votes(x.r.id);
    const notYet = store.members.filter((m) => answered.has(m.id) && !voted.has(m.id) && m.id !== store.meId).map((m) => m.name.split(" ")[0]);
    const out = stretch ? store.responses.filter((r) => !stretch.who.includes(r.userId)).map((r) => (r.userId === store.meId ? "you" : people(r.userId).split(" ")[0])) : [];
    const notes = [
      out.length ? `${out.join(", ")} can't make these dates.` : "",
      v.downs.length ? `${v.downs.map(nameOf).join(", ")} disliked it.` : "",
      notYet.length ? `${notYet.join(", ")} ${notYet.length === 1 ? "hasn't" : "haven't"} voted yet.` : "",
    ].filter(Boolean);
    if (notes.length && !(await ask({ title: `Lock ${x.r.label} anyway?`, body: <>{notes.map((t) => <p key={t}>{t}</p>)}<p>Everyone sees the lock right away and can say if they can&apos;t make it.</p></>, yes: "Lock it" }))) return;
    await save({ stage: "locked", locked: x.r.id, week: wk || undefined, nights });
    setBrowse(false);
    track("resort_locked", { crew: store.members.length, answered: g.n, rank: rows.indexOf(x) + 1, rec: x === rows[0], disliked: v.downs.length });
    logEvent(store, "locked", { resort: x.r.id, week: wk });
    fetch("/api/notify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ trip: store.trip.id, kind: "locked" }) }).catch(() => {});
  };
  const alts = rows.slice(0, showAll ? 40 : 8);
  const notVoted = store.members.filter((m) => answered.has(m.id) && !voted.has(m.id));
  const diff = splits(store.responses, nameOf, g);
  // Everyone votes, the captain too: the lock is the captain's, the vote is the crew's.
  const canVote = !!mine;
  const iCantMake = !!stretch && !!mine && !stretch.who.includes(store.meId || "");
  const cantMake = stretch ? store.responses.filter((r) => !stretch.who.includes(r.userId)) : [];
  const noDates = store.responses.length > 1 && !when.length;

  return (
    <section className="sec">
      {dialog}
      {missing.length > 0 && store.responses.length > 0 && <p className="hint">Waiting on {missing.map((m) => m.name.split(" ")[0]).join(", ")} to answer. The options update as answers come in.</p>}
      {!mine && <p className="hint">Answer the survey to vote on these.</p>}
      {mine && voted.has(store.meId || "") && (
        <div className="panel nextup" role="status">
          <span className="j2-i"><Icon name="ok" size={20} /></span>
          <div><b>{isOwner ? (notVoted.length ? `You voted. Waiting on ${notVoted.map((m) => m.name.split(" ")[0]).join(", ")}` : "Everyone voted. Lock the one you're going with") : `You voted. ${owner} locks the resort next`}</b>
            <span className="hint">{isOwner ? "You can lock any time; Gondola tells you who's left out." : "You'll see it here, and get an email, once it's locked. You can still change your vote."}</span></div>
        </div>
      )}
      {(noDates || cantMake.length > 0) && (
        <div className="panel datefix">
          <span className="j2-i"><Icon name="dates" size={20} /></span>
          <div className="grow"><b>{noDates ? "No dates work for everyone together yet" : `${cantMake.map((r) => (r.userId === store.meId ? "You" : people(r.userId).split(" ")[0])).join(", ")} can't make ${stretch ? stretchLabel(stretch) : "these dates"}`}</b>
            <span className="hint">{noDates ? "Widen the dates you marked, or pick the stretch most of you can make." : isOwner ? "Try other dates below, ask them to widen their dates, or lock anyway." : "Try other dates below, or widen the dates you marked."}</span>
            <div className="row">
              {(iCantMake || noDates) && onEditAnswers && <button className="btn small" type="button" onClick={onEditAnswers}>Change my dates</button>}
              {when.length > 1 && <button className="btn ghost small" type="button" onClick={() => document.getElementById("other-dates")?.setAttribute("open", "")}>See other dates</button>}
            </div>
          </div>
        </div>
      )}
      {store.responses.length > 1 && (
        <div className="panel differ">
          <h3>Where you differ</h3>
          {diff.length ? <ul className="dchips">{diff.map((x) => <li key={x.text} title={x.text}><span aria-hidden><Icon name={x.icon} size={15} /></span>{x.short}<span className="sr-only">. {x.text}</span></li>)}</ul>
            : <p className="o-ok"><Icon name="ok" size={15} /> You agree on budget, dates, level and what matters</p>}
        </div>
      )}
      <div className="pick-bar">
        {answered.size > 0 && <div className={`votecount${notVoted.length ? "" : " done"}`} role="status">
          <Icon name="vote" size={16} /><b>{voted.size}/{answered.size} voted</b>
          <span className="vdots">{store.members.filter((m) => answered.has(m.id)).map((m) => <span key={m.id} className={voted.has(m.id) ? "in" : ""}>{face(m.id)}</span>)}</span>
          {notVoted.length > 0 && <span className="sr-only"> · waiting on {notVoted.map((m) => (m.id === store.meId ? "you" : m.name.split(" ")[0])).join(", ")}</span>}
        </div>}
        <div className="filters" role="group" aria-label="Filter the options">
          <label className="fsel"><Icon name="filter" size={14} /><select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country"><option value="">All countries</option>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          {minBudget > 0 && <button type="button" className={`fchip${fitBudget ? " on" : ""}`} aria-pressed={fitBudget} onClick={() => setFitBudget(!fitBudget)}><Icon name="wallet" size={14} /> In everyone&apos;s budget</button>}
          <button type="button" className={`fchip${shortHop ? " on" : ""}`} aria-pressed={shortHop} onClick={() => setShortHop(!shortHop)}><Icon name="car" size={14} /> Transfer under 2 h</button>
          {(country || fitBudget || shortHop) && <button type="button" className="linklike" onClick={() => { setCountry(""); setFitBudget(false); setShortHop(false); }}>Clear</button>}
        </div>
      </div>
      {canVote && <p className="hint votehint"><Icon name="like" size={14} /> moves a resort up, <Icon name="veto" size={14} /> moves it down. Tap again to take it back.</p>}
      {browse && locked && <div className="row"><span className="hint">Changing the pick. {locked.r.label} stays locked until you lock another.</span><button className="btn ghost small" type="button" onClick={() => setBrowse(false)}>Keep {locked.r.label}</button></div>}
      {!options.length ? <div className="panel"><p className="hint">{rows.length ? "No resort matches these filters. Clear one to see more." : "No resorts to show yet."}</p></div> : (
        <ol className="opts4">
          {options.map((x: any, i: number) => (
            <OptionCard key={x.r.id} x={x} wk={wk} nights={nights} stretch={stretch} n={g.n} home={home}
              label={x === custom ? "Your choice" : x === rows[0] ? "Gondola's pick" : i === 0 && net(x) > 0 ? "The crew's favorite" : `Option ${i + 1}`}
              gv={gv(x, stretch)} votes={{ likes: votes(x.r.id).likes.map((id) => (id === store.meId ? "me" : id)), downs: votes(x.r.id).downs.map((id) => (id === store.meId ? "me" : id)), likeNames: votes(x.r.id).likes.map(nameOf), downNames: votes(x.r.id).downs.map(nameOf) }} face={(id) => face(id === "me" ? store.meId! : id)}
              isOwner={isOwner} canVote={canVote} onVote={(k) => vote(x.r.id, k)} onLock={() => lockIt(x)} lockWhy={lockWhy} picked={locked === x} />
          ))}
        </ol>
      )}
      {pool.length > 6 && <button className="btn ghost small" type="button" onClick={() => setMore(!more)}>{more ? "Show fewer options" : "Show 6 more options"}</button>}
      {voteMsg && <p className="hint" role="alert">{voteMsg}</p>}

      {when.length > 1 && <details className="panel alt" id="other-dates" open={!!lockWhy && when.length > 1}><summary>Other dates</summary>
        <ul className="pick-l">{when.map((s: any) => (
          <li key={s.from}><button type="button" aria-pressed={wk === s.from} onClick={() => setSelWeek(s.from)}>
            <span className="grow"><b>{stretchLabel(s)}</b><span className="hint">{s.count} of {g.n} can go</span></span>{wk === s.from && <span className="pick-ok"><Icon name="check" size={14} /></span>}</button></li>
        ))}</ul>
      </details>}

      {isOwner && <details className="panel alt"><summary>Pick another resort</summary>
        <ul className="pick-l">{alts.map((x: any, i: number) => (
          <li key={x.r.id}><button type="button" aria-pressed={custom === x} onClick={() => setSelId(x.r.id)}>
            <span className="pick-n">{i + 1}</span><span className="grow"><b>{x.r.label}</b><span className="hint">{eur(x.c.total)} · {x.r.countryName}</span></span><span className="pick-m">{x.match}%</span>{custom === x && <span className="pick-ok"><Icon name="check" size={14} /></span>}</button></li>
        ))}</ul>
        <button className="quiet" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : "Show the top 40"}</button>
      </details>}

      <CrewAnswers store={store} />
    </section>
  );
}
