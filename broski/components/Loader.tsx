// Opening a trip: a gondola cabin riding up its cable on a loop, centred on the screen, nothing else.
export default function Loader({ label = "Opening the trip" }: { label?: string }) {
  return (
    <div className="gload" role="status" aria-live="polite">
      <svg viewBox="0 0 220 120" aria-hidden="true">
        <defs><linearGradient id="glfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stopColor="var(--sky)" stopOpacity=".9" /><stop offset="1" stopColor="var(--sky)" stopOpacity="0" /></linearGradient></defs>
        <path d="M0 120 L48 74 L78 96 L126 46 L158 72 L220 34 L220 120 Z" fill="url(#glfade)" />
        <path d="M126 46 L115 57 L121 56 L126 62 L131 56 L137 58 Z M220 34 L209 43 L215 43 L220 49 Z" fill="var(--surface)" />
        <path d="M12 104 L208 18" stroke="var(--edge)" strokeWidth="2" strokeLinecap="round" />
        <g className="gl-cab">
          <g className="gl-sway">
            <path d="M0 -12 L0 -2" stroke="var(--edge)" strokeWidth="2" strokeLinecap="round" />
            <rect x="-11" y="-2" width="22" height="20" rx="5" fill="#F07A3E" stroke="var(--edge)" strokeWidth="2" />
            <rect x="-7" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
            <rect x="1" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
          </g>
        </g>
      </svg>
      <span className="gl-t">{label}</span>
    </div>
  );
}
