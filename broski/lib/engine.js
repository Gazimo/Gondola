// Gondola ranking engine.
// Every number that moves the ranking comes from data/resorts.json (OpenSkiData) or
// data/enrich.json (Open-Meteo snow history, OpenStreetMap bar counts), or from a cost table
// below that is labelled as an estimate. Nothing here is a hand-picked resort score.
// @ts-nocheck
import DATA from "../data/resorts.json";
import ENRICH from "../data/enrich.json";
import AIRPORT_DATA from "../data/airports.json";
import { AIRPORTS, haversine, driveHours } from "./geo.mjs";

export const RESORT_DATA = { builtAt: DATA.builtAt, count: DATA.count, enrichNote: ENRICH.note };

/* ---------- Survey options ---------- */
export const PRIO = [
  { k: "price", l: "Low total price" },
  { k: "size", l: "Big ski area", h: "Total km of runs" },
  { k: "snow", l: "Reliable snow", h: "Snowfall in a bad season, last 10 winters" },
  { k: "apres", l: "Après & evenings out", h: "Bars, pubs and clubs near the slopes" },
  { k: "offpiste", l: "Off-piste & steeps", h: "Black and freeride km, and vertical" },
  { k: "travel", l: "Short transfer", h: "Drive time from the airport" },
  { k: "groomed", l: "Lots of blue & red runs", h: "Km of blue and red runs" },
];
// The icon for each priority slider.
export const PRIO_FX = {
  price: { r: ["coins"], p: [] }, size: { r: ["map"], p: [] }, snow: { r: ["snow"], p: [] }, apres: { r: ["beer"], p: [] },
  offpiste: { r: ["trees"], p: [] }, travel: { r: ["plane"], p: [] }, groomed: { r: ["route"], p: [] },
};
export const SKILL = [{ v: 1, l: "Beginner", e: "l1" }, { v: 2, l: "Intermediate", e: "l2" }, { v: 3, l: "Advanced", e: "l3" }, { v: 4, l: "Expert", e: "l4" }];
export const RIDE = [{ v: "ski", l: "Ski", e: "ski" }, { v: "board", l: "Snowboard", e: "board" }];
export const GEAR = [{ v: "own", l: "I bring my own gear", e: "backpack" }, { v: "rent", l: "I'll rent", e: "store" }];
export const LODGING = [{ v: "apt", l: "Apartment: own room, kitchen", e: "house" }, { v: "hotel", l: "Hotel with spa", e: "hotel" }, { v: "both", l: "Apartment with a sauna or spa access", e: "bath" }];
export const NOVELTY = [{ v: "new", l: "Somewhere new", e: "sparkles" }, { v: "any", l: "Don't mind", e: "dice" }, { v: "fav", l: "Back to a favourite", e: "heart" }];
export const SHORTLIST_SIZE = 8;

/* ---------- Weeks ---------- */
const fmtDay = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
// The same short label everywhere a week is picked: its first day, e.g. "Sat 6 Feb".
export function weekStartLabel(start) {
  const a = new Date(start + "T00:00:00Z");
  return `${a.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} ${fmtDay(a)}`;
}
export function weekLabel(start, nights = 4) {
  const a = new Date(start + "T00:00:00Z"), b = new Date(a.getTime() + nights * 864e5);
  return `${fmtDay(a)}–${fmtDay(b)}`;
}
// Default candidate weeks: the Sundays of next season's March.
export function defaultWeeks(now = new Date()) {
  const y = now.getUTCMonth() >= 3 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
  const out = [];
  for (let d = new Date(Date.UTC(y, 2, 1)); d.getUTCMonth() === 2; d = new Date(d.getTime() + 864e5)) if (d.getUTCDay() === 0) out.push(d.toISOString().slice(0, 10));
  return out;
}
// The organizer picks the candidate weeks; there is no default.
export const tripWeeks = (details) => (Array.isArray(details?.weeks) ? details.weeks : []);
// Upcoming Saturdays in ski season (December to April), for quick picks in Trip setup.
export function seasonSaturdays(now = new Date(), count = 12) {
  const out = [];
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 7));
  while (d.getUTCDay() !== 6) d = new Date(d.getTime() + 864e5);
  for (let i = 0; out.length < count && i < 60; i++, d = new Date(d.getTime() + 7 * 864e5)) {
    const m = d.getUTCMonth();
    if (m === 11 || m <= 3) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
const isLate = (iso) => { const mo = +iso.slice(5, 7), day = +iso.slice(8, 10); return mo === 4 || (mo === 3 && day >= 18); };

/* ---------- When: the captain's window, each rider's free dates, and where they overlap ---------- */
const DAY = 864e5;
const isoOf = (t) => new Date(t).toISOString().slice(0, 10);
const tOf = (s) => Date.parse(s + "T00:00:00Z");
export const addDaysISO = (s, n) => isoOf(tOf(s) + n * DAY);
const isISO = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isMonth = (s) => typeof s === "string" && /^\d{4}-\d{2}$/.test(s);
export const monthLabel = (m, long = false) => new Date(m + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: long ? "long" : "short", ...(long ? { year: "numeric" } : {}), timeZone: "UTC" });
export const dayLabel = (d) => fmtDay(new Date(d + "T00:00:00Z"));

