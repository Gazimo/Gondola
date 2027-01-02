"use client";
import { useEffect, useState } from "react";
import { useEvents, seenKey, type Ev } from "@/lib/events";
import { byId, weekLabel } from "@/lib/engine";
import { LABEL } from "@/lib/booked";
import type { TripStore } from "@/lib/useTrip";

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};

export function eventText(e: Ev, name: (id: string) => string) {
  const who = name(e.actor), resort = (id?: string) => (byId(id) as any)?.label || "the resort";
  switch (e.kind) {
    case "joined": return `${who} joined the trip`;
    case "answered": return `${who} answered the survey`;
    case "veto": return `${who} disliked ${resort(e.data?.resort)}`;
    case "cantgo": return `${who} can't make it`;
    case "locked": return `${who} locked ${resort(e.data?.resort)}${e.data?.week ? `, ${weekLabel(e.data.week)}` : ""}`;
    case "reopened": return `${who} reopened the decision`;
    case "booked": return `${who} booked ${e.data?.title || LABEL[e.data?.kind as keyof typeof LABEL] || "something"}`;
    case "startover": return `${who} started the trip over`;
    default: return `${who} updated the trip`;
  }
}

// What happened on the trip, newest first, the same list on every device. Empty until the events table exists.
export default function Activity({ store }: { store: TripStore }) {
  const evs = useEvents(store);
  const [all, setAll] = useState(false);
  const name = (id: string) => (id === store.meId ? "You" : (store.members.find((m) => m.id === id)?.name || "Someone").split(" ")[0]);
  useEffect(() => { if (evs?.length) try { localStorage.setItem(seenKey(store.trip.id), evs[0].at); } catch {} }, [evs, store.trip.id]);
  if (!evs || !evs.length) return null;
  const shown = all ? evs : evs.slice(0, 4);
  return (
    <section className="activity" aria-label="What happened">
      <b className="k">What happened</b>
      <ul>{shown.map((e) => <li key={e.id}><span>{eventText(e, name)}</span><small>{ago(e.at)}</small></li>)}</ul>
      {evs.length > 4 && <button type="button" className="quiet" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${evs.length}`}</button>}
    </section>
  );
}
