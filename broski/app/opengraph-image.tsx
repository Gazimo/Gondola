import { ImageResponse } from "next/og";

// The card that Facebook, WhatsApp and others show when someone shares a Gondola link.
export const alt = "Gondola, the group ski-trip planner";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const flakes = Array.from({ length: 40 }, (_, i) => ({ x: (i * 197) % 1200, y: (i * 89) % 630, s: 4 + ((i * 7) % 9) }));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "linear-gradient(160deg,#0B1118 0%,#16324A 55%,#2C5D82 100%)", color: "#F4F7FB", fontFamily: "sans-serif", position: "relative" }}>
        {flakes.map((f, i) => <div key={i} style={{ position: "absolute", left: f.x, top: f.y, width: f.s, height: f.s, borderRadius: 99, background: "rgba(255,255,255,.55)" }} />)}
        <svg width="1200" height="260" viewBox="0 0 1200 260" style={{ position: "absolute", left: 0, bottom: 0 }}>
          <path d="M0 260 L0 170 L170 60 L300 150 L470 20 L640 140 L780 70 L960 180 L1080 110 L1200 160 L1200 260 Z" fill="#E8EEF4" opacity="0.92" />
          <path d="M470 20 L520 60 L490 58 L455 75 L430 50 Z M170 60 L205 85 L160 92 Z M780 70 L815 95 L770 100 Z" fill="#FFFFFF" />
        </svg>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 800, letterSpacing: 2 }}>GON<span style={{ color: "#F26B2A" }}>DOLA</span></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBottom: 150 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02, display: "flex", flexDirection: "column" }}>
            <span>Stop arguing.</span><span style={{ color: "#F26B2A" }}>Start shredding.</span>
          </div>
          <div style={{ fontSize: 26, color: "#C9D6E3", display: "flex" }}>A 2-minute survey each · 215 Alpine resorts ranked for your crew · the captain picks</div>
        </div>
      </div>
    ),
    size,
  );
}