export function cleanAvail(a, weeks, nights) {
  const ranges = (Array.isArray(a?.ranges) ? a.ranges : []).filter((r) => Array.isArray(r) && isISO(r[0]) && isISO(r[1])).map(([x, y]) => (x <= y ? [x, y] : [y, x])).slice(0, 12);
  const months = [...new Set((Array.isArray(a?.months) ? a.months : []).filter(isMonth))].sort().slice(0, 8);
  // Surveys from before free dates: each week they ticked becomes a range.
  if (!a && Array.isArray(weeks)) weeks.filter(isISO).forEach((w) => ranges.push([w, addDaysISO(w, Math.min(7, Math.max(2, +nights || 4)))]));
  return { ranges, months };
}
// Ski-season months from now on (December to April), for the month chips.
export function seasonMonths(now = new Date(), count = 5) {
  const out = []; let y = now.getUTCFullYear(), m = now.getUTCMonth();
  for (let i = 0; out.length < count && i < 18; i++, m++) {
    if (m > 11) { m = 0; y++; }
    if (m === 11 || m <= 3) out.push(`${y}-${String(m + 1).padStart(2, "0")}`);
  }
  return out;
}
const monthDays = (m) => { const out = []; for (let t = tOf(m + "-01"); isoOf(t).startsWith(m); t += DAY) out.push(isoOf(t)); return out; };
const rangeDays = (a, b) => { const out = []; for (let t = tOf(a); t <= tOf(b) && out.length < 400; t += DAY) out.push(isoOf(t)); return out; };
export const hasWindow = (d) => !!(d?.window?.months?.length || (d?.window?.from && d?.window?.to) || tripWeeks(d).length);
// The days a trip could start on: the ski season ahead, December to April.
export function windowDays(details = {}, now = new Date()) {
  const w = details.window || {}, today = isoOf(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  // Everyone picks from the whole season; the captain no longer sets a window first.
  void w;
  const days = seasonMonths(now).flatMap(monthDays);
  // A trip can't start today: the first day to pick is tomorrow.
  return [...new Set(days)].filter((d) => d > today).sort();
}
export function windowMonths(details = {}, now = new Date()) { return [...new Set(windowDays(details, now).map((d) => d.slice(0, 7)))]; }
export function windowLabel(details = {}) {
  const w = details.window || {};
  if (w.months?.length) return w.months.map((m) => monthLabel(m)).join(", ");
  if (w.from && w.to) return `${dayLabel(w.from)}–${dayLabel(w.to)}`;
  const wk = tripWeeks(details); return wk.length ? `${wk.length} candidate week${wk.length === 1 ? "" : "s"}` : "";
}
export function availDays(avail) {
  const s = new Set();
  (avail?.ranges || []).forEach(([a, b]) => rangeDays(a, b).forEach((d) => s.add(d)));
  (avail?.months || []).forEach((m) => monthDays(m).forEach((d) => s.add(d)));
  return s;
}
export const hasAvail = (a) => !!(a?.ranges?.length || a?.months?.length);
// Where the crew overlaps: for every start day in the window, who can go for `nights` nights.
// Returns stretches of start days with the same people, most people first.
export function overlap(resps, details = {}, nights = 4, now = new Date()) {
  const riders = resps.map((r) => ({ id: r.userId, days: availDays(r.avail || cleanAvail(undefined, r.weeks, r.nights)) })).filter((r) => r.days.size);
  if (!riders.length) return [];
  const out = []; let cur = null;
  for (const d of windowDays(details, now)) {
    const trip = rangeDays(d, addDaysISO(d, nights));
    const who = riders.filter((r) => trip.every((x) => r.days.has(x))).map((r) => r.id);
    const key = who.join(",");
    if (cur && cur.key === key && addDaysISO(cur.to, 1) === d) cur.to = d;
    else { cur = { key, from: d, to: d, who, count: who.length, nights }; if (who.length) out.push(cur); }
  }
  return out.sort((a, b) => b.count - a.count || a.from.localeCompare(b.from)).map(({ key, ...x }) => x);
}
export function stretchLabel(s) {
  if (!s) return "";
  return s.from === s.to ? weekLabel(s.from, s.nights) : `Fly out ${dayLabel(s.from)}–${dayLabel(s.to)}, ${s.nights} nights`;
}

/* ---------- Cost tables (estimates, € per person) ---------- */
// Return flights from a home airport to each gateway. Estimates; real fares go in Bookings.
// Home airports: the world's large airports (OurAirports). Fares are estimated the same way from
// every home: great-circle distance, roughly a return economy fare. Real fares come from the search links.
export const HOME_AIRPORTS = AIRPORT_DATA.airports.some((a) => a.code === "TLV") ? AIRPORT_DATA.airports : [{ code: "TLV", name: "Ben Gurion International Airport", city: "Tel Aviv", country: "IL", lat: 32.0114, lon: 34.8867 }, ...AIRPORT_DATA.airports];
export const HOMES = HOME_AIRPORTS.map((a) => a.code);
export const homeAirport = (code) => HOME_AIRPORTS.find((a) => a.code === code);
// Turn what someone typed ("London", "lhr", "London (LHR)") into an airport. A city picks its first listed airport.
export function findHomeAirport(text) {
  const t = String(text || "").trim(); if (!t) return undefined;
  const code = (t.toUpperCase().match(/\(([A-Z]{3})\)\s*$/) || t.toUpperCase().match(/^([A-Z]{3})$/) || [])[1];
  if (code && homeAirport(code)) return homeAirport(code);
  const l = t.toLowerCase();
  return HOME_AIRPORTS.find((a) => (a.city || "").toLowerCase() === l) || HOME_AIRPORTS.find((a) => (a.city || "").toLowerCase().startsWith(l) || a.name.toLowerCase().startsWith(l));
}
// Real fares found recently (Travelpayouts), set by the page once /api/fares answers: home -> airport -> price.
const LIVE = {};
export function setLiveFares(home, fares) { LIVE[home] = { ...(LIVE[home] || {}), ...fares }; }
export function fareFor(home, gw) {
  const live = LIVE[home]?.[gw];
  if (live) return { amount: Math.round(live.price), est: false, live: true, link: live.link, at: live.at, direct: live.transfers === 0 ? true : live.transfers > 0 ? false : undefined };
  const h = homeAirport(home), g = AIRPORTS.find((a) => a.code === gw);
  if (!h || !g) return null;
  const km = haversine(h.lat, h.lon, g.lat, g.lon);
  if (km < 150) return { amount: 0, est: true, near: true };
  // Without a real fare, a small regional airport is priced like a connection: far fewer routes, dearer seats.
  const tierK = g.tier === 3 ? 1.35 : g.tier === 2 ? 1.1 : 1;
  return { amount: Math.round(((80 + 0.16 * km) * tierK) / 10) * 10, est: true, tier: g.tier };
}
const PASS_DAY = { AT: 78, CH: 85, FR: 70, IT: 72, DE: 55, SI: 48, LI: 55 };
const RENT_DAY = { AT: 42, CH: 50, FR: 38, IT: 36, DE: 35, SI: 30, LI: 45 };
const LODGE = { AT: [130, 190], CH: [150, 220], FR: [125, 200], IT: [110, 170], DE: [90, 140], SI: [70, 110], LI: [120, 180] };
const FOOD_DAY = { AT: 70, CH: 85, FR: 70, IT: 60, DE: 55, SI: 45, LI: 75 };
// Published 4-day adult pass prices, 2026/27, matched on the resort id.
export const PASS_SOURCED = [
  [/arlberg|lech-zurs|st-anton/, 331, "https://www.schneehoehen.de/skigebiete/preise/st-anton-am-arlberg"],
  [/solden|soelden|gurgl/, 322, "https://www.schneehoehen.de/skigebiete/preise/gurgl"],
  [/saalbach|zell-am-see|kaprun|kitzsteinhorn|schmitten/, 316, "https://www.schneehoehen.de/skigebiete/preise/europa-sportregion-kaprun-zell-am-see"],
  [/obertauern/, 274, "https://www.schneehoehen.de/skigebiete/preise/obertauern"],
  [/serfaus/, 288, "https://www.schneehoehen.de/skigebiete/preise/serfaus-fiss-ladis"],
  [/trois-vallees|val-thorens|courchevel|meribel|menuires/, 335, "https://www.les3vallees.com/en/ski-pass/solo-pass/"],
  [/tignes|val-d-isere/, 330, "https://guide-ski.fr/?p=554"],
  [/dolomiti|alta-badia|val-gardena|kronplatz/, 335, "https://en.ilsole24ore.com/art/dolomiti-superski-ski-pass-prices-AJm3iLUB"],
  [/cervinia|zermatt/, 324, "https://www.schneehoehen.de/skigebiete/preise/breuil-cervinia-valtournenche"],
  [/grand-massif/, 230, "https://www.skiinfo.fr/le-grand-massif/forfaits-de-ski.html"],
  [/andermatt|sedrun/, 305, "https://www.schneehoehen.de/skigebiete/preise/skiarena-andermatt-sedrun"],
];

/* ---------- Resorts ---------- */
const E = ENRICH.resorts || {};
// Multi-resort pass networks that OpenSkiData lists as one area, but that aren't one connected
// ski area. They would always win on size, so they stay out of the candidate pool.
const UMBRELLA = /^(dolomiti-superski|ski-amade|zillertal-superskipass|ski-alpin-card)/;
// OpenSkiData names list every village and language ("Seiser Alm - Mont de Sëuc - Alpe di Siusi, Seiser Alm, ...").
// Keep the first name, at most two linked areas, and a short place in brackets.
export function niceName(name) {
  let n = String(name).trim(), tail = "";
  const m = n.match(/\s*\(([^)]*)\)$/);
  if (m) { n = n.slice(0, m.index); if (!/ [-–] /.test(m[1]) && m[1].length <= 20) tail = ` (${m[1]})`; }
  n = n.split(", ")[0];
  const parts = n.split(/\s+[-–]\s+/).map((x, i) => (i ? x.split("/")[0] : x).trim()).filter(Boolean);
  const seen = new Set(); const out = [];
  for (const x of parts) { const k = x.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(x); } }
  return out.slice(0, 2).join(" – ").replace(/\u200b/g, "") + tail;
}

