"use client";
import { useEffect, useState } from "react";
import { setLiveFares } from "./engine";

// Loads recent real fares for the trip's home airport and month into the engine, and returns a
// counter that changes when they arrive, so rankings and travel plans recompute with real prices.
const cache = new Map<string, Promise<any>>();
export function useFares(home?: string, week?: string) {
  const [ver, setVer] = useState(0);
  const [info, setInfo] = useState<{ live: boolean; n: number }>({ live: false, n: 0 });
  const month = week?.slice(0, 7);
  useEffect(() => {
    if (!home || !month) return;
    const key = `${home}:${month}`;
    if (!cache.has(key)) cache.set(key, fetch(`/api/fares?origin=${home}&month=${month}`).then((r) => r.json()).catch(() => ({ live: false, fares: {} })));
    let on = true;
    cache.get(key)!.then((j) => {
      if (!on) return;
      const n = Object.keys(j?.fares || {}).length;
      if (n) { setLiveFares(home, j.fares); setVer((v) => v + 1); }
      setInfo({ live: !!j?.live, n });
    });
    return () => { on = false; };
  }, [home, month]);
  return { ver, ...info };
}
