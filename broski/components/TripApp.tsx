"use client";
import Icon from "./Icon";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTrip } from "@/lib/useTrip";
import type { Trip } from "@/lib/types";
import Survey, { Setup } from "./Survey";
import Ranking from "./Ranking";
import Resorts from "./Resorts";
import Bookings from "./Bookings";
import Costs from "./Costs";
import Crew, { PlayerCard } from "./Crew";
import { guessHome } from "@/lib/home";
import Snow from "./Snow";
import TripMenu, { wizardIndex } from "./TripSettings";
import AccountMenu from "./AccountMenu";
import Live from "./Live";
import Loader from "./Loader";
import Climb, { STEPS } from "./Climb";
import { track } from "@/lib/track";
import { ALL_TABS, AFTER_LOCK, tripStage, tripNights } from "@/lib/stage";
import { stillOpen } from "@/lib/booked";
import TripSummary from "./TripSummary";
import Tour from "./Tour";
import { byId, weekLabel, groupParams, rankResorts, withMatch } from "@/lib/engine";
import TripCard from "./TripCard";
import { summarize } from "@/lib/summary";
import { InviteSheet } from "./Invite";
import Activity from "./Activity";
import { useConfirm } from "./Modal";
import { logEvent } from "@/lib/events";
import { useCurrency } from "@/lib/currency";


