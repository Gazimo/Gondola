"use client";
import { useEffect, useRef, useState } from "react";
import { snap, changes, loadSeen, saveSeen, type Change, type Snap } from "@/lib/activity";
import type { TripStore } from "@/lib/useTrip";

// Keeps riders in the loop without notifications: what changed since their last visit,
// and a short note whenever someone else does something while they're on the page.
export default function Live({ store, go }: { store: TripStore; go: (tab: string) => void }) {
  const [since, setSince] = useState<Change[]>([]);
  const [toasts, setToasts] = useState<(Change & { k: number })[]>([]);
  const prev = useRef<Snap | null>(null);
  const ready = useRef(false);
  const cur = snap(store);
  const sig = JSON.stringify(cur);
  const tripId = store.trip.id;

  // Once the trip has loaded: compare with what this browser saw last time.
  useEffect(() => {
    if (!store.live || ready.current || !store.members.length) return;
    ready.current = true;
    const seen = loadSeen(tripId);
    if (seen) setSince(changes(seen, cur, store).slice(0, 8));
    prev.current = cur;
    saveSeen(tripId, cur);
  }, [sig]); // eslint-disable-line

  // Live: a short note for each change someone else makes while I'm here.
  useEffect(() => {
    if (!ready.current || !prev.current) return;
    const cs = changes(prev.current, cur, store);
    prev.current = cur; saveSeen(tripId, cur);
    if (!cs.length) return;
    const add = cs.slice(0, 3).map((c, i) => ({ ...c, k: Date.now() + i }));
    setToasts((t) => [...t, ...add].slice(-4));
    add.forEach((c) => setTimeout(() => setToasts((t) => t.filter((x) => x.k !== c.k)), 6000));
  }, [sig]); // eslint-disable-line

  if (!store.live) return null;
  return (
    <>
      {since.length > 0 && (
        <div className="since" role="status">
          <div className="row" style={{ justifyContent: "space-between" }}><b>Since you were last here</b>
            <button className="btn ghost small" type="button" onClick={() => setSince([])}>Got it</button></div>
          <ul>{since.map((c, i) => <li key={i}><button type="button" className="link" onClick={() => { go(c.tab); setSince([]); }}>{c.text}</button></li>)}</ul>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <button key={t.k} type="button" className="toast" onClick={() => go(t.tab)}>{t.text}</button>)}
      </div>
    </>
  );
}
