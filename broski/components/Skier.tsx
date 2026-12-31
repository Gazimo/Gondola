"use client";
// A tiny skier seen from above, pointing along +x, so it turns with the path it rides.
export function SkierMark({ c, k = 1, board }: { c: string; k?: number; board?: boolean }) {
  return (
    <g transform={`scale(${k})`}>
      {board ? <rect x="-4.2" y="-1.6" width="8.4" height="3.2" rx="1.6" fill="#1F2328" />
        : <path d="M-4 -1.3 L4.2 -1.3 M-4 1.3 L4.2 1.3" stroke="#1F2328" strokeWidth="0.9" strokeLinecap="round" />}
      <circle r="1.9" fill={c} />
      <circle cx="0.9" r="1.05" fill="#1F2328" />
    </g>
  );
}

// One skier riding a path on a loop, leaving a faint track that fades.
export function Ride({ d, dur, delay, c, k, board, track = true }: { d: string; dur: number; delay: number; c: string; k?: number; board?: boolean; track?: boolean }) {
  const t = { dur: `${dur}s`, begin: `${delay}s`, repeatCount: "indefinite" as const };
  return (
    <g>
      {track && <path d={d} fill="none" stroke="currentColor" strokeWidth={1.2 * (k || 1)} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} opacity="0">
        <animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;0.92;1" {...t} />
        <animate attributeName="opacity" values="0;.09;.09;0" keyTimes="0;0.05;0.85;1" {...t} />
      </path>}
      <g opacity="0">
        <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.04;0.9;0.93;1" {...t} />
        <animateMotion path={d} rotate="auto" keyPoints="0;1;1" keyTimes="0;0.92;1" calcMode="linear" {...t} />
        <SkierMark c={c} k={k} board={board} />
      </g>
    </g>
  );
}
