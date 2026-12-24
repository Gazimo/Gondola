import { NextResponse } from "next/server";
import DATA from "@/data/resorts.json";

// GET /api/snow?ids=a,b — the last 3 days and a 7-day forecast at riding altitude, cached for 3 hours.
// Open-Meteo's free tier is for non-commercial use; set OPEN_METEO_KEY for a commercial plan.
const BY_ID = new Map((DATA as any).resorts.map((r: any) => [r.id, r]));

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") || "").split(",").filter((i) => BY_ID.has(i)).slice(0, 6);
  if (!ids.length) return NextResponse.json({ spots: [] });
  const c = ids.map((i) => {
    const r: any = BY_ID.get(i);
    const top = r.maxEl || 2200, base = r.minEl || top - 800;
    return { lat: r.lat, lon: r.lon, el: Math.round(top - (top - base) / 3) };
  });
  const key = process.env.OPEN_METEO_KEY;
  const q = new URLSearchParams({
    latitude: c.map((x) => x.lat).join(","), longitude: c.map((x) => x.lon).join(","), elevation: c.map((x) => x.el).join(","),
    daily: "snowfall_sum,temperature_2m_max,temperature_2m_min,weather_code,wind_speed_10m_max,precipitation_sum", hourly: "freezing_level_height", current: "temperature_2m,snow_depth,weather_code", timezone: "Europe/Vienna", forecast_days: "7", past_days: "3",
  });
  if (key) q.set("apikey", key);
  const host = key ? "customer-api.open-meteo.com" : "api.open-meteo.com";
  let r: Response;
  try { r = await fetch(`https://${host}/v1/forecast?${q}`, { next: { revalidate: 10800 } }); }
  catch { return NextResponse.json({ error: "forecast unavailable" }, { status: 502 }); }
  if (!r.ok) return NextResponse.json({ error: "forecast unavailable" }, { status: 502 });
  const j = await r.json();
  const arr = Array.isArray(j) ? j : [j];
  if ((arr[0] as any)?.error) return NextResponse.json({ error: "forecast unavailable" }, { status: 502 });
  return NextResponse.json({
    at: new Date().toISOString(),
    spots: arr.map((d: any, k: number) => ({
      id: ids[k], el: c[k].el, depth: d.current?.snow_depth ?? null, temp: d.current?.temperature_2m ?? null, code: d.current?.weather_code ?? null, today: d.current?.time?.slice(0, 10) ?? null,
      days: d.daily.time.map((t: string, i: number) => {
        const fl = (d.hourly?.freezing_level_height || []).slice(i * 24, i * 24 + 24).filter((v: any) => v != null);
        return {
          t, snow: d.daily.snowfall_sum[i], hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i],
          code: d.daily.weather_code?.[i] ?? null, wind: d.daily.wind_speed_10m_max?.[i] ?? null, rain: Math.max(0, (d.daily.precipitation_sum?.[i] ?? 0) - (d.daily.snowfall_sum[i] ?? 0) / 0.7),
          freeze: fl.length ? Math.round(Math.max(...fl) / 50) * 50 : null,
        };
      }),
    })),
  });
}
