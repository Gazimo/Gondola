"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

type Stop = { title: string; text: string; icon: React.ReactNode };
type Pt = [number, number];
type Layout = { w: number; h: number; art: React.ReactNode; pts: Pt[]; side: ("l" | "r" | "t" | "b")[]; trail?: boolean; runs?: { d: string; dur: number; delay: number; c: string; k?: number; board?: boolean }[] };

// A tiny rider: jacket, helmet, two skis (or one board). Drawn around (0,0) at the feet.
export function Rider({ c, k = 1, board }: { c: string; k?: number; board?: boolean }) {
  return (
    <g transform={`scale(${k})`}>
      {board ? <path d="M-7 0 L7 -1" stroke="#1F2328" strokeWidth="2.2" strokeLinecap="round" />
        : <path d="M-7 0.5 L6 -0.5 M-6 2 L7 1" stroke="#1F2328" strokeWidth="1.4" strokeLinecap="round" />}
      <path d="M-1 -1 L1 -6 L3 -1" stroke="#1F2328" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-1.5 -6 C-1 -10 3 -11 4 -7 L3 -5 Z" fill={c} />
      <circle cx="2.6" cy="-12" r="2.2" fill="#1F2328" />
    </g>
  );
}

// Riders sliding down the pistes, on a loop, each at its own pace.
function Riders({ runs }: { runs: NonNullable<Layout["runs"]> }) {
  return <g className="riders">{runs.map((r, i) => (
    <g key={i} opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" dur={`${r.dur}s`} begin={`${r.delay}s`} repeatCount="indefinite" />
      <animateMotion path={r.d} dur={`${r.dur}s`} begin={`${r.delay}s`} repeatCount="indefinite" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.3 0 0.7 1" />
      <Rider c={r.c} k={r.k} board={r.board} />
    </g>
  ))}</g>;
}

