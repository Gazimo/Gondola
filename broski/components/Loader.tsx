// The wait between screens: a gondola cabin riding up its cable, on a loop.
export default function Loader({ label = "Riding up", full = true }: { label?: string; full?: boolean }) {
  return (
    <div className={`gload${full ? " full" : ""}`} role="status" aria-live="polite">
      <svg viewBox="0 0 220 120" aria-hidden="true">
        <path d="M0 120 L46 72 L78 96 L128 44 L160 70 L220 30 L220 120 Z" fill="#CFE0EF" />
        <path d="M128 44 L116 56 L122 55 L128 61 L134 55 L140 57 Z M220 30 L208 40 L214 40 L220 46 Z" fill="#fff" />
        <path d="M0 120 C60 108 140 122 220 106 L220 120 Z" fill="#fff" />
        <path className="gl-cable" d="M10 104 L210 16" stroke="#1F2328" strokeWidth="2" strokeLinecap="round" />
        <g className="gl-cab">
          <path d="M0 -12 L0 -2" stroke="#1F2328" strokeWidth="2" strokeLinecap="round" />
          <rect x="-11" y="-2" width="22" height="20" rx="5" fill="#F07A3E" stroke="#1F2328" strokeWidth="2" />
          <rect x="-7" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
          <rect x="1" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
        </g>
      </svg>
      <span className="gl-t">{label}<i>.</i><i>.</i><i>.</i></span>
    </div>
  );
}
