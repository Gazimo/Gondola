// Builds data/resorts.json from OpenSkiData (https://openskidata.org).
// Data © OpenStreetMap contributors (ODbL), OpenSkiMap.org, Skimap.org, Who's On First, Mapterhorn.
//
// Usage: node scripts/build-resorts.mjs [path-or-url-to-ski_areas.geojson]
// Runs weekly in GitHub Actions (.github/workflows/resorts.yml). OpenSkiData asks for at most one
// automated download per day.
import { createReadStream, writeFileSync, mkdirSync } from "node:fs";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import StreamJson from "stream-json";
import Pick from "stream-json/filters/Pick.js";
import StreamArray from "stream-json/streamers/StreamArray.js";
import { AIRPORTS, ALPS, MIN_KM, slug, haversine, driveHours, centroid } from "../lib/geo.mjs";

const SRC = process.argv[2] || "https://tiles.openskimap.org/geojson/ski_areas.geojson";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "resorts.json");

async function open(src) {
  if (!/^https?:/.test(src)) {
    const s = createReadStream(src);
    return src.endsWith(".gz") ? s.pipe(createGunzip()) : s;
  }
  const r = await fetch(src, { headers: { "User-Agent": "Gondola resort builder (weekly)" } });
  if (!r.ok) throw new Error(`download failed: ${r.status}`);
  return Readable.fromWeb(r.body); // fetch already undoes Content-Encoding
}

// Mean March snow cover (VIIRS NDSI, 0–100) per year, from the ski area's run snow cover history.
function marchSnow(hist) {
  if (!Array.isArray(hist) || !hist.length) return null;
  const years = [];
  for (const y of hist) {
    let w = 0, s = 0;
    for (const [doy, ndsi, valid] of y.days || []) {
      if (doy >= 60 && doy <= 90 && valid > 0) { s += ndsi * valid; w += valid; }
    }
    if (w >= 300) years.push({ year: y.year, cover: s / w });
  }
  if (years.length < 3) return null;
  const mean = years.reduce((a, b) => a + b.cover, 0) / years.length;
  const reliable = years.filter((y) => y.cover >= 60).length / years.length;
  return { years: years.length, cover: Math.round(mean), reliable: Math.round(reliable * 100) / 100 };
}

function km(byDiff = {}, keys) { return keys.reduce((a, k) => a + (byDiff[k]?.lengthInKm || 0), 0); }

function toResort(f) {
  const p = f.properties || {};
  if (!p.name || !(p.activities || []).includes("downhill")) return null;
  if (p.status && p.status !== "operating") return null;
  const place = (p.places || [])[0];
  const c = centroid(f.geometry);
  if (!place || !c) return null;
  const [lon, lat] = c;
  if (!ALPS.countries.includes(place.iso3166_1Alpha2)) return null;
  if (lon < ALPS.bbox[0] || lat < ALPS.bbox[1] || lon > ALPS.bbox[2] || lat > ALPS.bbox[3]) return null;
  const st = p.statistics || {};
  const d = st.runs?.byActivity?.downhill?.byDifficulty || {};
  const k = {
    easy: km(d, ["novice", "easy"]),
    inter: km(d, ["intermediate"]),
    adv: km(d, ["advanced", "expert", "extreme"]),
    free: km(d, ["freeride"]),
  };
  k.total = k.easy + k.inter + k.adv + k.free + km(d, ["other"]);
  if (k.total < MIN_KM) return null;
  const lifts = Object.entries(st.lifts?.byType || {});
  const liftCount = lifts.reduce((a, [, v]) => a + (v.count || 0), 0);
  const cable = lifts.filter(([t]) => ["gondola", "cable_car", "mixed_lift", "funicular"].includes(t)).reduce((a, [, v]) => a + (v.count || 0), 0);
  const minEl = Math.round(st.minElevation ?? st.runs?.minElevation ?? st.lifts?.minElevation ?? 0) || null;
  const maxEl = Math.round(st.maxElevation ?? st.runs?.maxElevation ?? st.lifts?.maxElevation ?? 0) || null;
  const airports = AIRPORTS.map((a) => { const dist = haversine(lat, lon, a.lat, a.lon); return { code: a.code, km: Math.round(dist), hours: driveHours(dist) }; })
    .sort((a, b) => a.hours - b.hours).slice(0, 3);
  const r1 = (n) => Math.round(n * 10) / 10;
  return {
    id: slug(p.name + "-" + place.iso3166_1Alpha2),
    name: p.name,
    country: place.iso3166_1Alpha2,
    countryName: place.localized?.en?.country || place.iso3166_1Alpha2,
    region: place.localized?.en?.region || null,
    locality: place.localized?.en?.locality || null,
    lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000,
    minEl, maxEl, vert: minEl && maxEl ? maxEl - minEl : null,
    km: { easy: r1(k.easy), inter: r1(k.inter), adv: r1(k.adv), free: r1(k.free), total: r1(k.total) },
    lifts: { total: liftCount, cable },
    snow: marchSnow(st.snowCover?.overall),
    website: (p.websites || [])[0] || null,
    passes: (p.skiPasses || []).map((s) => s.passName).slice(0, 4),
    airports,
    src: "openskidata",
  };
}

async function main() {
  const input = await open(SRC);
  const out = new Map();
  const pipeline = input.pipe(StreamJson.parser()).pipe(Pick.pick({ filter: "features" })).pipe(StreamArray.streamArray());
  let seen = 0;
  for await (const { value } of pipeline) {
    seen++;
    const r = toResort(value);
    if (!r) continue;
    const prev = out.get(r.id);
    if (!prev || prev.km.total < r.km.total) out.set(r.id, r); // duplicates: keep the larger record
  }
  const list = [...out.values()].sort((a, b) => b.km.total - a.km.total);
  if (list.length < (+process.env.MIN_RESORTS || 50)) throw new Error(`only ${list.length} resorts found out of ${seen} features; refusing to overwrite`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ builtAt: new Date().toISOString(), source: "OpenSkiData", count: list.length, resorts: list }));
  console.log(`wrote ${list.length} resorts (from ${seen} ski areas) to ${OUT}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
