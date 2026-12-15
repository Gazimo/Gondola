import { NextResponse } from "next/server";
import { COORDS } from "@/lib/coords";

// GET /api/snow?ids=stanton,solden — 7-day forecast at riding altitude, cached for 3 hours.
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") || "stanton").split(",").filter((i) => COORDS[i]).slice(0, 6);
  if (!ids.length) return NextResponse.json({ spots: [] });
  const c = ids.map((i) => COORDS[i]);
  const q = new URLSearchParams({
    latitude: c.map((x) => x.lat).join(","), longitude: c.map((x) => x.lon).join(","), elevation: c.map((x) => x.el).join(","),
    daily: "snowfall_sum,temperature_2m_max,temperature_2m_min", current: "temperature_2m,snow_depth", timezone: "Europe/Vienna", forecast_days: "7",
  });
  let r: Response;
  try { r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { next: { revalidate: 10800 } }); }
  catch { return NextResponse.json({ error: "forecast unavailable" }, { status: 502 }); }
  if (!r.ok) return NextResponse.json({ error: "forecast unavailable" }, { status: 502 });
  const j = await r.json();
  const arr = Array.isArray(j) ? j : [j];
  if ((arr[0] as any)?.error) return NextResponse.json({ error: "forecast unavailable" }, { status: 502 });
  return NextResponse.json({
    at: new Date().toISOString(),
    spots: arr.map((d: any, k: number) => ({
      id: ids[k], depth: d.current?.snow_depth ?? null, temp: d.current?.temperature_2m ?? null,
      days: d.daily.time.map((t: string, i: number) => ({ t, snow: d.daily.snowfall_sum[i], hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i] })),
    })),
  });
}
