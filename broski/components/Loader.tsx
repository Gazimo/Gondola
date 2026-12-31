import SkiLayer, { type Run } from "./Skiers";

// The wait between screens. Full screen: the page turns into the mountain, a cable runs across it
// and the cabin rides up while skiers come down. Inline: just the cabin riding a short cable.
const RUNS: Run[] = [
  { d: "M640 214 L560 268 L470 330" }, { d: "M660 214 L740 262 L820 300" },
  { d: "M300 262 L240 304 L160 350" }, { d: "M316 262 L370 296 L430 334" },
];
const Cabin = () => (
  <svg viewBox="-13 -14 26 34" aria-hidden="true"><g stroke="#1F2328" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M0 -13 L0 -2" fill="none" /><rect x="-11" y="-2" width="22" height="20" rx="5" fill="#F07A3E" />
    <rect x="-7" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" /><rect x="1" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" /></g></svg>
);

export default function Loader({ label = "Riding up", full = true }: { label?: string; full?: boolean }) {
  if (!full) return (
    <div className="gload-in" role="status" aria-live="polite">
      <div className="gli-box">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 80 L100 20" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
        <span className="gli-cab"><Cabin /></span>
      </div>
      <span className="gl-t">{label}<i>.</i><i>.</i><i>.</i></span>
    </div>
  );
  return (
    <div className="gload" role="status" aria-live="polite">
      <svg className="gl-hills" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-10 400 L-10 330 L120 300 L300 250 L420 300 L650 200 L800 270 L1010 230 L1010 400 Z" fill="#B9D2E8" />
        <path d="M650 200 L622 222 L636 220 L650 232 L664 220 L678 224 Z M300 250 L280 266 L292 264 L300 272 L308 264 L320 266 Z" fill="#fff" />
        <path d="M-10 400 L-10 366 C250 344 600 380 1010 352 L1010 400 Z" fill="#fff" />
      </svg>
      <SkiLayer w={1000} h={400} runs={RUNS} count={3} speed={70} relative />
      <svg className="gl-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 84 L100 34" stroke="#1F2328" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
      <span className="gl-cab" aria-hidden="true"><Cabin /></span>
      <span className="gl-t">{label}<i>.</i><i>.</i><i>.</i></span>
    </div>
  );
}
