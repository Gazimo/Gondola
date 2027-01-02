import { NextResponse } from "next/server";
import { AIRPORTS } from "@/lib/geo.mjs";

// GET /api/fares?origin=TLV&month=2027-02 — the cheapest return fare that travellers found in the
// last few days from the home airport to each Alpine gateway, from Travelpayouts (Aviasales data).
// Needs TRAVELPAYOUTS_TOKEN; without it the page keeps its distance estimates.
const GATEWAYS: string[] = (AIRPORTS as any[]).map((a) => a.code);
const MARKER = (process.env.NEXT_PUBLIC_TP_MARKER || "828345").trim();
const P = (process.env.NEXT_PUBLIC_TP_AVIASALES_P || "4114").trim();
// Fare pages go through the Travelpayouts link wrapper, so a booking made from them is credited.
const wrap = (page: string) => (MARKER ? `https://tp.media/r?marker=${encodeURIComponent(MARKER)}&p=${P}&u=${encodeURIComponent(page)}` : page);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const origin = (u.searchParams.get("origin") || "").toUpperCase();
  const month = u.searchParams.get("month") || "";
  const token = process.env.TRAVELPAYOUTS_TOKEN;
  if (!token) return NextResponse.json({ live: false, fares: {} });
  if (!/^[A-Z]{3}$/.test(origin) || !/^\d{4}-\d{2}$/.test(month)) return NextResponse.json({ error: "origin and month are needed" }, { status: 400 });

  const one = async (dest: string) => {
    if (dest === origin) return null;
    const q = new URLSearchParams({ origin, destination: dest, departure_at: month, one_way: "false", currency: "eur", sorting: "price", limit: "1", token });
    try {
      const r = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${q}`, { next: { revalidate: 43200 } });
      if (!r.ok) return null;
      const j = await r.json(); const x = j?.data?.[0];
      if (!x?.price) return null;
      return [dest, { price: x.price, at: x.departure_at, back: x.return_at, airline: x.airline, transfers: typeof x.transfers === "number" ? x.transfers : undefined, link: x.link ? wrap(`https://www.aviasales.com${x.link}`) : undefined }] as const;
    } catch { return null; }
  };
  const rows = (await Promise.all(GATEWAYS.map(one))).filter(Boolean) as [string, any][];
  return NextResponse.json({ live: true, month, fares: Object.fromEntries(rows) }, { headers: { "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400" } });
}
