// The landing hero: a wide panorama of the Alps with a gondola cabin gliding in on its cable.
// Drawn in the same outlined style as the buttons; it stretches edge to edge on any screen.
export default function HeroPeaks() {
  return (
    <svg className="hp" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Line drawing of a gondola cabin gliding over snowy Alpine peaks">
      <g stroke="var(--edge)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="585" cy="80" r="26" fill="var(--sun)" />
        <path d="M-10 300 L90 170 L150 210 L250 110 L330 190 L420 120 L520 200 L610 140 L700 205 L810 150 L810 300 Z" fill="#A9C6DE" />
        <path d="M-10 300 L60 210 L120 240 L230 140 L310 230 L400 160 L470 220 L560 120 L660 230 L810 190 L810 300 Z" fill="#7FA7C9" />
        <path d="M206 162 L230 140 L256 166 L242 162 L230 174 L218 162 Z" fill="#FFFFFF" />
        <path d="M534 144 L560 120 L588 148 L574 144 L560 156 L547 144 Z" fill="#FFFFFF" />
        <path d="M380 178 L400 160 L420 180 L409 177 L400 186 L391 177 Z" fill="#FFFFFF" />
        <path d="M-10 300 L120 262 L280 280 L470 252 L640 274 L810 256 L810 300 Z" fill="#FFFFFF" />
        <path d="M60 268 l12 -22 l12 22 Z M96 274 l10 -18 l10 18 Z M700 266 l12 -22 l12 22 Z" fill="#2F7A4C" />
        <path d="M-10 36 L810 4" fill="none" />
        <g className="hp-cab">
          <path d="M452 18 L452 44" fill="none" />
          <rect x="414" y="44" width="76" height="62" rx="14" fill="#F07A3E" />
          <rect x="426" y="58" width="23" height="19" rx="4" fill="#CFE6F5" />
          <rect x="455" y="58" width="23" height="19" rx="4" fill="#CFE6F5" />
          <path d="M414 88 L490 88" fill="none" />
        </g>
      </g>
    </svg>
  );
}
