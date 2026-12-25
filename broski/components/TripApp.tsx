"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTrip } from "@/lib/useTrip";
import type { Trip } from "@/lib/types";
import Survey, { Setup } from "./Survey";
import Ranking from "./Ranking";
import Resorts from "./Resorts";
import Bookings from "./Bookings";
import Costs from "./Costs";
import Crew, { PlayerCard } from "./Crew";
import Snow from "./Snow";
import Travel from "./Travel";
import TripMenu, { wizardIndex } from "./TripSettings";
import AccountMenu from "./AccountMenu";
import Live from "./Live";
import Climb, { STEPS } from "./Climb";
import { track } from "@/lib/track";
import { ALL_TABS, AFTER_LOCK, tripStage, tripNights } from "@/lib/stage";
import { stillOpen } from "@/lib/booked";
import { byId, weekLabel } from "@/lib/engine";


type Props = { mode: "demo" } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  const [copied, setCopied] = useState(false);
  const d = store.trip.details;
  const ts = tripStage(d, store.members, store.responses);
  const reached = wizardIndex(store);
  const [step, setStep] = useState(reached);
  const [page, setPage] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [party, setParty] = useState<null | "locked" | "card" | "booked">(null);
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const captain = store.members.find((m) => m.role === "owner")?.name || "The captain";
  const resortName = d.locked ? (byId(d.locked) as any)?.label : "";
  const mine = store.responses.some((r) => r.userId === store.meId);
  const open = stillOpen(d.bookings || [], store.members);
  const riders = `${store.members.length} ${store.members.length === 1 ? "rider" : "riders"}`;

  // Follow the trip forward when it reaches a new step, and celebrate the big moments.
  // Nothing fires on the first load, only on changes while the page is open.
  const seen = useRef<{ reached: number; mine: boolean; open: number } | null>(null);
  useEffect(() => {
    if (!store.loaded) return;
    const prev = seen.current;
    seen.current = { reached, mine, open: open.length };
    if (!prev) { setStep(reached); return; }
    if (reached > prev.reached) { setStep(reached); setPage(null); window.scrollTo({ top: 0, behavior: "smooth" }); if (reached === 3 && prev.reached < 3) setParty("locked"); }
    if (mine && !prev.mine) setParty("card");
    if (reached >= 3 && prev.open > 0 && open.length === 0) setParty("booked");
  }, [store.loaded, reached, mine, open.length]); // eslint-disable-line

  const canOpen = (i: number) => i <= Math.max(reached, 1) && !(i >= 3 && !d.locked);
  const toStep = (i: number) => { setStep(i); setPage(null); setMenu(false); store.setTab(STEPS[i]); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const toPage = (k: string) => { setPage(k); setMenu(false); store.setTab(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  // Older parts of the app still say where to go by tab name.
  const go = (t: string, setup?: boolean) => {
    if (setup) return toStep(0);
    const map: Record<string, number> = { survey: 1, rank: 2, bookings: 3 };
    if (t in map) toStep(map[t]); else toPage(t);
  };

  useEffect(() => { if (store.live) track("trip_opened", { crew: store.members.length, stage: d.stage || "survey" }); }, [store.trip.id]); // eslint-disable-line
  const [inviteUrl, setInviteUrl] = useState("");
  useEffect(() => { if (store.trip.joinCode) setInviteUrl(`${location.origin}/join/${store.trip.joinCode}`); }, [store.trip.joinCode]);
  const invite = async () => {
    if (!inviteUrl) return;
    track("invite_copied", { crew: store.members.length });
    try { await navigator.clipboard.writeText(inviteUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt("Invite link", inviteUrl); }
  };
  const nudge = reached < 3 ? `Ski trip "${store.trip.name}": answer the 2-minute survey so we can pick a resort 🏂 ${inviteUrl}`
    : `Ski trip "${store.trip.name}" is locked in! Check flights and lodging 🎿 ${inviteUrl}`;
  const waNudge = store.live && inviteUrl ? <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(nudge)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("nudge_whatsapp", { stage: reached })}>{store.members.length < 2 ? "Invite on WhatsApp" : "Nudge on WhatsApp"}</a> : null;

  // One screen per step: a title, what to do, the step's content, and one main button at the bottom.
  let kicker = "", title = "", lead = "", body: React.ReactNode = null, act: React.ReactNode = null;
  const answered = new Set(store.responses.map((r) => r.userId));
  if (!store.loaded) { title = "Loading the trip…"; }
  else if (step === 0) {
    kicker = "Station 1 · Base camp";
    if (isOwner) {
      title = "Let's set up the trip"; lead = "Pick the weeks that could work and your home airport. Then invite the crew.";
      body = <Setup store={store} flat />;
      act = reached > 0 ? <button className="btn" type="button" onClick={() => toStep(1)}>Next: invite the crew</button>
        : <button className="btn" type="button" disabled>Pick weeks and an airport first</button>;
    } else {
      title = `${captain} is setting up the trip`; lead = "You can answer the survey now. The week question opens once the dates are in.";
      body = <Survey store={store} noSetup />;
    }
  } else if (step === 1) {
    kicker = "Station 2 · Gather the crew";
    title = isOwner ? "Get everyone's answers" : mine ? "You're in" : "Answer the survey";
    lead = isOwner ? "Each rider answers a 2-minute survey. You don't have to wait for everyone." : mine ? `${captain} picks the resort from everyone's answers. You can still change yours.` : "Two minutes. Your answers shape which resort fits the crew.";
    body = <>
      <div className="panel">
        <h2>{answered.size} of {store.members.length} answered</h2>
        <div className="meter" role="progressbar" aria-label="Answers in" aria-valuemin={0} aria-valuemax={store.members.length} aria-valuenow={answered.size}><i style={{ width: `${store.members.length ? (answered.size / store.members.length) * 100 : 0}%` }} /></div>
        <ul className="wholist">{store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}{m.role === "owner" ? " · captain" : ""}</span>{answered.has(m.id) ? <span className="tag ok">✓ Answered</span> : <span className="tag wait">Not yet</span>}</li>)}</ul>
        {waNudge && <div className="row">{waNudge}{isOwner && <button className="btn ghost" type="button" onClick={invite}>{copied ? "Link copied ✓" : "Copy invite link"}</button>}</div>}
      </div>
      {mine ? <details className="panel"><summary><b>Your answers</b></summary><Survey store={store} noSetup /></details> : <Survey store={store} noSetup />}
    </>;
    act = reached >= 2 || mine ? <button className="btn" type="button" onClick={() => toStep(2)}>{isOwner ? "Pick the resort now" : "See the best fits"}</button> : null;
  } else if (step === 2) {
    kicker = "Station 3 · Captain's call";
    title = d.locked ? `${resortName} it is` : isOwner ? "Pick the resort" : `${captain} is picking the resort`;
    lead = d.locked ? `${d.week ? weekLabel(d.week, tripNights(store.responses)) + ". " : ""}${isOwner ? "You picked it" : `${captain} picked it`} from the crew's surveys. Booking is open for everyone.` : isOwner ? "The best fits for your crew, from everyone's answers. Lock one; no need to wait for anyone." : "Nothing to do right now. Here's how the resorts stack up for the crew.";
    body = <Ranking store={store} bare />;
    act = d.locked ? <button className="btn" type="button" onClick={() => toStep(3)}>Start booking</button> : null;
  } else if (step === 3) {
    kicker = "Station 4 · Lock it in";
    title = "Book the trip"; lead = open.length ? "" : "Everything is booked. Nice work, crew.";
    body = <Bookings store={store} />;
    act = <button className={open.length ? "btn ghost" : "btn"} type="button" onClick={() => toStep(4)}>{open.length ? "Skip to the trip page" : "On to the trip"}</button>;
  } else {
    kicker = "Station 5 · Send it";
    if (ts.stage === "after") { title = "Welcome back"; lead = "Settle up so nobody has to chase anyone."; body = <Costs store={store} />; }
    else {
      title = ts.daysToGo != null && ts.daysToGo > 0 ? `${ts.daysToGo} day${ts.daysToGo === 1 ? "" : "s"} to go` : "Enjoy the trip!";
      lead = `${resortName || store.trip.name}${d.week ? ` · ${weekLabel(d.week, tripNights(store.responses))}` : ""}`;
      body = <Snow store={store} />;
      act = <button className="btn" type="button" onClick={() => toPage("costs")}>Log a cost</button>;
    }
  }

  const PAGES: Record<string, string> = { crew: "Crew", resorts: "All resorts", travel: "Flights", costs: "Costs", snow: "Snow", survey: "My survey answers" };
  const lockedOut = (k: string) => ts.stage === "plan" && AFTER_LOCK.includes(k);
  const back = <button className="btn" type="button" onClick={() => toStep(step)}>Back to step {step + 1}: {STEPS[step]}</button>;

  return (
    <div className="wrap wz">
      <header>
        <div className="topbar">
          <Link className="brand" href="/">Gon<span>dola</span></Link>
          {store.live ? <div className="tools"><TripMenu store={store} /><AccountMenu /></div>
            : <span className="banner">Demo crew · changes stay in this tab</span>}
        </div>
        <div className="tripbar">
          <div className="tn"><h1>{resortName || store.trip.name}</h1>
            <span className="hint">{resortName ? `${store.trip.name}${d.week ? ` · ${weekLabel(d.week, tripNights(store.responses))}` : ""} · ${riders}` : `${riders} · planning`}</span></div>
          <div className="tbtns">
            <button type="button" className="crewbtn" aria-current={page === "crew" ? "page" : undefined} onClick={() => page === "crew" ? toStep(step) : toPage("crew")} aria-label="Crew: everyone's player cards">
              <span className="fs" aria-hidden="true">{store.members.slice(0, 3).map((m) => <span key={m.id}>{(m.name || "?")[0]}</span>)}</span>Crew</button>
            <button type="button" className="iconbtn" aria-label="Trip menu: resorts, flights, costs, snow" aria-expanded={menu} onClick={() => setMenu(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
          </div>
        </div>
        {!store.live && step === reached && !page && (
          <div className="guide"><span>You&apos;re <b>Max</b>, the captain. Leo and Sam already answered. Follow the gondola: each step has one main button.</span>
            <Link className="btn ghost small" href="/login?next=/new">Start a real trip</Link></div>
        )}
        {store.peers.length > 0 && (
          <div className="online"><span className="dot" />
            <span>{store.peers.length === 1 ? "Online now" : `${store.peers.length} online now`}</span>
            {store.peers.map((p) => <span className="op" key={p.key}><i>{(p.name || "?")[0]}</i>{p.me ? `${p.name} (you)` : p.name}</span>)}
          </div>
        )}
        {!page && <Climb step={step} reached={reached} open={canOpen} onGo={toStep} />}
        <Live store={store} go={go} />
      </header>

      <main id="main">
        {page ? (
          <>
            <div className="wzh"><p className="kicker">{store.trip.name}</p><h2 className="pt">{page === "crew" ? "The crew" : PAGES[page] || ALL_TABS[page]}</h2></div>
            {lockedOut(page) ? <LockedTab store={store} name={PAGES[page] || ALL_TABS[page]} go={go} /> : <>
              {page === "crew" && <Crew store={store} />}
              {page === "resorts" && <Resorts store={store} />}
              {page === "travel" && <Travel store={store} />}
              {page === "costs" && <Costs store={store} />}
              {page === "snow" && <Snow store={store} />}
              {page === "survey" && <Survey store={store} noSetup />}
            </>}
          </>
        ) : (
          <>
            <div className="wzh"><p className="kicker">{kicker}</p><h2 className="pt">{title}</h2>{lead && <p className="lead">{lead}</p>}</div>
            {body}
          </>
        )}
      </main>

      {(page || act) && <div className="actbar"><div className="in">{page ? back : act}</div></div>}

      {menu && (
        <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) setMenu(false); }} onKeyDown={(e) => { if (e.key === "Escape") setMenu(false); }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Trip menu">
            <div className="grab" />
            <h2>Trip menu</h2>
            <ul className="smenu">
              {[["resorts", "🏔️", "All resorts", "The full comparison"], ["travel", "✈️", "Flights", "Who lands when"], ["costs", "💶", "Costs", "Who paid what"], ["snow", "❄️", "Snow", "Conditions at the resort"], ["survey", "📝", "My survey answers", "Change them any time"]].map(([k, i, t, sub], n) => (
                <li key={k}><button type="button" autoFocus={n === 0} onClick={() => toPage(k)}><span aria-hidden="true" className="mi">{i}</span><span>{t}<small>{sub}</small></span></button></li>
              ))}
              {store.live && inviteUrl && <li><button type="button" onClick={invite}><span aria-hidden="true" className="mi">🔗</span><span>{copied ? "Link copied ✓" : "Copy invite link"}<small>Send it to the crew</small></span></button></li>}
            </ul>
            <button className="btn ghost" type="button" onClick={() => setMenu(false)}>Close</button>
          </div>
        </div>
      )}

      {party && <Party kind={party} store={store} resort={resortName} onDone={() => { if (party === "booked") toStep(4); setParty(null); }} />}
    </div>
  );
}

