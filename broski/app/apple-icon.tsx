import { ImageResponse } from "next/og";

// The home-screen icon on iPhone: the drawn gondola cabin on a sky background.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#CFE6F5" }}>
        <svg width="180" height="180" viewBox="0 0 64 64">
          <g stroke="#1F2328" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
            <path d="M0 13 L64 4" fill="none" />
            <path d="M32 8 V18" fill="none" />
            <rect x="13" y="18" width="38" height="36" rx="9" fill="#F07A3E" />
            <rect x="19" y="25" width="11" height="11" rx="2.5" fill="#CFE6F5" />
            <rect x="34" y="25" width="11" height="11" rx="2.5" fill="#CFE6F5" />
            <path d="M13 44 H51" fill="none" />
          </g>
        </svg>
      </div>
    ),
    size,
  );
}
