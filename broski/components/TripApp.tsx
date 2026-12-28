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
import TripSummary from "./TripSummary";
import Tour from "./Tour";
import { byId, weekLabel } from "@/lib/engine";


type Props = { mode: "demo"; tour?: boolean } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  const [copied, setCopied] = useState(false);
  const d = store.trip.details;
  const ts = tripStage(d, store.members, store.responses);
  const reached = wizardIndex(store);
  const [step, setStep] = useState(props.mode === "demo" && props.tour ? 0 : reached);
  const [page, setPage] = useState<string | null>(null);
  const [slim, setSlim] = useState(false);
  const hero = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = hero.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setSlim(!e.isIntersecting), { rootMargin: "-40px 0px 0px 0px" });
    io.observe(el); return () => io.disconnect();
  });
  // For session recordings: every name, note and free text that belongs to this trip, so the
  // recorder hides it wherever it shows up (see instrumentation-client.ts).
  useEffect(() => {
    if (!store.live) return;
    const out: string[] = [store.trip.name, d.anthem || ""];
    store.members.forEach((m) => { out.push(m.name, ...(m.name || "").split(/\s+/).filter((w) => w.length >= 3), m.card?.pos || "", m.card?.meta || "", m.card?.flight?.note || ""); });
    store.responses.forEach((r) => out.push(r.name || ""));
    (d.bookings || []).forEach((b) => out.push(b.title, b.place || "", b.notes || "", b.ref || "", b.url || ""));
    store.expenses.forEach((e) => out.push(e.what));
    store.peers.forEach((p) => out.push(p.name));
    (window as any).__gondolaPrivate = [...new Set(out.map((x) => (x || "").trim().toLowerCase()).filter((x) => x.length >= 2))];
  });
  const [party, setParty] = useState<null | "locked" | "card" | "booked">(null);
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const captain = store.members.find((m) => m.role === "owner")?.name || "The captain";
  const resortName = d.locked ? (byId(d.locked) as any)?.label : "";
  const mine = store.responses.some((r) => r.userId === store.meId);
  const open = stillOpen(d.bookings || [], store.members);
  const tour = props.mode === "demo" && !!props.tour;
  const riders = `${store.members.length} ${store.members.length === 1 ? "rider" : "riders"}`;

  // Follow the trip forward when it reaches a new step, and celebrate the big moments.
  // Nothing fires on the first load, only on changes while the page is open.
  const seen = useRef<{ reached: number; mine: boolean; open: number } | null>(null);
  useEffect(() => {
    if (!store.loaded) return;
    const prev = seen.current;
    seen.current = { reached, mine, open: open.length };
    if (!prev) { if (!tour) setStep(reached); return; }
    // Setup is done the moment there are dates and a home airport, but the captain may still be
    // picking more months, so setup waits for its own Next button instead of jumping ahead.
    // Likewise a friend answering doesn't pull the captain off the invite screen or their own survey.
    const setupDone = (prev.reached === 0 && step === 0) || (step === 1 && isOwner && !mine);
    if (reached > prev.reached && !setupDone) { setStep(reached); setPage(null); window.scrollTo({ top: 0, behavior: "smooth" }); if (reached === 3 && prev.reached < 3) setParty("locked"); }
    if (mine && !prev.mine) setParty("card");
    if (reached >= 3 && prev.open > 0 && open.length === 0) setParty("booked");
  }, [store.loaded, reached, mine, open.length]); // eslint-disable-line

  const canOpen = (i: number) => i <= Math.max(reached, 1) && !(i >= 3 && !d.locked);
  const toStep = (i: number) => { setStep(i); setPage(null); store.setTab(STEPS[i]); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (tour && typeof window !== "undefined") (window as any).__tourStep = toStep;
  const toPage = (k: string) => { setPage(k); store.setTab(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  // Older parts of the app still say where to go by tab name.
  const go = (t: string, setup?: boolean) => {
    if (setup) return toStep(0);
    const map: Record<string, number> = { survey: 1, rank: 2, bookings: 3 };
    if (t in map) toStep(map[t]); else toPage(t);
  };

  // Counted once the crew has loaded, so crew is the real size (it was 0 when sent on first render).
  const opened = useRef("");
  useEffect(() => {
    if (!store.live || !store.loaded || opened.current === store.trip.id) return;
    opened.current = store.trip.id;
    track("trip_opened", { crew: store.members.length, stage: d.stage || "survey", captain: isOwner });
    const u = new URL(location.href);
    if (u.searchParams.get("via") === "invite") {
      track("joined_via_invite", { crew: store.members.length, captain: isOwner });
      u.searchParams.delete("via"); history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
  }, [store.live, store.loaded, store.trip.id]); // eslint-disable-line
  // The captain's own invite screen comes before their survey. Once they move past it, or friends
  // have joined, it folds into the answers screen. Remembered per trip in this browser.
  const invKey = `gondola-invited:${store.trip.id}`;
  const [invited, setInvited] = useState(false);
  useEffect(() => { try { setInvited(localStorage.getItem(invKey) === "1"); } catch {} }, [invKey]);
  const doneInviting = () => { try { localStorage.setItem(invKey, "1"); } catch {} setInvited(true); track("invite_step_done", { crew: store.members.length }); window.scrollTo({ top: 0, behavior: "smooth" }); };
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
      title = "Let's set up the trip"; lead = "Pick when the trip could happen and your home airport. Then invite the crew.";
      body = <Setup store={store} flat />;
      act = reached > 0 ? <button className="btn" type="button" onClick={() => toStep(1)}>Next: invite the crew</button>
        : <><p className="why">Pick months or dates, and your home airport</p><button className="btn" type="button" disabled>Continue</button></>;
    } else {
      title = `${captain} is setting up the trip`; lead = "You can answer the survey now, dates included.";
      body = <Survey store={store} noSetup />;
    }
  } else if (step === 1 && isOwner && !mine && !invited) {
    kicker = "Station 2 · Gather the crew";
    title = "Invite the crew";
    lead = "Send your friends the trip link. Each one joins and answers a 2-minute survey, and you'll see them land here.";
    const others = store.members.filter((m) => m.id !== store.meId);
    const waInvite = `Ski trip "${store.trip.name}" 🏂 Join the crew and answer the 2-minute survey so we can pick a resort: ${inviteUrl}`;
    body = <div className="panel invite">
      <div className="inv-acts">
        {inviteUrl
          ? <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(waInvite)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("invite_whatsapp", { crew: store.members.length })}>Invite on WhatsApp</a>
          : <button className="btn" type="button" disabled>Invite on WhatsApp</button>}
        <button className="btn ghost" type="button" onClick={invite} disabled={!inviteUrl}>{copied ? "Link copied ✓" : "Copy invite link"}</button>
      </div>
      {inviteUrl && <div className="inv-link" aria-label="Invite link" onCopy={() => track("invite_link_selected", { crew: store.members.length })}>{inviteUrl.replace(/^https?:\/\//, "")}</div>}
      <h3>{others.length ? `${others.length} joined so far` : "Nobody has joined yet"}</h3>
      <ul className="wholist">
        {store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}{m.role === "owner" ? " · captain" : ""}</span><span className="tag ok">Joined</span></li>)}
        {!others.length && <li className="inv-wait"><span className="av">?</span><span className="grow">Your friends show up here as they join</span></li>}
      </ul>
      <p className="hint">You don&apos;t have to wait for them. Fill in your own answers next, and the link keeps working.</p>
    </div>;
    act = <button className="btn" type="button" onClick={doneInviting}>{others.length ? "Next: your own answers" : "I sent it, next: my answers"}</button>;
  } else if (step === 1) {
    kicker = "Station 2 · Gather the crew";
    title = isOwner ? (mine ? "Get everyone's answers" : "Your own answers") : mine ? "You're in" : "Answer the survey";
    lead = isOwner ? (mine ? "Each rider answers a 2-minute survey. You don't have to wait for everyone." : "Your 2-minute survey, same as the crew's. You'll see their answers come in above.") : mine ? `${captain} picks the resort from everyone's answers. You can still change yours.` : "Two minutes. Your answers shape which resort fits the crew.";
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
      body = <TripSummary store={store} go={(w) => (w === "book" ? toStep(3) : toPage(w))} shareText={`${resortName || store.trip.name}${d.week ? `, ${weekLabel(d.week, tripNights(store.responses))}` : ""}: our ski trip on Gondola 🎿`} />;
    }
  }

  const PAGES: Record<string, string> = { crew: "The crew", resorts: "All resorts", travel: "Flights", costs: "Costs", snow: "Snow", survey: "My survey answers" };
  const lockedOut = (k: string) => ts.stage === "plan" && AFTER_LOCK.includes(k);
  const TABS: [string, string][] = [["trip", "Trip"], ["crew", "Crew"], ["travel", "Flights"], ["costs", "Costs"], ["snow", "Snow"]];
  const active = page || "trip";
  const shut = (e: React.MouseEvent) => { const det = (e.currentTarget as HTMLElement).closest("details"); if (det) det.open = false; };
  const more = (
    <div className="col moremenu">
      <button type="button" onClick={(e) => { shut(e); toPage("resorts"); }}>All resorts<small>The full comparison</small></button>
      <button type="button" onClick={(e) => { shut(e); toPage("survey"); }}>My survey answers<small>Change them any time</small></button>
      {store.live && inviteUrl && <button type="button" onClick={invite}>{copied ? "Link copied ✓" : "Copy invite link"}<small>Send it to the crew</small></button>}
    </div>
  );

  return (
    <div className="wrap wz">
      <div className={`wzstrip${slim && !page ? " on" : ""}`} aria-hidden={!(slim && !page)}>
        <div className="in">
          <div className="t">{STEPS[step]}<small>Step {step + 1} of 5 · {resortName || store.trip.name}</small></div>
          <div className="dots">{STEPS.map((s, i) => <button key={s} type="button" tabIndex={slim ? 0 : -1} className={i === step ? "now" : i < reached ? "done" : ""} disabled={!canOpen(i)} aria-label={`Step ${i + 1}, ${s}`} onClick={() => toStep(i)}><i /></button>)}</div>
        </div>
      </div>
      <header>
        <div className="topbar">
          <Link className="brand" href="/">Gon<span>dola</span></Link>
          {store.live ? <AccountMenu>{more}<TripMenu store={store} inline /></AccountMenu>
            : <details className="menu"><summary aria-label="More: all resorts, your survey answers"><i className="av">M</i></summary><div className="pop">{more}</div></details>}
        </div>
        {!page && <div ref={hero}><Climb step={step} reached={reached} open={canOpen} onGo={toStep} /></div>}
        {!store.live && !tour && <span className="banner">Demo crew · changes stay in this tab</span>}
        {!page && <div className="tn"><h1>{resortName || store.trip.name}</h1>
          <span className="hint">{resortName ? `${store.trip.name}${d.week ? ` · ${weekLabel(d.week, tripNights(store.responses))}` : ""} · ${riders}` : `${riders} · planning`}</span></div>}
        {!store.live && !tour && step === reached && !page && (
          <div className="guide"><span>You&apos;re <b>Max</b>, the captain. Leo and Sam already answered. Follow the gondola: each step has one main button.</span>
            <Link className="btn ghost small" href="/login?next=/new">Start a real trip</Link></div>
        )}
        {store.peers.length > 0 && !page && (
          <div className="online"><span className="dot" />
            <span>{store.peers.length === 1 ? "Online now" : `${store.peers.length} online now`}</span>
            {store.peers.map((p) => <span className="op" key={p.key}><i>{(p.name || "?")[0]}</i>{p.me ? `${p.name} (you)` : p.name}</span>)}
          </div>
        )}
        <Live store={store} go={go} />
      </header>

      <main id="main">
        {page ? (
          <>
            <div className="wzh">
              {(page === "resorts" || page === "survey") && <button className="linkback" type="button" onClick={() => toStep(step)}>‹ Trip</button>}
              <h2 className="pt">{PAGES[page] || ALL_TABS[page]}</h2>
            </div>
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

      {!page && (act || step > 0) && (
        <div className="actbar"><div className="in">
          {step > 0 && <button className="btn ghost back" type="button" onClick={() => toStep(step - 1)} aria-label={`Back to step ${step}: ${STEPS[step - 1]}`}>‹ Back</button>}
          <div className="main">{act}</div>
        </div></div>
      )}

      <nav className="tabbar" aria-label="Sections"><div className="in">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" aria-current={active === k ? "page" : undefined} onClick={() => k === "trip" ? toStep(step) : toPage(k)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TAB_ICONS[k]} /></svg>
            {k === "trip" && <span className="badge" aria-hidden="true">{step + 1}</span>}
            {l}{k === "trip" && <span className="sr-only">, step {step + 1} of 5</span>}
          </button>
        ))}
      </div></nav>

      {tour && <Tour />}
      {party && <Party kind={party} store={store} resort={resortName} onDone={() => { if (party === "booked") toStep(4); setParty(null); }} />}
    </div>
  );
}

const TAB_ICONS: Record<string, string> = {
  trip: "m3 20 6-10 4 6 3-4 5 8z",
  crew: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M17 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2 1-4 3-4.5 2 .5 3 2.5 3 4.5",
  travel: "M2.5 19h19M3 12l4.5 1.5L11 7l2 .5-1.5 7 5 1.5 2-2 1.5.5-1 3.5-16-4z",
  costs: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9.5c-.6-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.3 0 3.2 6 1.7 6 4.9 0 1.4-1.3 2.3-3 2.3-1.4 0-2.5-.6-3-1.6M12 6v2M12 16v2",
  snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
};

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