export const RESORTS = DATA.resorts.filter((r) => !UMBRELLA.test(r.id)).map((r) => {
  const e = E[r.id] || {};
  return { ...r, snowHist: e.snow || null, bars: typeof e.bars === "number" ? e.bars : null, label: niceName(r.name) };
});
export const byId = (id) => RESORTS.find((r) => r.id === id);

export function gatewayFor(r, home = "LHR") {
  const opts = AIRPORTS.map((a) => {
    const fare = fareFor(home, a.code);
    if (!fare) return null;
    const hours = driveHours(haversine(r.lat, r.lon, a.lat, a.lon));
    return { code: a.code, name: a.name, hours, flight: fare.amount, flightEst: fare.est, transfer: Math.round(35 + 25 * hours) };
  }).filter((a) => a && a.hours <= 5);
  if (!opts.length) return null;
  return opts.sort((a, b) => a.flight + a.transfer + 40 * a.hours - (b.flight + b.transfer + 40 * b.hours))[0];
}

export function passPrice(r, days) {
  const hit = PASS_SOURCED.find(([re]) => re.test(r.id));
  if (hit) return { amount: (hit[1] / 4) * days, src: hit[2] };
  const k = r.km.total < 60 ? 0.85 : r.km.total > 200 ? 1.05 : 1;
  return { amount: (PASS_DAY[r.country] || 70) * k * days, src: null };
}