// The big moments: the resort is locked, your card is in, everything is booked.
function Party({ kind, store, resort, onDone }: { kind: "locked" | "card" | "booked"; store: ReturnType<typeof useTrip>; resort: string; onDone: () => void }) {
  const me = store.members.find((m) => m.id === store.meId);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onDone(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []); // eslint-disable-line
  const [flakes] = useState(() => Array.from({ length: 22 }, () => ({ l: Math.random() * 100, t: 1.6 + Math.random() * 1.6, d: Math.random() * 0.4 })));
  const T = {
    locked: { stamp: "LOCKED", big: `${resort}, here we come`, sub: "Booking is open for everyone. Mark what you book so the crew sees what's left.", btn: "Start booking" },
    card: { stamp: "", big: "Your card is in", sub: "Thanks for answering. The captain picks the resort from everyone's answers.", btn: "Nice" },
    booked: { stamp: "ALL BOOKED", big: "The trip is set", sub: "Flights, bed, car and passes. Now we wait for snow.", btn: "Go to the trip page" },
  }[kind];
  return (
    <div className="party" role="dialog" aria-modal="true" aria-labelledby="party-t">
      {flakes.map((f, i) => <i key={i} className="flake" style={{ left: `${f.l}%`, animationDuration: `${f.t}s`, animationDelay: `${f.d}s` }} />)}
      <div className="box">
        {T.stamp && <span className="stamp">{T.stamp}</span>}
        {kind === "card" && me && <div className="reveal"><PlayerCard m={me} onEdit={() => {}} mine /></div>}
        <div className="big" id="party-t">{T.big}</div>
        <p className="lead">{T.sub}</p>
        <button ref={btn} className="btn" type="button" onClick={onDone}>{T.btn}</button>
      </div>
    </div>
  );
}

// Before the resort is locked, travel, bookings, snow and costs have nothing to work with yet.
function LockedTab({ store, name, go }: { store: ReturnType<typeof useTrip>; name: string; go: (t: string) => void }) {
  const isOwner = store.members.find((m) => m.id === store.meId)?.role === "owner";
  const captain = store.members.find((m) => m.role === "owner")?.name || "the captain";
  return (
    <section className="sec">
      <div className="panel locked-note">
        <h3>🔒 {name} opens once the resort is locked</h3>
        <p className="hint">{isOwner ? "Pick the resort and the week first. Then everyone sees flights, bookings, snow and costs for that place." : `${captain} picks the resort. Then flights, bookings, snow and costs open here for everyone.`}</p>
        <button className="btn small" type="button" onClick={() => go("rank")}>{isOwner ? "Pick the resort" : "See the best fits"}</button>
      </div>
    </section>
  );
}

