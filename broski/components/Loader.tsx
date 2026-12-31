import SkiLayer from "./Skiers";

// The wait between screens: a small mountain scene, with a gondola cabin riding up the cable
// and a skier coming down. Full-screen version sits in the middle of the screen.
export default function Loader({ label = "Riding up", full = true }: { label?: string; full?: boolean }) {
  return (
    <div className={`gload${full ? " full" : ""}`} role="status" aria-live="polite">
      <div className="gl-art">
        <svg viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="240" height="140" fill="#CFE6F5" />
          <circle cx="44" cy="34" r="12" fill="#FFD166" />
          <path d="M-5 140 L50 84 L86 110 L140 46 L176 76 L245 30 L245 140 Z" fill="#8DB2D4" />
          <path d="M140 46 L126 62 L134 60 L140 68 L147 61 L154 63 Z M245 30 L230 42 L238 42 L245 50 Z" fill="#fff" />
          <path d="M-5 140 L-5 118 C60 106 150 126 245 108 L245 140 Z" fill="#fff" />
          <path d="M16 122 L226 22" stroke="#1F2328" strokeWidth="2" strokeLinecap="round" />
          <g className="gl-cab">
            <path d="M0 -12 L0 -2" stroke="#1F2328" strokeWidth="2" strokeLinecap="round" />
            <rect x="-11" y="-2" width="22" height="20" rx="5" fill="#F07A3E" stroke="#1F2328" strokeWidth="2" />
            <rect x="-7" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
            <rect x="1" y="2" width="6" height="6" rx="1.5" fill="#CFE6F5" />
          </g>
        </svg>
        <SkiLayer w={240} h={140} runs={[{ d: "M150 60 L170 92 L196 124", c: "#2F6FD1", speed: 45, delay: 0.2, turns: 3, amp: 7 }]} scale={1.05} relative />
      </div>
      <span className="gl-t">{label}<i>.</i><i>.</i><i>.</i></span>
    </div>
  );
}