export function tripCost(r, g) {
  const days = g.nights, gw = gatewayFor(r, g.home);
  const lodge = LODGE[r.country] || [120, 180];
  const night = g.style === "apt" ? lodge[0] : g.style === "hotel" ? lodge[1] : ((lodge[0] + lodge[1]) / 2) * 1.05;
  const pass = passPrice(r, days);
  const c = {
    flight: gw?.flight ?? 0, transfer: gw?.transfer ?? 0, gateway: gw,
    pass: pass.amount, passSourced: !!pass.src, passSrc: pass.src,
    rent: (RENT_DAY[r.country] || 40) * days * g.rentShare,
    lodge: night * g.nights, food: (FOOD_DAY[r.country] || 65) * g.nights, days,
  };
  c.total = c.flight + c.transfer + c.pass + c.rent + c.lodge + c.food;
  return c;
}

/* ---------- Helpers ---------- */
// Money is kept in euros everywhere (budgets, estimates, the cost split). Each rider sees it in their own
// currency: the app sets the display currency and the euro rate once it knows them (see lib/currency.tsx).
export const CUR_SYMBOL = { EUR: "€", USD: "$", GBP: "£", ILS: "₪", CHF: "CHF " };
let DISPLAY = { cur: "EUR", rate: 1 };
export function setDisplayCurrency(cur, rate) { DISPLAY = { cur: CUR_SYMBOL[cur] ? cur : "EUR", rate: rate > 0 ? rate : 1 }; }
export const displayCurrency = () => DISPLAY;
/** A euro amount in the rider's own currency, e.g. "₪9,800" or "€2,300". */
export const eur = (n) => CUR_SYMBOL[DISPLAY.cur] + Math.round((+n || 0) * DISPLAY.rate).toLocaleString("en-US");
/** From the rider's currency back to euros, for what they type in (a budget). */
export const toEur = (n) => (+n || 0) / DISPLAY.rate;
export const fromEur = (n) => (+n || 0) * DISPLAY.rate;
export const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const share = (arr, f) => (arr.length ? arr.filter(f).length / arr.length : 0);