// Piste-map style: sky, a hazy far range, a big mountain with a sunlit face and a shaded face,
// snow, trees and coloured pistes, and the lift line climbing it with four stations.
const DEFS = (id: string) => (
  <defs>
    <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#CFE6F5" /><stop offset="1" stopColor="#EAF4FB" /></linearGradient>
    <linearGradient id={`${id}lit`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#C9DDF0" /><stop offset="1" stopColor="#8DB2D4" /></linearGradient>
    <linearGradient id={`${id}shd`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7C9FC4" /><stop offset="1" stopColor="#5579A1" /></linearGradient>
    <linearGradient id={`${id}far`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D5E6F3" /><stop offset="1" stopColor="#BCD3E7" /></linearGradient>
    <linearGradient id={`${id}snow`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#EEF4FA" /></linearGradient>
  </defs>
);
const piste = (d: string, c: string, w = 4) => (<g><path d={d} fill="none" stroke="#FFFFFF" strokeWidth={w + 4} strokeLinecap="round" opacity=".9" /><path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" /></g>);
const trees = (xy: Pt[], k = 1) => xy.map(([x, y], i) => (
  <g key={i}><path d={`M${x} ${y - 16 * k} L${x - 7 * k} ${y} L${x} ${y} Z`} fill="#3F8B5B" /><path d={`M${x} ${y - 16 * k} L${x + 7 * k} ${y} L${x} ${y} Z`} fill="#28613F" /></g>
));

const P_RED = "M196 102 C240 205 300 262 250 340 C200 418 300 480 250 560 C214 620 250 660 236 700";
const P_BLUE = "M198 104 C268 210 334 300 320 410 C310 500 346 580 340 700";
const W_RED = "M852 74 C780 140 700 150 640 210 C580 270 470 260 400 320 C340 370 260 380 200 430";
const W_BLUE = "M864 76 C900 160 880 230 820 290 C770 340 700 360 640 430";
const W_BLACK = "M846 72 C700 110 560 120 470 170 C380 220 260 230 160 300";

const PHONE: Layout = {
  runs: [
    { d: P_RED, dur: 11, delay: 0.5, c: "#F07A3E", k: 1.7 },
    { d: P_BLUE, dur: 13, delay: 4, c: "#2F6FD1", k: 1.7, board: true },
    { d: P_RED, dur: 12, delay: 7, c: "#3F8B5B", k: 1.5 },
  ],
  w: 360, h: 700,
  pts: [[190, 112], [96, 290], [250, 460], [104, 632]],
  side: ["l", "r", "l", "r"],
  trail: true,
  art: (<>
    {DEFS("p")}
    <rect width="360" height="700" fill="url(#psky)" />
    <path d="M-10 300 L40 250 L90 280 L120 240 L150 270 L190 230 L260 200 L310 240 L370 190 L370 700 L-10 700 Z" fill="url(#pfar)" />
    <path d="M260 200 L310 240 L280 262 Z M40 250 L90 280 L60 300 Z" fill="#AFC8DE" />
    <path d="M190 86 L-10 400 L-10 700 L170 700 C174 500 182 290 190 86 Z" fill="url(#plit)" />
    <path d="M190 86 L370 340 L370 700 L170 700 C174 500 182 290 190 86 Z" fill="url(#pshd)" />
    <path d="M190 86 L112 196 L132 190 L148 212 L168 186 L182 202 C184 160 187 122 190 86 Z" fill="url(#psnow)" />
    <path d="M190 86 L262 190 L244 186 L228 206 L212 188 L184 202 C186 160 188 122 190 86 Z" fill="#D7E4F0" />
    <path d="M70 330 l18 -30 M40 400 l22 -34 M270 330 l-14 -26 M310 420 l-16 -30" stroke="#6E90B3" strokeWidth="2" strokeLinecap="round" opacity=".6" />
    {piste(P_RED, "#D9433B")}
    {piste(P_BLUE, "#2F6FD1")}
    <path d="M-10 700 L-10 626 C80 596 200 650 370 602 L370 700 Z" fill="url(#psnow)" />
    {trees([[16, 596], [30, 602], [300, 584], [316, 578], [332, 588], [346, 582], [200, 520], [214, 526], [280, 470], [294, 464]])}
  </>),
};
const WIDE: Layout = {
  runs: [
    { d: W_RED, dur: 14, delay: 0.5, c: "#F07A3E", k: 2 },
    { d: W_BLUE, dur: 10, delay: 3, c: "#2F6FD1", k: 2, board: true },
    { d: W_BLACK, dur: 12, delay: 6, c: "#3F8B5B", k: 1.8 },
  ],
  w: 1000, h: 440,
  pts: [[120, 380], [367, 277], [613, 173], [860, 70]],
  side: ["t", "t", "b", "b"],
  art: (<>
    {DEFS("w")}
    <rect width="1000" height="440" fill="url(#wsky)" />
    <path d="M-10 250 L110 170 L210 220 L360 110 L480 190 L600 120 L720 170 L1010 150 L1010 440 L-10 440 Z" fill="url(#wfar)" />
    <path d="M360 110 L480 190 L430 220 Z M600 120 L720 170 L660 200 Z" fill="#AFC8DE" />
    <path d="M860 60 L-10 340 L-10 440 L800 440 C820 300 840 180 860 60 Z" fill="url(#wlit)" />
    <path d="M860 60 L1010 140 L1010 440 L800 440 C820 300 840 180 860 60 Z" fill="url(#wshd)" />
    <path d="M860 60 L760 112 L786 112 L806 130 L828 108 L846 122 C850 100 855 80 860 60 Z" fill="url(#wsnow)" />
    <path d="M860 60 L930 104 L910 106 L892 124 L874 106 L850 122 C853 100 856 80 860 60 Z" fill="#D7E4F0" />
    {piste(W_RED, "#D9433B")}
    {piste(W_BLUE, "#2F6FD1")}
    {piste(W_BLACK, "#1F2328", 3)}
    <path d="M-10 440 L-10 392 C200 372 420 424 640 398 C800 380 900 410 1010 392 L1010 440 Z" fill="url(#wsnow)" />
    {trees([[40, 380], [56, 386], [72, 378], [520, 330], [536, 336], [552, 328], [930, 300], [946, 306], [962, 298], [700, 270], [716, 276]], 1.3)}
    {[[1 / 6], [0.5], [5 / 6]].map(([t], i) => { const x = 120 + (860 - 120) * t, y = 380 + (70 - 380) * t; return <path key={i} d={`M${x} ${y} l0 ${30 - 12 * t} M${x - 9} ${y + 5} l18 0`} stroke="#1F2328" strokeWidth="3" strokeLinecap="round" />; })}
    <path d="M120 380 L860 70" stroke="#1F2328" strokeWidth="3" strokeLinecap="round" />
  </>),
};

function along(pts: Pt[], p: number): Pt {
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let d = p * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, d / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
    d -= seg[i];
  }
  return pts[pts.length - 1];
}

// A smooth line through the stations (Catmull-Rom), as an SVG path and as points to move along.
function curve(pts: Pt[]) {
  const out: Pt[] = [];
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
    for (let k = 0; k <= 20; k++) {
      const t = k / 20, u = 1 - t;
      out.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]);
    }
  }
  return { d, out };
}

function Mountain({ L, stops, p, cls, moving }: { L: Layout; stops: Stop[]; p: number; cls: string; moving: boolean }) {
  const n = stops.length;
  const c = L.trail ? curve(L.pts) : null;
  const [cx, cy] = c ? along(c.out, p) : along(L.pts, p);
  // On the trail, the dot is drawn from the same SVG path as the orange line, in the same frame,
  // so it sits exactly on the line's tip. Each station lights when the line reaches it.
  const line = useRef<SVGPathElement>(null), dot = useRef<SVGCircleElement>(null);
  const [marks, setMarks] = useState<number[] | null>(null);
  useLayoutEffect(() => {
    const el = line.current; if (!el) return;
    const len = el.getTotalLength();
    setMarks(L.pts.map(([x, y]) => { let best = 0, bd = Infinity; for (let i = 0; i <= 300; i++) { const q = el.getPointAtLength((len * i) / 300); const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = i / 300; } } return best; }));
  }, [c?.d]); // eslint-disable-line
  useLayoutEffect(() => {
    const el = line.current, d = dot.current; if (!el || !d) return;
    const q = el.getPointAtLength(el.getTotalLength() * p);
    d.setAttribute("cx", String(q.x)); d.setAttribute("cy", String(q.y));
  }, [p]);
  const pct = (x: number, y: number) => ({ left: `${(x / L.w) * 100}%`, top: `${(y / L.h) * 100}%` });
  return (
    <div className={`rm ${cls}`} style={{ aspectRatio: `${L.w} / ${L.h}` }}>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} preserveAspectRatio="none" aria-hidden>{L.art}
        {moving && L.runs && <Riders runs={L.runs} />}
        {c && <>
          <path d={c.d} fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" opacity=".85" />
          <path d={c.d} fill="none" stroke="#1F2328" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" opacity=".45" />
          <path ref={line} d={c.d} fill="none" stroke="#F07A3E" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
          <circle ref={dot} r="8" fill="#F07A3E" stroke="#fff" strokeWidth="3" cx={L.pts[0][0]} cy={L.pts[0][1]} />
        </>}
      </svg>
      {stops.map((s, i) => (
        <div key={s.title} className={`rs rs-s${L.side[i]}${p >= (marks ? marks[i] - 0.005 : (i / (n - 1)) * 0.95) ? " on" : ""}`} style={pct(...L.pts[i])}>
          <span className="rs-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{s.icon}</svg></span>
          <span className="rs-t"><b>{s.title}</b><span>{s.text}</span></span>
        </div>
      ))}
      {c ? null :
      <svg className="rm-cab" viewBox="0 0 40 46" style={pct(cx, cy)} aria-hidden>
        <g stroke="var(--edge)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M20 1 L20 13" fill="none" />
          <rect x="4" y="13" width="32" height="29" rx="7" fill="#F07A3E" />
          <rect x="9" y="19" width="9" height="8" rx="2" fill="#CFE6F5" />
          <rect x="22" y="19" width="9" height="8" rx="2" fill="#CFE6F5" />
        </g>
      </svg>}
    </div>
  );
}

