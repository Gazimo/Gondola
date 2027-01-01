"use client";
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
import Snow from "./Snow";
import Travel from "./Travel";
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


type Props = { mode: "demo"; tour?: boolean } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  const [copied, setCopied] = useState(false);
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
    if (!prev) { if (!tour) setStep(reached); return; }
    // Setup is done the moment there are dates, but the captain may still be
    // picking more months, so setup waits for its own Next button instead of jumping ahead.
    // Likewise a friend answering doesn't pull the captain off the invite screen or their own survey.
    const setupDone = step === 1 && isOwner && !mine;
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
  // While a rider answers for the first time, the survey's own Back and Next take the bottom bar.
  const flowing = !!store.loaded && !!store.meId && !mine && (step === 1 && (!isOwner || invited));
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
  } else if (step === 1 && isOwner && !mine && !invited) {
    kicker = "Station 2 · Gather the crew";
    title = "Invite the crew";
    lead = "";
    const others = store.members.filter((m) => m.id !== store.meId);
    const waInvite = `Ski trip "${store.trip.name}" 🏂 Join the crew and answer the 2-minute survey so we can pick a resort: ${inviteUrl}`;
    body = <div className="invite2">
      {inviteUrl
        ? <a className="btn wa" href={`https://wa.me/?text=${encodeURIComponent(waInvite)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("invite_whatsapp", { crew: store.members.length })}>Invite on WhatsApp</a>
        : <button className="btn wa" type="button" disabled>Invite on WhatsApp</button>}
      {inviteUrl && <div className="linkbox">
        <span className="inv-link" aria-label="Invite link" onCopy={() => track("invite_link_selected", { crew: store.members.length })}>{inviteUrl.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={invite}>{copied ? "Copied ✓" : "Copy"}</button>
      </div>}
      <ul className="wholist slim">
        {store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}</span><span className="tag ok">Joined</span></li>)}
        {!others.length && <li className="inv-wait"><span className="av">?</span><span className="grow">Friends show up here as they join</span></li>}
      </ul>
    </div>;
    act = others.length ? <button className="btn" type="button" onClick={doneInviting}>Next: your answers</button>
      : <button className="quiet" type="button" onClick={doneInviting}>Skip for now</button>;
  } else if (step === 1) {
    kicker = "Station 2 · Gather the crew";
    title = isOwner ? (mine ? "Get everyone's answers" : "Your answers") : mine ? "You're in" : "Your answers";
    lead = "";
    const waiting = store.members.filter((m) => !answered.has(m.id));
    const leaders = !isOwner && mine ? withMatch(rankResorts(groupParams(store.responses, d), d)).slice(0, 3) : [];
    body = !mine ? <Survey store={store} noSetup /> : !isOwner ? <>
      {/* A rider who has answered: where the trip stands and what's leading, instead of a dead end. */}
      <div className="panel status">
        <div className="st-h"><span className="st-ok" aria-hidden>✓</span><div><b>{captain} picks the resort next</b><span className="hint">{waiting.length ? `${answered.size} of ${store.members.length} answered · waiting on ${waiting.map((m) => (m.name || "?").split(" ")[0]).join(", ")}` : "Everyone answered"}</span></div></div>
        <div className="meter" role="progressbar" aria-label="Answers in" aria-valuemin={0} aria-valuemax={store.members.length} aria-valuenow={answered.size}><i style={{ width: `${store.members.length ? (answered.size / store.members.length) * 100 : 0}%` }} /></div>
      </div>
      {leaders.length > 0 && <div className="panel lead3">
        <h3>Leading right now</h3>
        <ol>{leaders.map((x: any, i: number) => <li key={x.r.id}><span className="l3-n">{i + 1}</span><span className="grow"><b>{x.r.label}</b><span className="hint">{x.r.countryName}</span></span><span className="l3-m">{x.match}%</span></li>)}</ol>
      </div>}
      <details className="panel"><summary><b>Your answers</b></summary><Survey store={store} noSetup /></details>
    </> : <>
      <div className="panel">
        <h2>{answered.size} of {store.members.length} answered</h2>
        <div className="meter" role="progressbar" aria-label="Answers in" aria-valuemin={0} aria-valuemax={store.members.length} aria-valuenow={answered.size}><i style={{ width: `${store.members.length ? (answered.size / store.members.length) * 100 : 0}%` }} /></div>
        <ul className="wholist">{store.members.map((m) => <li key={m.id}><span className="av">{(m.name || "?")[0]}</span><span className="grow">{m.name}{m.id === store.meId ? " (you)" : ""}{m.role === "owner" ? " · captain" : ""}</span>{answered.has(m.id) ? <span className="tag ok">✓ Answered</span> : <span className="tag wait">Not yet</span>}</li>)}</ul>
        {waNudge && <div className="row">{waNudge}{isOwner && <button className="btn ghost" type="button" onClick={invite}>{copied ? "Link copied ✓" : "Copy invite link"}</button>}</div>}
      </div>
      <details className="panel"><summary><b>Your answers</b></summary><Survey store={store} noSetup /></details>
    </>;
    act = reached >= 2 || mine ? <button className="btn" type="button" onClick={() => toStep(2)}>{isOwner ? "Pick the resort now" : "See all and vote"}</button> : null;
  } else if (step === 2) {
    kicker = "Station 3 · Captain's call";
    title = d.locked ? `${resortName} it is` : isOwner ? "Pick the resort" : `${captain} is picking the resort`;
    lead = d.locked && d.week ? weekLabel(d.week, tripNights(store.responses)) : "";
    body = <Ranking store={store} bare />;
    act = d.locked ? <button className="btn" type="button" onClick={() => toStep(3)}>Start booking</button> : null;
  } else if (step === 3) {
    kicker = "Station 4 · Lock it in";
    title = open.length ? "Book the trip" : "All booked"; lead = "";
    body = <Bookings store={store} />;
    act = <button className={open.length ? "btn ghost" : "btn"} type="button" onClick={() => toStep(4)}>{open.length ? "Skip to the trip page" : "On to the trip"}</button>;
  } else {
    kicker = "Station 5 · Send it";
    if (ts.stage === "after") { title = "Welcome back"; lead = ""; body = <Costs store={store} />; }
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
      <button type="button" className="mrow" onClick={(e) => { shut(e); toPage("survey"); }}>My answers</button>
      {store.live && inviteUrl && <button type="button" className="mrow" onClick={invite}>{copied ? "Link copied ✓" : "Copy invite link"}</button>}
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
          {store.live ? <AccountMenu face={store.members.find((m) => m.id === store.meId)?.card?.avatar}>{more}<TripMenu store={store} inline /></AccountMenu>
            : <details className="menu"><summary aria-label="More: all resorts, your survey answers"><i className="av">M</i></summary><div className="pop">{more}</div></details>}
        </div>
      </header>

      <div className={`wz-body${page ? " pg" : ""}${flowing && !page ? " flow" : ""}`}>
      <aside className="wz-side">
        <div ref={hero}><Climb step={step} reached={reached} open={canOpen} onGo={toStep} /></div>
        {!store.live && !tour && <div className="exbar"><span>Example trip</span><Link href="/login?next=/new">Start your own →</Link></div>}
        <Overview store={store} step={step} reached={reached} resortName={resortName} captain={captain} isOwner={isOwner} mine={mine} open={open} daysToGo={ts.daysToGo} go={(i) => toStep(i)} />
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
              {page === "crew" && <Crew store={store} />}
              {page === "resorts" && <Resorts store={store} />}
              {page === "travel" && <Travel store={store} />}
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
      {!page && (act || step > 1) && !flowing && (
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
      {party && <Party kind={party} store={store} resort={resortName} link={inviteUrl || (!store.live && typeof window !== "undefined" ? `${location.origin}/demo` : "")} when={d.week ? weekLabel(d.week, tripNights(store.responses)) : ""} onDone={() => { if (party === "booked") toStep(4); setParty(null); }} />}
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
function Party({ kind, store, resort, link, when, onDone }: { kind: "locked" | "card" | "booked"; store: ReturnType<typeof useTrip>; resort: string; link: string; when: string; onDone: () => void }) {
  const me = store.members.find((m) => m.id === store.meId);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onDone(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []); // eslint-disable-line
  const [flakes] = useState(() => Array.from({ length: 22 }, () => ({ l: Math.random() * 100, t: 1.6 + Math.random() * 1.6, d: Math.random() * 0.4 })));
  const T = {
    locked: { stamp: "LOCKED", big: `${resort}, here we come`, sub: "Booking is open.", btn: "Start booking" },
    card: { stamp: "", big: "Your card is in", sub: "The captain picks next.", btn: "Nice" },
    booked: { stamp: "ALL BOOKED", big: "The trip is set", sub: "Now we wait for snow.", btn: "Go to the trip page" },
  }[kind];
  return (
    <div className="party" role="dialog" aria-modal="true" aria-labelledby="party-t">
      {flakes.map((f, i) => <i key={i} className="flake" style={{ left: `${f.l}%`, animationDuration: `${f.t}s`, animationDelay: `${f.d}s` }} />)}
      <div className="box">
        {T.stamp && <span className="stamp">{T.stamp}</span>}
        {kind === "card" && me && <div className="reveal"><PlayerCard m={me} onEdit={() => {}} mine /></div>}
        <div className="big" id="party-t">{T.big}</div>
        <p className="lead">{T.sub}</p>
        {kind === "locked" && link && <a className="btn wa" href={`https://wa.me/?text=${encodeURIComponent(`${resort}${when ? `, ${when}` : ""}: it's locked 🎿 Book your flight and mark it in Gondola so we all see what's left: ${link}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track("locked_whatsapp")}>Tell the crew on WhatsApp</a>}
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
        <h3>🔒 {name} opens once the resort is locked</h3>
        <button className="btn small" type="button" onClick={() => go("rank")}>{isOwner ? "Pick the resort" : "See the best fits"}</button>
      </div>
    </section>
  );
}


// Where the trip stands, in one place: where, when, who, and the one thing that happens next.
function Overview({ store, step, reached, resortName, captain, isOwner, mine, open, daysToGo, go }: {
  store: ReturnType<typeof useTrip>; step: number; reached: number; resortName: string; captain: string; isOwner: boolean; mine: boolean;
  open: string[]; daysToGo?: number; go: (i: number) => void;
}) {
  const d = store.trip.details;
  const answered = new Set(store.responses.map((r) => r.userId));
  const nights = tripNights(store.responses);
  const lead = useMemo(() => (d.locked || !store.responses.length ? null : rankResorts(groupParams(store.responses, d), d)[0]?.r), [store.responses, d]);
  const first = (n?: string) => (n || "?").split(" ")[0];
  const waiting = store.members.filter((m) => !answered.has(m.id));
  let next = "", to = -1;
  if (!mine) { next = "Answer the survey, it takes 2 minutes"; to = 1; }
  else if (reached <= 1) next = waiting.length ? `Waiting on ${waiting.map((m) => first(m.name)).join(", ")} to answer` : isOwner ? "Everyone answered. Pick the resort" : `${first(captain)} picks the resort`, to = !waiting.length && isOwner ? 2 : -1;
  else if (!d.locked) { next = isOwner ? "Lock the resort and week" : `${first(captain)} locks the resort. You can vote on the pick`; to = 2; }
  else if (open.length) { next = `Book: ${open.slice(0, 2).join(", ")}${open.length > 2 ? ` and ${open.length - 2} more` : ""}`; to = 3; }
  else next = daysToGo != null && daysToGo > 0 ? `All booked. ${daysToGo} day${daysToGo === 1 ? "" : "s"} to go` : "All booked. Enjoy the trip";
  const steps: [string, boolean][] = [["Survey", reached > 1 || (reached === 1 && !waiting.length)], ["Pick", !!d.locked], ["Book", !!d.locked && !open.length], ["Ski", !!d.locked && !open.length && daysToGo != null && daysToGo <= 0]];
  return (
    <section className="ovw" aria-label="Where the trip stands">
      <div className="ovw-h"><h1>{resortName || store.trip.name}</h1>{resortName && <span className="hint">{store.trip.name}</span>}</div>
      <dl className="ovw-f">
        {!resortName && <div><dt>Where</dt><dd>{lead ? <>Not locked · <span className="hint">leading: {(lead as any).label}</span></> : "Not picked yet"}</dd></div>}
        <div><dt>When</dt><dd>{d.week ? weekLabel(d.week, nights) : "Not set yet"}</dd></div>
        <div><dt>Who</dt><dd className="ovw-who">
          <span className="avs">{store.members.slice(0, 6).map((m) => <i key={m.id} className={answered.has(m.id) ? "in" : ""} title={m.name}>{(m.name || "?")[0]}</i>)}</span>
          <span>{store.members.length} {store.members.length === 1 ? "rider" : "riders"}{!d.locked && store.members.length ? ` · ${answered.size} answered` : ""}</span>
        </dd></div>
      </dl>
      <ol className="ovw-s">{steps.map(([l, done], i) => <li key={l} className={done ? "done" : step === i + 1 ? "now" : ""}>{done ? "✓ " : ""}{l}</li>)}</ol>
      <div className="ovw-n"><span className="k">Next</span>{to >= 0 && to !== step ? <button type="button" className="linklike" onClick={() => go(to)}>{next} →</button> : <b>{next}</b>}</div>
      {store.peers.length > 0 && (
        <div className="online"><span className="dot" />
          <span>{store.peers.length === 1 ? "Online now" : `${store.peers.length} online now`}</span>
          {store.peers.map((p) => <span className="op" key={p.key}><i>{(p.name || "?")[0]}</i>{p.me ? `${p.name} (you)` : p.name}</span>)}
        </div>
      )}
      {store.live && <TripActions store={store} isOwner={isOwner} go={go} />}
    </section>
  );
}

// Start over, start a new trip, or cancel this one, where the trip's status is, not buried in a menu.
function TripActions({ store, isOwner, go }: { store: ReturnType<typeof useTrip>; isOwner: boolean; go: (i: number) => void }) {
  const d = store.trip.details;
  const [msg, setMsg] = useState("");
  const picked = !!(d.locked || d.week || d.stage === "locked" || (d.shortlist || []).length);
  const run = async (fn: () => Promise<void>) => { setMsg(""); try { await fn(); } catch (e: any) { setMsg(e?.message || "That didn't work. Try again."); } };
  const startOver = () => confirm(`Start "${store.trip.name}" over? The resort and dates are unlocked${(d.bookings || []).length ? " and what the crew marked as booked is cleared" : ""}. The crew and their answers stay.`)
    && run(async () => { await store.updateDetails((x) => ({ ...x, stage: "survey", locked: undefined, week: undefined, shortlist: [], vetoes: {}, bookings: [] })); track("trip_started_over"); go(1); });
  const cancel = () => confirm(`Cancel "${store.trip.name}" for everyone? The trip and everyone's answers are deleted. This can't be undone.`)
    && run(async () => { await store.deleteTrip(); track("trip_cancelled"); location.href = "/"; });
  const leave = () => confirm(`Leave "${store.trip.name}"? Your answers go too.`) && run(async () => { await store.leaveTrip(); location.href = "/"; });
  return (
    <div className="ovw-a">
      <Link className="btn ghost small" href="/new">New trip</Link>
      {isOwner && picked && <button className="btn ghost small" type="button" onClick={startOver}>Start over</button>}
      {isOwner ? <button className="quiet danger" type="button" onClick={cancel}>Cancel trip</button> : <button className="quiet danger" type="button" onClick={leave}>Leave trip</button>}
      {msg && <span className="hint" role="status">{msg}</span>}
    </div>
  );
}
