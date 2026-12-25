"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTrip } from "@/lib/useTrip";
import type { Trip } from "@/lib/types";
import Survey from "./Survey";
import Ranking from "./Ranking";
import Resorts from "./Resorts";
import Bookings from "./Bookings";
import Costs from "./Costs";
import Crew from "./Crew";
import Snow from "./Snow";
import Travel from "./Travel";
import TripMenu, { Journey } from "./TripSettings";
import AccountMenu from "./AccountMenu";
import Live from "./Live";
import Peaks from "./Peaks";
import { track } from "@/lib/track";
import { ALL_TABS, AFTER_LOCK, homeTab, tabsFor, tripStage, tripNights } from "@/lib/stage";
import { byId, weekLabel } from "@/lib/engine";


type Props = { mode: "demo" } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  const [tab, setTab] = useState<string>("survey");
  const [copied, setCopied] = useState(false);
  const [more, setMore] = useState(false);
  const { stage } = tripStage(store.trip.details, store.members, store.responses);
  const tabs = tabsFor(stage);
  const resortName = store.trip.details.locked ? (byId(store.trip.details.locked) as any)?.label : "";
  const lockedOut = (k: string) => stage === "plan" && AFTER_LOCK.includes(k);

  // Open on what matters for the trip's stage; remember the rider's last tab only within the same stage.
  useEffect(() => {
    let t = homeTab(stage);
    try { const s = localStorage.getItem(`gondola-tab:${store.trip.id}`); const [st, k] = (s || "").split(":"); if (st === stage && k && ALL_TABS[k]) t = k; } catch {}
    setTab(t);
  }, [store.trip.id, stage]);
  const go = (t: string, setup?: boolean) => {
    setTab(t); store.setTab(t); try { localStorage.setItem(`gondola-tab:${store.trip.id}`, `${stage}:${t}`); } catch {}
    setTimeout(() => {
      if (setup) window.dispatchEvent(new Event("gondola:setup"));
      document.querySelector(setup ? "#setup" : "nav[role=tablist]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };
  useEffect(() => { if (store.live) track("trip_opened", { crew: store.members.length, stage: store.trip.details.stage || "survey" }); }, [store.trip.id]); // eslint-disable-line
  const [inviteUrl, setInviteUrl] = useState("");
  useEffect(() => { if (store.trip.joinCode) setInviteUrl(`${location.origin}/join/${store.trip.joinCode}`); }, [store.trip.joinCode]);

  const invite = async () => {
    if (!store.trip.joinCode) return;
    const url = `${location.origin}/join/${store.trip.joinCode}`;
    track("invite_copied", { crew: store.members.length });
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt("Invite link", url); }
  };

  const d = store.trip.details;
  const todo: Record<string, boolean> = store.meId && store.loaded ? {
    survey: !store.responses.some((r) => r.userId === store.meId),
    travel: !!d.locked && !store.members.find((m) => m.id === store.meId)?.card.flight?.land,
  } : {};

  return (
    <div className="wrap">
      <header>
        <div className="topbar">
          <Link className="brand" href="/">Gon<span>dola</span></Link>
          {store.live ? (
            <div className="tools">
              <button className="btn ghost small" onClick={invite}>{copied ? "Link copied ✓" : "Copy invite link"}</button>
              <TripMenu store={store} />
              <AccountMenu />
            </div>
          ) : <span className="banner">Demo crew · changes stay in this tab</span>}
        </div>
        <div className="art">
          <Peaks />
          <div className="hb">
            <h1>{resortName || store.trip.name}</h1>
            <span className="hint">{resortName ? `${store.trip.name}${store.trip.details.week ? ` · ${weekLabel(store.trip.details.week, tripNights(store.responses))}` : ""} · ${store.members.length} riders` : `${store.members.length} ${store.members.length === 1 ? "rider" : "riders"} · planning`}</span>
          </div>
        </div>
        {!store.live && (
          <div className="guide">
            <span>You&apos;re <b>Max</b>, the captain. Leo and Sam already answered the survey.</span>
            <span className="hint">Follow the steps below: look at the best fits and lock the resort and the week. No waiting on anyone.</span>
            <Link className="btn small" href="/login?next=/new">Start a real trip</Link>
          </div>
        )}
        {store.peers.length > 0 && (
          <div className="online"><span className="dot" />
            <span>{store.peers.length === 1 ? "Online now" : `${store.peers.length} online now`}</span>
            {store.peers.map((p) => <span className="op" key={p.key}><i>{(p.name || "?")[0]}</i>{p.me ? `${p.name} (you)` : p.name}{p.tab ? <small> · {p.tab}</small> : null}</span>)}
          </div>
        )}
        <Journey store={store} inviteUrl={inviteUrl} go={go} />
        <Live store={store} go={go} />
      </header>

      <nav role="tablist" aria-label="Sections">
        {tabs.map((k, i) => <button key={k} role="tab" aria-selected={tab === k} className={[lockedOut(k) ? "locked" : "", i >= 4 ? "desk" : ""].join(" ").trim() || undefined} onClick={() => { setMore(false); go(k); }}><TabIcon k={k} />{lockedOut(k) ? "🔒 " : ""}{ALL_TABS[k]}{todo[k] && tab !== k ? <i className="todo" aria-label=" (waiting for you)" /> : null}</button>)}
        <button type="button" className="mob" aria-expanded={more} aria-selected={tabs.indexOf(tab) >= 4} onClick={() => setMore(!more)}><TabIcon k="more" />More</button>
      </nav>
      {more && (
        <div className="more" role="menu" aria-label="More sections">
          {tabs.slice(4).map((k) => <button key={k} role="menuitem" aria-current={tab === k ? "page" : undefined} onClick={() => { setMore(false); go(k); }}>{lockedOut(k) ? "🔒 " : ""}{ALL_TABS[k]}</button>)}
        </div>
      )}

      {lockedOut(tab) ? <LockedTab store={store} name={ALL_TABS[tab]} go={go} /> : <>
      {tab === "survey" && <Survey store={store} />}
      {tab === "rank" && <Ranking store={store} />}
      {tab === "resorts" && <Resorts store={store} />}
      {tab === "travel" && <Travel store={store} />}
      {tab === "bookings" && <Bookings store={store} />}
      {tab === "costs" && <Costs store={store} />}
      {tab === "crew" && <Crew store={store} />}
      {tab === "snow" && <Snow store={store} />}
      </>}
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

// Line icons for the phone tab bar.
const ICONS: Record<string, string> = {
  survey: "M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1",
  rank: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  resorts: "m3 20 6-10 4 6 3-4 5 8z",
  travel: "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  bookings: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  costs: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15 9.5c-.6-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.3 0 3.2 6 1.7 6 4.9 0 1.4-1.3 2.3-3 2.3-1.4 0-2.5-.6-3-1.6M12 6v2M12 16v2",
  crew: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M17 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c0-2 1-4 3-4.5 2 .5 3 2.5 3 4.5",
  snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
function TabIcon({ k }: { k: string }) {
  return <svg className="ti" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[k] || ICONS.more} /></svg>;
}
