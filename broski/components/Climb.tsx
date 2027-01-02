"use client";
import Icon from "./Icon";
import SkiLayer, { type Run } from "./Skiers";

// Skiers down the faces of the drawn mountains (in the drawing's 400 × 176 coordinates).
const RUNS: Run[] = [
  { d: "M326 32 L284 70 L250 104" },   // big peak, down-left
  { d: "M336 32 L370 54 L400 76" },    // big peak, down-right
  { d: "M186 80 L140 116 L100 150" },  // middle peak, down-left
  { d: "M196 80 L218 98 L238 112" },   // middle peak, down-right
  { d: "M44 128 L64 140 L86 154" },    // small peak, down-right
  { d: "M36 128 L18 150 L4 168" },     // small peak, down-left
];
// The trip's progress as a drawing: a gondola climbs the mountain, one station per step.
// Stations the trip has reached can be tapped to go back to them.
export const STEPS = ["Setup", "Survey", "Pick", "Book", "Ski"];
// Station 1 (Setup) is gone: the four shown are spaced along the same lift line.
// The lift line sits high enough that the cabin, which hangs below it, never leaves the picture.
const pt = (i: number) => { const k = Math.max(0, i - 1) / 3; return { x: (36 + k * 330) / 4, y: (124 - k * 86) / 1.76 }; };

export default function Climb({ step, reached, open, onGo }: { step: number; reached: number; open: (i: number) => boolean; onGo: (i: number) => void }) {
  const c = pt(step);
  return (
    <nav className="climb" aria-label="Trip steps">
      <svg viewBox="0 0 400 176" preserveAspectRatio="none" aria-hidden="true">
        <g stroke="#1F2328" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path vectorEffect="non-scaling-stroke" d="M-5 180 L40 120 L90 150 L190 70 L240 104 L330 22 L405 70 L405 180 Z" fill="#7FA7C9" />
          <path vectorEffect="non-scaling-stroke" d="M310 40 L330 22 L352 42 L340 38 L330 48 L320 38 Z" fill="#fff" />
          <path vectorEffect="non-scaling-stroke" d="M172 85 L190 70 L206 84 L196 82 L190 90 L182 82 Z" fill="#fff" />
          <path vectorEffect="non-scaling-stroke" d="M-5 180 L60 160 L160 168 L260 150 L405 158 L405 180 Z" fill="#fff" />
          <path vectorEffect="non-scaling-stroke" d="M36 124 L366 38 M36 124 v14 M366 38 v-16" fill="none" />
          <path vectorEffect="non-scaling-stroke" d="M120 168 l8-14 l8 14 Z M145 170 l7-12 l7 12 Z M300 160 l8-14 l8 14Z" fill="#2F7A4C" />
        </g>
      </svg>
      <div className="sun" aria-hidden="true" />
      <SkiLayer w={400} h={176} runs={RUNS} count={3} scale={0.9} speed={55} />
      <div className="cabin" aria-hidden="true" style={{ left: `${c.x}%`, top: `${c.y}%` }}>
        <svg viewBox="0 0 42 50"><g stroke="#1F2328" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"><path vectorEffect="non-scaling-stroke" d="M21 0v12" fill="none" /><rect x="5" y="12" width="32" height="30" rx="7" fill="#F07A3E" /><rect x="10" y="18" width="9" height="9" rx="2" fill="#CFE6F5" /><rect x="23" y="18" width="9" height="9" rx="2" fill="#CFE6F5" /><path vectorEffect="non-scaling-stroke" d="M5 33h32" fill="none" /></g></svg>
      </div>
      <ol>
        {STEPS.map((s, i) => {
          if (i === 0) return null;
          const p = pt(i); const done = i < reached && i !== step; const now = i === step;
          return (
            <li key={s} className={done ? "done" : now ? "now" : ""} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              <button type="button" disabled={!open(i)} aria-current={now ? "step" : undefined} onClick={() => onGo(i)}
                aria-label={`Step ${i} of 4, ${s}${done ? ", done" : now ? ", you are here" : !open(i) ? ", not yet" : ""}`}>
                <span className="st">{done ? <Icon name="check" size={12} /> : i}</span><span className="lb">{s}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
