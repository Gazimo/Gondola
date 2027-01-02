import { NextResponse } from "next/server";

// GET /api/flights?origin=TLV&dest=MXP&out=2027-02-20&back=2027-02-24 — up to 5 return fares for the trip's exact
// dates, cheapest first, from Travelpayouts (Aviasales data seen recently). Each links to Aviasales through the
// Travelpayouts marker, so a booking is credited. Without TRAVELPAYOUTS_TOKEN it answers live:false.
const MARKER = (process.env.NEXT_PUBLIC_TP_MARKER || "828345").trim();
const P = (process.env.NEXT_PUBLIC_TP_AVIASALES_P || "4114").trim();
const day = /^\d{4}-\d{2}-\d{2}$/, iata = /^[A-Z]{3}$/;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const origin = (u.searchParams.get("origin") || "").toUpperCase(), dest = (u.searchParams.get("dest") || "").toUpperCase();
  const out = u.searchParams.get("out") || "", back = u.searchParams.get("back") || "";
  const token = process.env.TRAVELPAYOUTS_TOKEN;
  if (!token) return NextResponse.json({ live: false, flights: [] });
  if (!iata.test(origin) || !iata.test(dest) || !day.test(out) || !day.test(back)) return NextResponse.json({ error: "origin, dest, out and back are needed" }, { status: 400 });
  const q = new URLSearchParams({ origin, destination: dest, departure_at: out, return_at: back, one_way: "false", currency: "eur", sorting: "price", limit: "5", token });
  try {
    const r = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${q}`, { next: { revalidate: 21600 } });
    if (!r.ok) return NextResponse.json({ live: true, flights: [] });
    const j = await r.json();
    const flights = (j?.data || []).filter((x: any) => x?.price).slice(0, 5).map((x: any) => {
      const page = x.link ? `https://www.aviasales.com${x.link}` : "";
      return {
        price: x.price, airline: x.airline || "", number: x.flight_number ? String(x.flight_number) : "",
        at: x.departure_at || "", back: x.return_at || "", stops: typeof x.transfers === "number" ? x.transfers : null,
        backStops: typeof x.return_transfers === "number" ? x.return_transfers : null, minutes: x.duration_to || x.duration || null,
        link: page && MARKER ? `https://tp.media/r?marker=${encodeURIComponent(MARKER)}&p=${P}&u=${encodeURIComponent(page)}` : page,
      };
    });
    return NextResponse.json({ live: true, flights }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=43200" } });
  } catch { return NextResponse.json({ live: true, flights: [] }); }
}
