// Shared geography helpers for the resort builder and the app.

// Alps only, for now: countries plus a bounding box [west, south, east, north] that leaves out the
// Pyrenees, the Massif Central and most of the Apennines.
export const ALPS = { countries: ["AT", "CH", "FR", "IT", "DE", "SI", "LI"], bbox: [5.4, 44.0, 16.6, 48.2] };

// Smallest ski area (downhill km) that goes into the candidate pool.
export const MIN_KM = 30;

// Gateway airports for Alpine ski trips. tier: 1 = big hub with many direct routes, 2 = mid-size,
// 3 = small regional airport that mostly needs a connection or a winter charter.
export const AIRPORTS = [
  { code: "ZRH", tier: 1, name: "Zurich", lat: 47.4647, lon: 8.5492 },
  { code: "GVA", tier: 1, name: "Geneva", lat: 46.2381, lon: 6.109 },
  { code: "BSL", tier: 2, name: "Basel", lat: 47.59, lon: 7.529 },
  { code: "INN", tier: 3, name: "Innsbruck", lat: 47.2602, lon: 11.3439 },
  { code: "SZG", tier: 2, name: "Salzburg", lat: 47.7933, lon: 13.0043 },
  { code: "MUC", tier: 1, name: "Munich", lat: 48.3538, lon: 11.7861 },
  { code: "FMM", tier: 2, name: "Memmingen", lat: 47.9888, lon: 10.2395 },
  { code: "FDH", tier: 3, name: "Friedrichshafen", lat: 47.6713, lon: 9.5115 },
  { code: "MXP", tier: 1, name: "Milan Malpensa", lat: 45.6306, lon: 8.7231 },
  { code: "BGY", tier: 1, name: "Milan Bergamo", lat: 45.6739, lon: 9.7042 },
  { code: "TRN", tier: 2, name: "Turin", lat: 45.2008, lon: 7.6497 },
  { code: "VRN", tier: 2, name: "Verona", lat: 45.3957, lon: 10.8885 },
  { code: "VCE", tier: 1, name: "Venice", lat: 45.5053, lon: 12.3519 },
  { code: "LYS", tier: 1, name: "Lyon", lat: 45.7256, lon: 5.0811 },
  { code: "GNB", tier: 3, name: "Grenoble", lat: 45.3629, lon: 5.3294 },
  { code: "CMF", tier: 3, name: "Chambéry", lat: 45.6381, lon: 5.8802 },
  { code: "LJU", tier: 2, name: "Ljubljana", lat: 46.2237, lon: 14.4576 },
  { code: "KLU", tier: 3, name: "Klagenfurt", lat: 46.6425, lon: 14.3377 },
  { code: "GRZ", tier: 3, name: "Graz", lat: 46.9911, lon: 15.4396 },
];

export function slug(s) {
  return String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, t = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * t) / 2) ** 2 + Math.cos(lat1 * t) * Math.cos(lat2 * t) * Math.sin(((lon2 - lon1) * t) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Rough mountain drive time: roads run ~1.25× the straight line, at ~80 km/h on average, plus
// 15 minutes to get out of the airport. An estimate until routed times replace it.
export function driveHours(straightKm) {
  return Math.round(((straightKm * 1.25) / 80 + 0.25) * 4) / 4;
}

export function centroid(g) {
  if (!g) return null;
  if (g.type === "Point") return g.coordinates;
  let ring = null;
  if (g.type === "Polygon") ring = g.coordinates[0];
  if (g.type === "MultiPolygon") ring = g.coordinates.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
  if (!ring || !ring.length) return null;
  let x = 0, y = 0;
  ring.forEach(([a, b]) => { x += a; y += b; });
  return [x / ring.length, y / ring.length];
}
