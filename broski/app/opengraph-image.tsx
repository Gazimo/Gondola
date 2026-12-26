import { ImageResponse } from "next/og";

// The card that Facebook, WhatsApp and others show when someone shares a Gondola link.
// Same drawing as the app: light sky, outlined mountain, the gondola climbing five stations.
export const alt = "Gondola, the group ski-trip planner";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function font(weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@${weight}`, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 6.1)" } })).text();
    const url = css.match(/src:\s*url\(([^)]+)\)\s*format\('(?:truetype|opentype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch { return null; }
}

const INK = "#1F2328";
const st = (i: number) => ({ x: 90 + i * 255, y: 560 - i * 62 });

export default async function Image() {
  const [b, m] = await Promise.all([font(800), font(600)]);
  const fonts = [b && { name: "Jakarta", data: b, weight: 800 as const }, m && { name: "Jakarta", data: m, weight: 600 as const }].filter(Boolean) as any[];
  const cab = st(2);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#CFE6F5", fontFamily: fonts.length ? "Jakarta" : "sans-serif", color: INK }}>
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <circle cx="1060" cy="110" r="46" fill="#FFD166" stroke={INK} strokeWidth="6" />
          <path d="M-10 640 L-10 500 L120 430 L240 490 L520 350 L660 410 L930 120 L1210 300 L1210 640 Z" fill="#7FA7C9" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M880 160 L930 120 L985 168 L955 160 L930 182 L905 160 Z" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M478 382 L520 350 L560 385 L536 380 L520 396 L500 380 Z" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-10 640 L-10 590 L220 560 L470 585 L760 545 L1210 565 L1210 640 Z" fill="#FFFFFF" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d={`M${st(0).x} ${st(0).y} L${st(4).x} ${st(4).y}`} stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M330 600 l22-38 l22 38 Z M390 606 l18-30 l18 30 Z M980 590 l22-38 l22 38 Z" fill="#2F7A4C" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={st(i).x} cy={st(i).y} r="17" fill={i < 2 ? "#1E7A4C" : i === 2 ? "#F07A3E" : "#FFFFFF"} stroke={INK} strokeWidth="6" />)}
          <path d={`M${cab.x} ${cab.y + 17} V${cab.y + 40}`} stroke={INK} strokeWidth="6" />
          <rect x={cab.x - 44} y={cab.y + 40} width="88" height="78" rx="18" fill="#F07A3E" stroke={INK} strokeWidth="6" />
          <rect x={cab.x - 30} y={cab.y + 56} width="26" height="24" rx="5" fill="#CFE6F5" stroke={INK} strokeWidth="5" />
          <rect x={cab.x + 4} y={cab.y + 56} width="26" height="24" rx="5" fill="#CFE6F5" stroke={INK} strokeWidth="5" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", padding: "56px 72px", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>GON<span style={{ color: "#C2410C" }}>DOLA</span></div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 72, fontWeight: 800, lineHeight: 1.04, letterSpacing: -1 }}>
            <span>Stop arguing.</span><span style={{ color: "#C2410C" }}>Start shredding.</span>
          </div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: "#3A4450", maxWidth: 560, lineHeight: 1.3 }}>The group ski-trip planner. The captain picks, the crew books.</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