type Props = { mode: "demo"; tour?: boolean } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  useCurrency(); // re-render when the rider switches the currency prices are shown in
  const [inv, setInv] = useState(false);
  const d = store.trip.details;
  const ts = tripStage(d, store.members, store.responses);
  const reached = wizardIndex(store);
  const [step, setStep] = useState(Math.max(1, props.mode === "demo" && props.tour ? 1 : reached));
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
    // A rider lands where they're needed: their own survey first if they haven't answered (a rider who joins
    // after the lock too, for their card and budget), else the step the trip is at.
    if (!prev) { if (!tour) setStep(!mine && store.meId ? 1 : reached); return; }
    // Setup is done the moment there are dates, but the captain may still be
    // picking more months, so setup waits for its own Next button instead of jumping ahead.
    // Likewise a friend answering doesn't pull the captain off the invite screen or their own survey.
    const setupDone = step === 1 && !mine;
    if (reached > prev.reached && !setupDone) { setStep(reached); setPage(null); window.scrollTo({ top: 0, behavior: "smooth" }); if (reached === 3 && prev.reached < 3) setParty("locked"); }
    if (mine && !prev.mine) setParty("card");
    if (reached >= 3 && prev.open > 0 && open.length === 0) setParty("booked");
  }, [store.loaded, reached, mine, open.length]); // eslint-disable-line

  const canOpen = (i: number) => i <= Math.max(reached, 1) && !(i >= 3 && !d.locked);
  const toStep = (i: number) => { setStep(i); setPage(null); store.setTab(STEPS[i]); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (tour && typeof window !== "undefined") (window as any).__tourStep = toStep;
  // A trip with no home airport yet takes the captain's, guessed from their browser, so fares and
  // estimates start from the right place. The captain can change it in Book.
  useEffect(() => {
    if (store.loaded && store.live && store.members.find((m) => m.id === store.meId)?.role === "owner" && !d.home) store.updateDetails((x) => ({ ...x, home: x.home || guessHome() })).catch(() => {});
  }, [store.loaded]); // eslint-disable-line
  const [editMine, setEditMine] = useState(0);
  // "survey": your own answers to change (the full form); before you have answers, the survey step itself.
  const toPage = (k: string) => { if (k === "survey" && !mine) return toStep(1); if (k === "mycard") { setEditMine((n) => n + 1); k = "crew"; } else setEditMine(0); setPage(k); store.setTab(k); window.scrollTo({ top: 0, behavior: "smooth" }); };
  // Older parts of the app still say where to go by tab name.
  const go = (t: string, setup?: boolean) => {
    if (setup) return toStep(1);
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
      logEvent(store, "joined", {});
      u.searchParams.delete("via"); history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
    // A reminder email to whoever hasn't answered yet; the server sends it at most every 3 days.
    if (isOwner && !d.locked && store.members.length > 1) fetch("/api/notify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ trip: store.trip.id, kind: "remind" }) }).catch(() => {});
  }, [store.live, store.loaded, store.trip.id]); // eslint-disable-line
  const [inviteUrl, setInviteUrl] = useState("");
  useEffect(() => { if (store.trip.joinCode) setInviteUrl(`${location.origin}/join/${store.trip.joinCode}`); }, [store.trip.joinCode]);
  const nudge = reached < 3 ? `Ski trip "${store.trip.name}": answer the 2-minute survey so we can pick a resort: ${inviteUrl}`
    : `Ski trip "${store.trip.name}" is locked in! Check flights and lodging: ${inviteUrl}`;
  const waNudge = store.live && inviteUrl ? <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(nudge)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("nudge_whatsapp", { stage: reached })}>{store.members.length < 2 ? "Invite on WhatsApp" : "Nudge on WhatsApp"}</a> : null;
  const sum = summarize({ name: store.trip.name, d, members: store.members, responses: store.responses, meId: store.meId });
  const onNext = (to: string) => {
    if (to === "invite") return setInv(true);
    if (to === "survey") return mine ? toPage("survey") : toStep(1);
    if (to === "pick") return toStep(2);
    if (to === "book") return toStep(3);
    toPage(to);
  };

  // One screen per step: a title, what to do, the step's content, and one main button at the bottom.
  // While a rider answers for the first time, the survey's own Back and Next take the bottom bar.
  const flowing = !!store.loaded && !!store.meId && !mine && step === 1;
  let kicker = "", title = "", lead = "", body: React.ReactNode = null, act: React.ReactNode = null;
  const answered = new Set(store.responses.map((r) => r.userId));
  if (!store.loaded) { /* the loader is returned below */ }
  else if (step === 0) {
    kicker = "Station 1 · Base camp";
    if (isOwner) {
      title = "When could you go?"; lead = "";
      body = <Setup store={store} flat />;
      act = reached > 0 ? <button className="btn" type="button" onClick={() => toStep(1)}>Next: invite the crew</button>
        : <button className="btn" type="button" disabled>Next: invite the crew</button>;
    } else {
      title = `${captain} is picking dates`; lead = "";
      body = <Survey store={store} noSetup />;
    }
  } else if (step === 1) {
    kicker = "Station 2 · Gather the crew";
    title = isOwner ? (mine ? "Get everyone's answers" : "Your answers") : mine ? "You're in" : "Your answers";
    lead = "";
    const waiting = store.members.filter((m) => !answered.has(m.id));
    const leaders = !isOwner && mine ? withMatch(rankResorts(groupParams(store.responses, d), d)).slice(0, 3) : [];
    body = !mine ? <Survey store={store} noSetup /> : !isOwner ? <>
      {/* A rider who has answered: where the trip stands and what's leading, instead of a dead end. */}
      <div className="panel status">
        <div className="st-h"><span className="st-ok" aria-hidden><Icon name="check" size={16} /></span><div><b>{captain} picks the resort next</b><span className="hint">{waiting.length ? `${answered.size} of ${store.members.length} answered · waiting on ${waiting.map((m) => (m.name || "?").split(" ")[0]).join(", ")}` : "Everyone answered"}</span></div></div>
        <div className="meter" role="progressbar" aria-label="Answers in" aria-valuemin={0} aria-valuemax={store.members.length} aria-valuenow={answered.size}><i style={{ width: `${store.members.length ? (answered.size / store.members.length) * 100 : 0}%` }} /></div>
      </div>
      {leaders.length > 0 && <div className="panel lead3">
        <h3>Leading right now</h3>
        <ol>{leaders.map((x: any, i: number) => <li key={x.r.id}><span className="l3-n">{i + 1}</span><span className="grow"><b>{x.r.label}</b><span className="hint">{x.r.countryName}</span></span><span className="l3-m">{x.match}%</span></li>)}</ol>
      </div>}
      <div className="row"><button className="btn ghost small" type="button" onClick={() => toPage("survey")}>Change my answers</button></div>
    </> : <>
      <div className="panel">
        <h2>{answered.size} of {store.members.length} answered</h2>
        <div className="meter" role="progressbar" aria-label="Answers in" aria-valuemin={0} aria-valuemax={store.members.length} aria-valuenow={answered.size}><i style={{ width: `${store.members.length ? (answered.size / store.members.length) * 100 : 0}%` }} /></div>
        <ul className="wholist">{store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}{m.role === "owner" ? " · captain" : ""}</span>{answered.has(m.id) ? <span className="tag ok"><Icon name="check" size={13} /> Answered</span> : <span className="tag wait">Not yet</span>}</li>)}</ul>
        <div className="row">{waNudge}<button className="btn ghost" type="button" onClick={() => setInv(true)}>Invite</button></div>
      </div>
      <div className="row"><button className="btn ghost small" type="button" onClick={() => toPage("survey")}>Change my answers</button></div>
    </>;
    act = reached >= 2 || mine ? <button className="btn" type="button" onClick={() => toStep(2)}>{isOwner ? "Pick the resort now" : "See all and vote"}</button> : null;
  } else if (step === 2) {
    kicker = "Station 3 · Captain's call";
    title = d.locked ? `${resortName} it is` : isOwner ? "Pick the resort" : "Vote on the options";
    lead = d.locked && d.week ? weekLabel(d.week, tripNights(store.responses, d)) : isOwner ? "The crew likes or vetoes. You lock one." : `${captain} locks one of these.`;
    body = <Ranking store={store} bare onEditAnswers={() => toPage("survey")} />;
    act = d.locked ? <button className="btn" type="button" onClick={() => toStep(3)}>Start booking</button> : null;
  } else if (step === 3) {
    kicker = "Station 4 · Lock it in";
    title = open.length ? "Book the trip" : "All booked"; lead = "";
    body = <Bookings store={store} />;
    act = open.length ? null : <button className="btn" type="button" onClick={() => toStep(4)}>On to the trip</button>;
  } else {
    kicker = "Station 5 · Send it";
    if (ts.stage === "after") { title = "Welcome back"; lead = ""; body = <Costs store={store} />; }
    else {
      title = ts.daysToGo != null && ts.daysToGo > 0 ? `${ts.daysToGo} day${ts.daysToGo === 1 ? "" : "s"} to go` : "Enjoy the trip!";
      lead = `${resortName || store.trip.name}${d.week ? ` · ${weekLabel(d.week, tripNights(store.responses, d))}` : ""}`;
      body = <TripSummary store={store} go={(w) => (w === "book" ? toStep(3) : toPage(w))} shareUrl={inviteUrl} shareText={`${resortName || store.trip.name}${d.week ? `, ${weekLabel(d.week, tripNights(store.responses, d))}` : ""}: our ski trip on Gondola`} />;
    }
  }

  const PAGES: Record<string, string> = { crew: "The crew", resorts: "All resorts", travel: "Flights", costs: "Costs", snow: "Snow", survey: "My survey answers" };
  const lockedOut = (k: string) => ts.stage === "plan" && AFTER_LOCK.includes(k);
  const TABS: [string, string][] = [["trip", "Trip"], ["crew", "Crew"], ["costs", "Costs"], ["snow", "Snow"]];
  const active = page || "trip";
  const shut = (e: React.MouseEvent) => { const det = (e.currentTarget as HTMLElement).closest("details"); if (det) det.open = false; };
  const more = (
    <div className="col moremenu">
      <button type="button" className="mrow" onClick={(e) => { shut(e); toPage("survey"); }}>My answers</button>
    </div>
  );

  // The same loader as the route's loading screen, so opening a trip shows one loading state.
  if (!store.loaded) return <Loader />;
  return (
    <div className="wrap wz">
      <div className={`wzstrip${slim && !page ? " on" : ""}`} aria-hidden={!(slim && !page)}>
        <div className="in">
          <div className="t">{STEPS[step]}<small>Step {step} of 4 · {resortName || store.trip.name}</small></div>
          <div className="dots">{STEPS.map((s, i) => i === 0 ? null : <button key={s} type="button" tabIndex={slim ? 0 : -1} className={i === step ? "now" : i < reached ? "done" : ""} disabled={!canOpen(i)} aria-label={`Step ${i}, ${s}`} onClick={() => toStep(i)}><i /></button>)}</div>
        </div>
      </div>
      <header>
        <div className="topbar">
          <Link className="brand" href="/">Gon<span>dola</span></Link>
          <nav className="toptabs" aria-label="Sections, desktop">
            {TABS.map(([k, l]) => <button key={k} type="button" aria-current={active === k ? "page" : undefined} onClick={() => k === "trip" ? toStep(step) : toPage(k)}>{l}</button>)}
          </nav>
          <button className="btn small invbtn" type="button" onClick={() => setInv(true)}>Invite</button>
          {store.live ? <AccountMenu face={store.members.find((m) => m.id === store.meId)?.card?.avatar}>{more}<TripMenu store={store} inline /></AccountMenu>
            : <details className="menu"><summary aria-label="More: all resorts, your survey answers"><i className="av">M</i></summary><div className="pop">{more}</div></details>}
        </div>
      </header>

      <div className={`wz-body${page ? " pg" : ""}${flowing && !page ? " flow" : ""}`}>
      <aside className="wz-side">
        <div ref={hero}><Climb step={step} reached={reached} open={canOpen} onGo={toStep} /></div>
        {!store.live && !tour && <div className="exbar"><span>Example trip</span><Link href="/login?next=/new">Start your own →</Link></div>}
        <TripCard s={sum} onNext={onNext}>
          {store.peers.length > 1 && <div className="online"><span className="dot" /><span>{store.peers.length} online now</span>
            {store.peers.map((p) => <span className="op" key={p.key}><i>{(p.name || "?")[0]}</i>{p.me ? `${p.name} (you)` : p.name}</span>)}</div>}
          {store.live && <TripActions store={store} isOwner={isOwner} go={(i) => toStep(i)} />}
        </TripCard>
        <Activity store={store} />
        <Live store={store} go={go} />
      </aside>
      <main id="main">
        {page ? (
          <div className="enter" key={page}>
            <div className="wzh">
              {(page === "resorts" || page === "survey") && <button className="linkback" type="button" onClick={() => toStep(step)}>‹ Trip</button>}
              <h2 className="pt">{PAGES[page] || ALL_TABS[page]}</h2>
            </div>
            {lockedOut(page) ? <LockedTab store={store} name={PAGES[page] || ALL_TABS[page]} go={go} /> : <>
              {page === "crew" && <Crew key={editMine} store={store} onInvite={() => setInv(true)} startEdit={editMine ? store.meId : null} onSurvey={() => toStep(1)} />}
              {page === "resorts" && <Resorts store={store} />}
              {page === "travel" && <Bookings store={store} />}
              {page === "costs" && <Costs store={store} />}
              {page === "snow" && <Snow store={store} />}
              {page === "survey" && <Survey store={store} noSetup />}
            </>}
          </div>
        ) : (
          <div className="enter" key={`s${step}`}>
            {title && <div className="wzh"><h2 className="pt">{title}</h2>{lead && <p className="lead">{lead}</p>}</div>}
            {body}
          </div>
        )}
      {!page && act && !flowing && (
          <div className="actbar"><div className="in">
            {step > 1 && <button className="btn ghost back" type="button" onClick={() => toStep(step - 1)} aria-label={`Back to step ${step - 1}: ${STEPS[step - 1]}`}>‹ Back</button>}
            <div className="main">{act}</div>
          </div></div>
        )}
      </main>
      </div>

      <nav className="tabbar" aria-label="Sections"><div className="in">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" aria-current={active === k ? "page" : undefined} onClick={() => k === "trip" ? toStep(step) : toPage(k)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TAB_ICONS[k]} /></svg>
            {k === "trip" && <span className="badge" aria-hidden="true">{step}</span>}
            {l}{k === "trip" && <span className="sr-only">, step {step} of 4</span>}
          </button>
        ))}
      </div></nav>

      {tour && <Tour />}
      {inv && <InviteSheet store={store} url={inviteUrl || (!store.live && typeof window !== "undefined" ? `${location.origin}/demo` : "")} onClose={() => setInv(false)} />}
      {party && <Party kind={party} store={store} resort={resortName} link={inviteUrl || (!store.live && typeof window !== "undefined" ? `${location.origin}/demo` : "")} when={d.week ? weekLabel(d.week, tripNights(store.responses)) : ""} onDone={() => { if (party === "booked") toStep(4); else if (party === "card" && d.locked) toStep(reached); setParty(null); }} onEditCard={() => { setParty(null); toPage("mycard"); }} />}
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
function Party({ kind, store, resort, link, when, onDone, onEditCard }: { kind: "locked" | "card" | "booked"; store: ReturnType<typeof useTrip>; resort: string; link: string; when: string; onDone: () => void; onEditCard?: () => void }) {
  const me = store.members.find((m) => m.id === store.meId);
  const isOwner = me?.role === "owner";
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onDone(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []); // eslint-disable-line
  const [flakes] = useState(() => Array.from({ length: 22 }, () => ({ l: Math.random() * 100, t: 1.6 + Math.random() * 1.6, d: Math.random() * 0.4 })));
  const T = {
    locked: { stamp: "LOCKED", big: `${resort}, here we come`, sub: "Booking is open.", btn: "Start booking" },
    card: { stamp: "", big: "Your card is in", sub: store.trip.details.locked ? "Next: book your flight and mark it, so the crew sees it." : isOwner ? (store.members.length < 2 ? "Invite the crew next, so the ranking fits everyone." : "Pick the resort whenever you're ready.") : `${store.members.find((m) => m.role === "owner")?.name.split(" ")[0] || "The captain"} locks one of the top options. You can vote on them.`, btn: "Nice" },
    booked: { stamp: "ALL BOOKED", big: "The trip is set", sub: "Now we wait for snow.", btn: "Go to the trip page" },
  }[kind];
  return (
    <div className="party" role="dialog" aria-modal="true" aria-labelledby="party-t">
      {flakes.map((f, i) => <i key={i} className="flake" style={{ left: `${f.l}%`, animationDuration: `${f.t}s`, animationDelay: `${f.d}s` }} />)}
      <div className="box">
        {T.stamp && <span className="stamp">{T.stamp}</span>}
        {kind === "card" && me && <div className="reveal"><PlayerCard m={me} mine onEdit={onEditCard} /></div>}
        <div className="big" id="party-t">{T.big}</div>
        <p className="lead">{T.sub}</p>
        {kind === "locked" && link && <a className="btn wa" href={`https://wa.me/?text=${encodeURIComponent(`${resort}${when ? `, ${when}` : ""}: it's locked. Book your flight and mark it in Gondola so we all see what's left: ${link}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("locked_whatsapp")}>Tell the crew on WhatsApp</a>}
        <button ref={btn} className={kind === "locked" && link ? "btn ghost" : "btn"} type="button" onClick={onDone}>{T.btn}</button>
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
        <h3><Icon name="lock" /> {name} opens once the resort is locked</h3>
        <button className="btn small" type="button" onClick={() => go("rank")}>{isOwner ? "Pick the resort" : "See the best fits"}</button>
      </div>
    </section>
  );
}