// Percentile rank (0–10) of each value among the values present. Missing values get null.
function pct(values, lowerIsBetter = false) {
  const present = values.filter((v) => v != null).sort((a, b) => a - b);
  return values.map((v) => {
    if (v == null || present.length < 2) return null;
    let below = 0; while (below < present.length && present[below] < v) below++;
    let eq = 0; while (below + eq < present.length && present[below + eq] === v) eq++;
    const p = (below + (eq - 1) / 2) / (present.length - 1);
    return 10 * (lowerIsBetter ? 1 - p : p);
  });
}

/* ---------- Group ---------- */
export function groupParams(resps, details = {}) {
  const weeks = tripWeeks(details);
  if (!resps.length) {
    const w = {}; PRIO.forEach((p) => (w[p.k] = 3));
    return { n: 0, weights: w, nights: 4, style: "both", budgets: [], skills: [2, 3], weekVotes: {}, late: 0, novelty: 0, rentShare: 0.5, home: details.home || "LHR", weeks };
  }
  // A slider at 5 counts four times a 3, and a 1 a quarter, so what the crew cares about really moves the ranking.
  const w = {}; PRIO.forEach((p) => { w[p.k] = 3 * resps.reduce((s, r) => s + 2 ** ((+r.prio?.[p.k] || 3) - 3), 0) / resps.length; });
  const weekVotes = {}; resps.forEach((r) => (r.weeks || []).forEach((m) => { if (weeks.includes(m)) weekVotes[m] = (weekVotes[m] || 0) + 1; }));
  const lc = { apt: 0, hotel: 0, both: 0 };
  resps.forEach((r) => { const l = (Array.isArray(r.lodging) ? r.lodging : [r.lodging || "both"]).filter((x) => x in lc); const k = l.length ? l : ["both"]; k.forEach((x) => (lc[x] += 1 / k.length)); });
  const top = Object.entries(lc).sort((a, b) => b[1] - a[1])[0];
  return {
    n: resps.length, weights: w, nights: details.nights > 0 ? details.nights : Math.round(median(resps.map((r) => +r.nights || 4))),
    style: top[1] / resps.length > 0.5 ? top[0] : "both",
    budgets: resps.map((r) => +r.budget || 2200), skills: resps.map((r) => +r.skill || 2), weekVotes,
    late: share(resps, (r) => (r.weeks || []).some(isLate) || (r.avail?.ranges || []).some(([a]) => isLate(a)) || (r.avail?.months || []).some((m) => m.endsWith("-04"))),
    novelty: resps.reduce((s, r) => s + (r.novelty === "new" ? 1 : r.novelty === "fav" ? -1 : 0), 0) / resps.length,
    rentShare: share(resps, (r) => r.gear !== "own"), home: details.home || "LHR", weeks,
    when: overlap(resps, details, details.nights > 0 ? details.nights : Math.round(median(resps.map((r) => +r.nights || 4)))),
  };
}

