"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { carve } from "@/lib/carve";
import { Ride } from "./Skier";

// Tiny skiers carving down behind every screen, a few at a time.
const JACKETS = ["#F07A3E", "#2F6FD1", "#3F8B5B", "#D9433B", "#8A5CF6"];
type Run = { d: string; dur: number; delay: number; c: string; board: boolean };

function runs(w: number, h: number): Run[] {
  const n = w > 900 ? 5 : 3;
  return Array.from({ length: n }, (_, i) => {
    const lane = (i + 0.5) / n, x0 = w * (lane + (Math.random() - 0.5) * 0.15), drift = (Math.random() - 0.5) * w * 0.25;
    const d = carve((t) => [x0 + drift * t, -20 + (h + 40) * t], 3 + Math.round(h / 400), 18 + Math.random() * 14);
    return { d, dur: Math.round((h / 22) + Math.random() * 10), delay: i * 5 + Math.random() * 4, c: JACKETS[i % JACKETS.length], board: i % 3 === 1 };
  });
}

export default function Slopes() {
  const path = usePathname();
  const [s, setS] = useState<{ w: number; h: number; r: Run[] } | null>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t = 0;
    const make = () => { const w = window.innerWidth, h = window.innerHeight; setS({ w, h, r: runs(w, h) }); };
    const onResize = () => { clearTimeout(t); t = window.setTimeout(make, 300) as unknown as number; };
    make(); window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); clearTimeout(t); };
  }, []);
  if (!s || path === "/promo" || path === "/tour") return null;
  return (
    <svg className="slopes" viewBox={`0 0 ${s.w} ${s.h}`} aria-hidden="true">
      {s.r.map((r, i) => <Ride key={`${s.w}-${i}`} {...r} />)}
    </svg>
  );
}
