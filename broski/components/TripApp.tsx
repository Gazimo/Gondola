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
import { track } from "@/lib/track";

const TABS = [
  ["survey", "Survey"], ["rank", "Vote"], ["resorts", "Resorts"], ["travel", "Travel"], ["bookings", "Bookings"],
  ["costs", "Costs"], ["crew", "Crew"], ["snow", "Snow"],
] as const;

type Props = { mode: "demo" } | { mode: "live"; trip: Trip; userId: string };

export default function TripApp(props: Props) {
  const store = useTrip(props as any);
  const [tab, setTab] = useState<string>("survey");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try { const t = localStorage.getItem(`gondola-tab:${store.trip.id}`); if (t && TABS.some(([k]) => k === t)) setTab(t); } catch {}
  }, [store.trip.id]);
  const go = (t: string, setup?: boolean) => {
    setTab(t); store.setTab(t); try { localStorage.setItem(`gondola-tab:${store.trip.id}`, t); } catch {}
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
    rank: d.stage === "shortlist" && !d.locked && !(d.vetoes || {})[store.meId] && !(d.votes || {})[store.meId]?.length,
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
        <h1>{store.trip.name}</h1>
        {!store.live && (
          <div className="guide">
            <span>You&apos;re <b>Max</b>, the organizer. Leo and Sam already answered the survey.</span>
            <span className="hint">Follow the steps below: make the shortlist, veto one resort, then lock the resort and the week.</span>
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
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}>{l}{todo[k] && tab !== k ? <i className="todo" aria-label=" (waiting for you)" /> : null}</button>)}
      </nav>

      {tab === "survey" && <Survey store={store} />}
      {tab === "rank" && <Ranking store={store} />}
      {tab === "resorts" && <Resorts store={store} />}
      {tab === "travel" && <Travel store={store} />}
      {tab === "bookings" && <Bookings store={store} />}
      {tab === "costs" && <Costs store={store} />}
      {tab === "crew" && <Crew store={store} />}
      {tab === "snow" && <Snow store={store} />}
    </div>
  );
}
