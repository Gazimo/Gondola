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
        <div className="poster">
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
        {resortName && <div className="eyebrow" style={{ color: "var(--sun)", position: "relative" }}>{resortName}{store.trip.details.week ? ` · ${weekLabel(store.trip.details.week, tripNights(store.responses))}` : ""}</div>}
        <h1>{store.trip.name}</h1>
        <Peaks />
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
        {tabs.map((k) => <button key={k} role="tab" aria-selected={tab === k} className={lockedOut(k) ? "locked" : undefined} onClick={() => go(k)}>{lockedOut(k) ? "🔒 " : ""}{ALL_TABS[k]}{todo[k] && tab !== k ? <i className="todo" aria-label=" (waiting for you)" /> : null}</button>)}
      </nav>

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

