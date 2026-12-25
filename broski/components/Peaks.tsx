// The hero drawing: a gondola cabin on its cable over the peaks, in the same outlined style as the buttons.
export default function Peaks() {
  return (
    <svg viewBox="0 0 400 150" role="img" aria-label="Line drawing of a gondola cabin on its cable over snowy peaks">
      <g stroke="var(--edge)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="332" cy="40" r="17" fill="var(--sun)" />
        <path d="M-5 150 L60 80 L95 108 L160 40 L215 98 L262 60 L330 116 L405 84 L405 150 Z" fill="#7FA7C9" />
        <path d="M140 62 L160 40 L182 64 L170 60 L160 70 L150 60 Z" fill="#FFFFFF" />
        <path d="M248 72 L262 60 L278 76 L268 74 L262 80 L255 74 Z" fill="#FFFFFF" />
        <path d="M-5 150 L80 122 L170 138 L270 116 L405 132 L405 150 Z" fill="#FFFFFF" />
        <path d="M0 20 L400 4" fill="none" />
        <path d="M232 12 L232 30" fill="none" />
        <rect x="206" y="30" width="52" height="44" rx="10" fill="#F07A3E" />
        <rect x="214" y="40" width="16" height="13" rx="3" fill="#CFE6F5" />
        <rect x="234" y="40" width="16" height="13" rx="3" fill="#CFE6F5" />
        <path d="M206 61 L258 61" fill="none" />
        <path d="M40 132 l8 -14 l8 14 Z M70 138 l7 -12 l7 12 Z" fill="#2F7A4C" />
      </g>
    </svg>
  );
}