// Start over, start a new trip, or cancel this one, where the trip's status is, not buried in a menu.
function TripActions({ store, isOwner, go }: { store: ReturnType<typeof useTrip>; isOwner: boolean; go: (i: number) => void }) {
  const d = store.trip.details;
  const [msg, setMsg] = useState("");
  const [dialog, ask] = useConfirm();
  const picked = !!(d.locked || d.week || d.stage === "locked" || (d.shortlist || []).length);
  const run = async (fn: () => Promise<void>) => { setMsg(""); try { await fn(); } catch (e: any) { setMsg(e?.message || "That didn't work. Try again."); } };
  const booked = (d.bookings || []).filter((b) => !b.removed).length;
  const startOver = async () => {
    if (!(await ask({ title: `Start "${store.trip.name}" over?`, body: <p>The resort and dates unlock and the crew votes again. The crew and their answers stay.{booked ? ` The ${booked} booked ${booked === 1 ? "item stays" : "items stay"} on the trip; remove any you cancel.` : ""}</p>, yes: "Start over" }))) return;
    run(async () => { await store.updateDetails((x) => ({ ...x, stage: "survey", locked: undefined, week: undefined, nights: undefined, shortlist: [], vetoes: {} })); track("trip_started_over"); logEvent(store, "startover", {}); go(2); });
  };
  const cancel = async () => {
    if (!(await ask({ title: `Cancel "${store.trip.name}" for everyone?`, body: <p>The trip and everyone&apos;s answers are deleted. This can&apos;t be undone.</p>, yes: "Cancel the trip", no: "Keep it", danger: true }))) return;
    run(async () => { await store.deleteTrip(); track("trip_cancelled"); location.href = "/"; });
  };
  const leave = async () => {
    if (!(await ask({ title: `Leave "${store.trip.name}"?`, body: <p>Your answers go too. You can rejoin with the invite link.</p>, yes: "Leave the trip", no: "Stay", danger: true }))) return;
    run(async () => { await store.leaveTrip(); location.href = "/"; });
  };
  return (
    <div className="ovw-a">
      {dialog}
      <Link className="btn ghost small" href="/new">New trip</Link>
      {isOwner && picked && <button className="btn ghost small" type="button" onClick={startOver}>Start over</button>}
      {isOwner ? <button className="quiet danger" type="button" onClick={cancel}>Cancel trip</button> : <button className="quiet danger" type="button" onClick={leave}>Leave trip</button>}
      {msg && <span className="hint" role="status">{msg}</span>}
    </div>
  );
}
