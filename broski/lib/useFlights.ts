"use client";
import { useEffect, useState } from "react";

// Real return fares for one airport and the trip's exact dates (see /api/flights).
export type Flight = { price: number; airline: string; number: string; at: string; back: string; stops: number | null; backStops: number | null; minutes: number | null; link: string };
const cache = new Map<string, Promise<{ live: boolean; flights: Flight[] }>>();
export function useFlights(origin?: string, dest?: string, out?: string, back?: string) {
  const [st, setSt] = useState<{ loading: boolean; live: boolean; flights: Flight[] }>({ loading: true, live: false, flights: [] });
  useEffect(() => {
    if (!origin || !dest || !out || !back || origin === dest) { setSt({ loading: false, live: false, flights: [] }); return; }
    const key = `${origin}:${dest}:${out}:${back}`;
    if (!cache.has(key)) cache.set(key, fetch(`/api/flights?origin=${origin}&dest=${dest}&out=${out}&back=${back}`).then((r) => r.json()).catch(() => ({ live: false, flights: [] })));
    let on = true; setSt((s) => ({ ...s, loading: true }));
    cache.get(key)!.then((j) => { if (on) setSt({ loading: false, live: !!j?.live, flights: j?.flights || [] }); });
    return () => { on = false; };
  }, [origin, dest, out, back]);
  return st;
}
export const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