// The week with the most votes; ties go to the earlier week.
export function pickWeek(g) {
  if (g.when?.length) return g.when[0].from;
  const best = Object.entries(g.weekVotes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best ? best[0] : null;
}

function terrainRaw(r, skills) {
  const t = r.km.total || 1, e = r.km.easy / t, i = r.km.inter / t, a = (r.km.adv + r.km.free) / t;
  const fit = (s) => (s === 1 ? e : s === 2 ? e + i : s === 3 ? i + a : a + Math.min(1, (r.vert || 0) / 2000));
  return skills.reduce((s, k) => s + fit(k), 0) / skills.length;
}

export const CRIT_LABEL = { price: "Price", size: "Ski area", snow: "Snow", apres: "Après", offpiste: "Off-piste", travel: "Transfer", groomed: "Blue & red runs", terrain: "Fits our levels", novelty: "Newness" };

export function evidence(k, r, c) {
  switch (k) {
    case "size": return `${Math.round(r.km.total)} km of runs`;
    case "groomed": return `${Math.round(r.km.easy + r.km.inter)} km blue & red`;
    case "offpiste": return `${Math.round(r.km.adv + r.km.free)} km black & freeride, ${r.vert ?? "?"} m vertical`;
    case "snow": return r.snowHist ? `${r.snowHist.poor} cm snowfall in a poor season` : `top at ${r.maxEl ?? "?"} m`;
    case "apres": return r.bars == null ? "no bar data yet" : `${r.bars} bars within 5 km`;
    case "travel": return c.gateway ? `${c.gateway.hours} h from ${c.gateway.code}` : "no priced airport nearby";
    case "price": return `${eur(c.total)} per person`;
    case "terrain": return "suits the crew's levels";
    case "novelty": return "new to the crew";
    default: return "";
  }
}

export function rankResorts(g, details = {}, pool = RESORTS) {
  const history = details.history || {};
  const costs = pool.map((r) => tripCost(r, g));
  const hasSnow = pool.some((r) => r.snowHist);
  const cols = {
    price: pct(costs.map((c) => (c.gateway ? c.total : null)), true),
    size: pct(pool.map((r) => Math.log(r.km.total))),
    // Size already rewards big areas, so these two look at the mix of runs, not their total, or the
    // biggest areas would score three times for being big.
    groomed: pct(pool.map((r) => (r.km.easy + r.km.inter) / (r.km.total || 1))),
    offpiste: pct(pool.map((r) => (r.km.adv + 2 * r.km.free) / (r.km.total || 1) + (r.vert || 0) / 4000)),
    snow: hasSnow ? pct(pool.map((r) => (r.snowHist ? r.snowHist.poor : null))) : pct(pool.map((r) => r.maxEl)),
    snowAlt: pct(pool.map((r) => r.maxEl)),
    apres: pct(pool.map((r) => r.bars)),
    travel: pct(costs.map((c) => (c.gateway ? c.gateway.hours : null)), true),
    terrain: pct(pool.map((r) => terrainRaw(r, g.skills))),
  };
  const weights = { ...g.weights, snow: g.weights.snow + 0.5 * g.late, terrain: 3, novelty: 2.5 * Math.abs(g.novelty) };
  const rows = pool.map((r, i) => {
    const c = costs[i], been = (history[r.id] || []).length > 0;
    const crit = {}, est = [];
    Object.keys(cols).forEach((k) => (crit[k] = cols[k][i]));
    if (crit.snow == null) { crit.snow = crit.snowAlt; est.push("snow"); }
    else if (!hasSnow) est.push("snow");
    if (crit.apres == null) { crit.apres = 5; est.push("apres"); }
    if (crit.price == null) { crit.price = 5; est.push("price"); }
    if (crit.travel == null) crit.travel = 0;
    crit.novelty = g.novelty >= 0 ? (been ? 0 : 10) : (been ? 10 : 3);
    let sum = 0, wsum = 0; const contrib = {};
    Object.keys(weights).forEach((k) => { if (!weights[k] || crit[k] == null) return; sum += weights[k] * crit[k]; wsum += weights[k]; contrib[k] = weights[k] * (crit[k] - 5); });
    const over = g.budgets.filter((b) => b < c.total).length;
    const overShare = g.budgets.length ? over / g.budgets.length : 0;
    const score = Math.max(0, Math.round((sum / wsum) * 10 - 20 * overShare));
    const why = Object.entries(contrib).filter(([k, v]) => v > 0 && k !== "apres" || (k === "apres" && v > 0 && !est.includes("apres")))
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => ({ k, text: evidence(k, r, c) }));
    return { r, c, crit, contrib, score, over, overShare, been, est, why };
  });
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

// Scores bunch together (most good resorts land in the high 60s and 70s), so we show a match %
// spread over the top of the list: the best fit reads ~97%, the 40th ~50%.
export function withMatch(rows, top = 40) {
  if (!rows.length) return rows;
  const hi = rows[0].score, lo = rows[Math.min(top, rows.length) - 1].score, span = Math.max(1, hi - lo);
  return rows.map((x) => ({ ...x, match: Math.max(1, Math.round(50 + 47 * (x.score - lo) / span)) }));
}

// What each resort near the top is best at, so the list shows its trade-offs: one tag per
// criterion, given to the leader on it among the first `top` rows.
export const STANDOUT = { price: "Best value", size: "Biggest area", snow: "Most reliable snow", apres: "Best après", offpiste: "Best off-piste", travel: "Quickest to reach", groomed: "Most cruising" };
export function standouts(rows, top = 12) {
  const out = {}, pool = rows.slice(0, top);
  Object.keys(STANDOUT).forEach((k) => {
    const best = pool.filter((x) => !(x.est || []).includes(k)).sort((a, b) => (b.crit[k] ?? -1) - (a.crit[k] ?? -1))[0];
    if (best) (out[best.r.id] ||= []).push(STANDOUT[k]);
  });
  return out;
}

// Each rider's own top picks, ranked with only their answers. Shows who a resort suits.
export function riderTops(resps, details = {}, n = 3) {
  const out = {};
  resps.forEach((r) => rankResorts(groupParams([r], details), details).slice(0, n).forEach((x) => (out[x.r.id] ||= []).push(r.userId)));
  return out;
}

// Shortlist: the best resorts that a majority can afford.
export function makeShortlist(g, details) {
  const rows = rankResorts(g, details);
  const ok = rows.filter((x) => x.overShare <= 0.5);
  return (ok.length >= SHORTLIST_SIZE ? ok : rows).slice(0, SHORTLIST_SIZE).map((x) => x.r.id);
}

/* ---------- Answers ---------- */
const pick = (v, list, def) => (list.some((o) => o.v === v) ? v : def);
const pickMany = (v, list, def) => { const a = (Array.isArray(v) ? v : [v]).filter((x) => list.some((o) => o.v === x)); return a.length ? [...new Set(a)] : def; };
export function clean(d) {
  const prio = {}; PRIO.forEach((p) => (prio[p.k] = Math.min(5, Math.max(1, Math.round(+d?.prio?.[p.k] || 3)))));
  return {
    name: String(d?.name || "").slice(0, 40),
    budget: Math.min(10000, Math.max(0, +d?.budget || 2200)),
    skill: Math.min(4, Math.max(1, Math.round(+d?.skill || 2))),
    ride: pick(d?.ride, RIDE, "ski"), gear: pick(d?.gear, GEAR, "rent"), prio,
    weeks: (Array.isArray(d?.weeks) ? d.weeks : []).filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m)),
    nights: Math.min(10, Math.max(2, Math.round(+d?.nights || 4))),
    lodging: pickMany(d?.lodging, LODGING, ["both"]), novelty: pick(d?.novelty, NOVELTY, "any"),
    avail: cleanAvail(d?.avail, d?.weeks, d?.nights),
    likes: (Array.isArray(d?.likes) ? d.likes : []).filter((x) => typeof x === "string" && x.length < 80).slice(0, 5),
    // A veto from older answers becomes a dislike; a resort is liked or disliked, never both.
    dislikes: [...new Set([...(Array.isArray(d?.dislikes) ? d.dislikes : []), ...(typeof d?.veto === "string" && d.veto ? [d.veto] : [])])]
      .filter((x) => typeof x === "string" && x.length < 80 && !(Array.isArray(d?.likes) && d.likes.includes(x))).slice(0, 5),
    veto: "",
    ...(typeof d?.cantGo === "string" && d.cantGo && d.cantGo.length < 120 ? { cantGo: d.cantGo } : {}),
  };
}
