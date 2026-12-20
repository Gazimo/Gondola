// Adds measured snow history and après counts to data/enrich.json, a batch of resorts per run.
//
// - Snowfall: Open-Meteo historical weather API (ERA5 reanalysis), daily snowfall and March
//   maximum temperature over the last 10 seasons, at upper-mountain elevation.
//   Free tier is for non-commercial use (CC BY 4.0, attribution required); a commercial product
//   needs an Open-Meteo API subscription: set OPEN_METEO_KEY and this script uses it.
// - Après: number of bars, pubs and nightclubs within 5 km of the ski area's centre, counted in
//   OpenStreetMap through the Overpass API (ODbL).
//
// Usage: node scripts/enrich-resorts.mjs [batchSize]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const BATCH = +process.argv[2] || 30;
const KEY = process.env.OPEN_METEO_KEY || "";
const UA = { "User-Agent": "Gondola resort enricher (daily batch)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { resorts } = JSON.parse(readFileSync(join(DIR, "resorts.json"), "utf8"));
const file = join(DIR, "enrich.json");
const enrich = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { note: "", resorts: {} };
enrich.note = "snow: Open-Meteo historical weather (ERA5), CC BY 4.0. bars: OpenStreetMap contributors via Overpass, ODbL.";

const YEAR = new Date().getUTCMonth() >= 6 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1;
const START = `${YEAR - 10}-11-01`, END = `${YEAR}-04-30`;

async function snow(r) {
  const top = r.maxEl || 2000, base = r.minEl || top - 800;
  const upper = Math.round(top - (top - base) / 3), mid = Math.round((top + base) / 2);
  const host = KEY ? "customer-archive-api.open-meteo.com" : "archive-api.open-meteo.com";
  const q = new URLSearchParams({
    latitude: `${r.lat},${r.lat}`, longitude: `${r.lon},${r.lon}`, elevation: `${upper},${mid}`,
    start_date: START, end_date: END, daily: "snowfall_sum,temperature_2m_max", timezone: "UTC",
  });
  if (KEY) q.set("apikey", KEY);
  const res = await fetch(`https://${host}/v1/archive?${q}`, { headers: UA, signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`open-meteo ${res.status}`);
  const [hi, md] = await res.json();
  const seasons = {}, march = [];
  hi.daily.time.forEach((t, i) => {
    const [y, m] = t.split("-").map(Number);
    if (m >= 11 || m <= 3) { const s = m >= 11 ? y + 1 : y; seasons[s] = (seasons[s] || 0) + (hi.daily.snowfall_sum[i] || 0); }
  });
  md.daily.time.forEach((t, i) => { if (t.slice(5, 7) === "03" && md.daily.temperature_2m_max[i] != null) march.push(md.daily.temperature_2m_max[i]); });
  const totals = Object.values(seasons);
  if (totals.length < 5) return null;
  const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
  const sorted = [...totals].sort((a, b) => a - b);
  return {
    seasons: totals.length,
    snowfall: Math.round(mean),                       // mean Nov–Mar snowfall, cm, upper mountain
    poor: Math.round(sorted[Math.floor(sorted.length * 0.2)]), // a bad (20th percentile) season, cm
    marchTmax: Math.round((march.reduce((a, b) => a + b, 0) / march.length) * 10) / 10, // °C, mid-mountain
    upper, mid,
  };
}

async function bars(r) {
  const q = `[out:json][timeout:25];(nwr(around:5000,${r.lat},${r.lon})[amenity~"^(bar|pub|nightclub)$"];);out count;`;
  const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { ...UA, "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(40000) });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  const j = await res.json();
  return +(j.elements?.[0]?.tags?.total || 0);
}

// Resorts with no data first, then the oldest.
const todo = resorts
  .map((r) => ({ r, e: enrich.resorts[r.id] }))
  .sort((a, b) => (a.e?.at || "").localeCompare(b.e?.at || ""))
  .slice(0, BATCH);

let ok = 0;
for (const { r, e } of todo) {
  const next = { ...(e || {}) };
  try { next.snow = await snow(r); } catch (err) { console.warn(r.id, String(err)); if (String(err).includes("429")) break; }
  await sleep(1500);
  try { next.bars = await bars(r); } catch (err) { console.warn(r.id, String(err)); }
  await sleep(2000);
  if (next.snow !== undefined || next.bars !== undefined) { next.at = new Date().toISOString(); enrich.resorts[r.id] = next; ok++; }
}
writeFileSync(file, JSON.stringify(enrich));
console.log(`enriched ${ok} of ${todo.length}; ${Object.keys(enrich.resorts).length} resorts have data`);
