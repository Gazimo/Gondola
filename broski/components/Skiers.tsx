"use client";
import { useEffect, useRef, useState } from "react";
import { carve } from "@/lib/carve";

// A tiny skier seen from the side, like on a piste map: feet at (0,0), facing right.
export function SideSkier({ c, board }: { c: string; board?: boolean }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {board
        ? <path d="M-6.5 0.2 L6.5 0.2" stroke="#1F2328" strokeWidth="1.8" />
        : <path d="M-6.5 0 L6 0 Q7.6 0 8.2 -1.4" stroke="#1F2328" strokeWidth="1.1" fill="none" />}
      {!board && <path d="M4.2 -7.4 L-1.8 0.4" stroke="#1F2328" strokeWidth="0.6" />}
      <path d={board ? "M-2.5 -0.4 L-1.2 -4 L0 -6.4 M2.5 -0.4 L1.6 -4 L0 -6.4" : "M0.6 -0.4 L2.6 -4 L-0.2 -6.4"} stroke="#2A3340" strokeWidth="1.6" fill="none" />
      <path d={board ? "M0 -6.4 L0.6 -10.4" : "M-0.2 -6.4 L1.8 -10.4"} stroke={c} strokeWidth="2.6" />
      <path d={board ? "M0.4 -9.6 L-3.4 -8.2 M0.6 -9.4 L4 -8.4" : "M1.6 -9.8 L4.2 -7.4"} stroke={c} strokeWidth="1.2" />
      <circle cx={board ? 1 : 2.6} cy="-12.2" r="1.7" fill="#1F2328" />
    </g>
  );
}

export type Run = { d: string; c?: string; board?: boolean; speed?: number; turns?: number; amp?: number };

// Skiers riding paths drawn in the art's own coordinates (w × h), laid over the art at its real
// size so they keep their shape however the art is stretched. Each skier picks a run from the list
// at random every time, so they head down different faces, both ways. They face where they go
// and tilt with the slope.
const JACKETS = ["#2F6FD1", "#F07A3E", "#3F8B5B", "#D9433B", "#8A5CF6"];
export default function SkiLayer({ w, h, runs, count = 2, scale: base = 1, relative, speed = 60 }: { w: number; h: number; runs: Run[]; count?: number; scale?: number; relative?: boolean; speed?: number }) {
  const box = useRef<HTMLDivElement>(null), gs = useRef<(SVGGElement | null)[]>([]);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const [on, setOn] = useState(false);
  const [looks] = useState(() => Array.from({ length: count }, (_, i) => ({ c: JACKETS[i % JACKETS.length], board: i % 2 === 1 })));
  useEffect(() => { setOn(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!on || !size || !size.W || !runs.length) return;
    const sx = size.W / w, sy = size.H / h, scale = relative ? base * Math.min(1.8, Math.max(0.95, size.W / 760)) : base;
    const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const make = (r: Run) => {
      probe.setAttribute("d", r.d); const L0 = probe.getTotalLength();
      const at = (t: number): [number, number] => { const q = probe.getPointAtLength(L0 * t); return [q.x * sx, q.y * sy]; };
      const len = L0 * Math.hypot(sx, sy) / Math.SQRT2;
      const turns = (r.turns ?? Math.max(2, Math.round(len / 60))) + Math.round(Math.random() * 2 - 0.5);
      const amp = (r.amp ?? 8) * (0.7 + Math.random() * 0.6) * scale * (Math.random() < 0.5 ? -1 : 1);
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", carve(at, Math.max(1, turns), amp, 140));
      return { p, L: p.getTotalLength(), v: (r.speed ?? speed) * scale * (0.85 + Math.random() * 0.3) };
    };
    const slots = looks.map((_, i) => ({ tr: null as null | ReturnType<typeof make>, start: performance.now() + i * 2200 + Math.random() * 1500, last: -1 }));
    let raf = 0;
    const tick = (now: number) => {
      slots.forEach((sl, i) => {
        const g = gs.current[i]; if (!g) return;
        if (now < sl.start) { g.style.opacity = "0"; return; }
        if (!sl.tr) { let k = Math.floor(Math.random() * runs.length); if (runs.length > 1 && k === sl.last) k = (k + 1) % runs.length; sl.last = k; sl.tr = make(runs[k]); sl.start = now; }
        const tr = sl.tr, runMs = (tr.L / tr.v) * 1000, k = now - sl.start;
        if (k > runMs) { g.style.opacity = "0"; sl.tr = null; sl.start = now + 600 + Math.random() * 2600; return; }
        const s = (k / runMs) * tr.L, a = tr.p.getPointAtLength(s), b = tr.p.getPointAtLength(Math.min(tr.L, s + 2));
        const dx = b.x - a.x, dy = b.y - a.y, dir = dx < 0 ? -1 : 1;
        const tilt = Math.max(-10, Math.min(32, (Math.atan2(dy, Math.abs(dx) || 0.001) * 180) / Math.PI));
        g.style.opacity = String(Math.min(1, k / 250, (runMs - k) / 250));
        g.setAttribute("transform", `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) scale(${dir * scale} ${scale}) rotate(${tilt.toFixed(1)})`);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, size, runs, w, h, base, relative, speed, looks]);
  return (
    <div className="skilayer" ref={box} aria-hidden="true">
      {on && size && <svg width={size.W} height={size.H} viewBox={`0 0 ${size.W} ${size.H}`}>
        {looks.map((l, i) => <g key={i} ref={(el) => { gs.current[i] = el; }} style={{ opacity: 0 }}><SideSkier c={l.c} board={l.board} /></g>)}
      </svg>}
    </div>
  );
}
