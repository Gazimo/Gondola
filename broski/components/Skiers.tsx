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

export type Run = { d: string; c: string; board?: boolean; speed?: number; delay?: number; turns?: number; amp?: number };

// Skiers riding paths drawn in the art's own coordinates (w × h), laid over the art at its real
// size so they keep their shape however the art is stretched. They turn with the path and face the
// way they go, tilting with the slope.
export default function SkiLayer({ w, h, runs, scale: base = 1, relative }: { w: number; h: number; runs: Run[]; scale?: number; relative?: boolean }) {
  const box = useRef<HTMLDivElement>(null), gs = useRef<(SVGGElement | null)[]>([]);
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ W: el.clientWidth, H: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!on || !size || !size.W) return;
    const sx = size.W / w, sy = size.H / h;
    const scale = relative ? base * sx : base;
    const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const tracks = runs.map((r) => {
      probe.setAttribute("d", r.d); const L0 = probe.getTotalLength();
      const at = (t: number): [number, number] => { const q = probe.getPointAtLength(L0 * t); return [q.x * sx, q.y * sy]; };
      const len = L0 * Math.hypot(sx, sy) / Math.SQRT2;
      const d = carve(at, r.turns ?? Math.max(3, Math.round(len / 70)), (r.amp ?? 9) * scale, 160);
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d);
      return { p, L: p.getTotalLength(), speed: (r.speed ?? 70) * scale, delay: (r.delay ?? 0) * 1000 };
    });
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => {
      tracks.forEach((tr, i) => {
        const g = gs.current[i]; if (!g) return;
        const runMs = (tr.L / tr.speed) * 1000, cycle = runMs + 1800;
        const ms = now - t0 - tr.delay;
        if (ms < 0) { g.style.opacity = "0"; return; }
        const k = ms % cycle;
        if (k > runMs) { g.style.opacity = "0"; return; }
        const s = (k / runMs) * tr.L, a = tr.p.getPointAtLength(s), b = tr.p.getPointAtLength(Math.min(tr.L, s + 2));
        const dx = b.x - a.x, dy = b.y - a.y, dir = dx < 0 ? -1 : 1;
        const tilt = Math.max(-10, Math.min(32, (Math.atan2(dy, Math.abs(dx) || 0.001) * 180) / Math.PI));
        const fade = Math.min(1, k / 250, (runMs - k) / 250);
        g.style.opacity = String(fade);
        g.setAttribute("transform", `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) scale(${dir * scale} ${scale}) rotate(${tilt.toFixed(1)})`);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, size, runs, w, h, base, relative]);
  return (
    <div className="skilayer" ref={box} aria-hidden="true">
      {on && size && <svg width={size.W} height={size.H} viewBox={`0 0 ${size.W} ${size.H}`}>
        {runs.map((r, i) => <g key={i} ref={(el) => { gs.current[i] = el; }} style={{ opacity: 0 }}><SideSkier c={r.c} board={r.board} /></g>)}
      </svg>}
    </div>
  );
}