export default function Route({ stops }: { stops: Stop[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [moving, setMoving] = useState(false);
  useEffect(() => { setMoving(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  // The trail draws itself once, when the mountain comes into view, so every step is seen.
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setP(1); return; }
    let raf = 0, t0 = 0;
    // Slow on purpose: about 1.8 s between stations, with a short stop at each one.
    const MOVE = 1800, HOLD = 600, SEGS = 3, T = SEGS * (MOVE + HOLD);
    const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    const at = (ms: number) => { const i = Math.min(SEGS - 1, Math.floor(ms / (MOVE + HOLD))), r = ms - i * (MOVE + HOLD); return (i + ease(Math.min(1, r / MOVE))) / SEGS; };
    const run = (t: number) => { if (!t0) t0 = t; const ms = Math.max(0, Math.min(T, t - t0 - HOLD)); setP(Math.min(1, at(ms))); if (ms < T) raf = requestAnimationFrame(run); };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); raf = requestAnimationFrame(run); } }, { threshold: 0.35 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="route" ref={ref}>
      <ol className="sr-only">{stops.map((s) => <li key={s.title}>{s.title}: {s.text}</li>)}</ol>
      <Mountain L={PHONE} stops={stops} p={p} cls="rm-phone" moving={moving} />
      <Mountain L={WIDE} stops={stops} p={p} cls="rm-wide" moving={moving} />
    </div>
  );
}
