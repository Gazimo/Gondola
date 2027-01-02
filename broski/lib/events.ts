"use client";
import { useEffect, useState } from "react";
import { browserClient } from "./supabase/client";
import type { TripStore } from "./useTrip";

// The trip's activity: who joined, answered, vetoed, locked, booked. Kept in the trip_events table
// (supabase/migrations/2027-01-02-spec.sql), so everyone sees the same list on every device.
// Until that table exists, writes fail quietly and the list falls back to "since your last visit".
export type Ev = { id: number; at: string; actor: string; kind: string; data: any };
export type EvKind = "joined" | "answered" | "veto" | "cantgo" | "locked" | "reopened" | "booked" | "startover";

export async function logEvent(store: TripStore, kind: EvKind, data: Record<string, any>) {
  if (!store.live || !store.meId) return;
  const sb = browserClient(); if (!sb) return;
  try { await sb.from("trip_events").insert({ trip_id: store.trip.id, actor: store.meId, kind, data }); } catch {}
}

export function useEvents(store: TripStore) {
  const [evs, setEvs] = useState<Ev[] | null>(null);
  useEffect(() => {
    if (!store.live) { setEvs(null); return; }
    const sb = browserClient(); if (!sb) return;
    let on = true;
    const load = async () => {
      const { data, error } = await sb.from("trip_events").select("id,at,actor,kind,data").eq("trip_id", store.trip.id).order("at", { ascending: false }).limit(30);
      if (!on) return;
      setEvs(error ? null : (data as Ev[]));
    };
    load();
    const ch = sb.channel(`events:${store.trip.id}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "trip_events", filter: `trip_id=eq.${store.trip.id}` }, () => load()).subscribe();
    return () => { on = false; sb.removeChannel(ch); };
  }, [store.live, store.trip.id]);
  return evs;
}

/** When I last looked at this trip's activity, kept in this browser (for the dot on the trip card). */
export const seenKey = (trip: string) => `gondola-ev-seen:${trip}`;
