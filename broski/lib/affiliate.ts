// Affiliate IDs. Both are public IDs, not secrets; they come from Vercel's environment settings.
// NEXT_PUBLIC_TP_MARKER: the Travelpayouts partner marker. NEXT_PUBLIC_STAY22_AID: the Stay22 affiliate ID.
import { byId } from "./engine";
import { tripNights } from "./stage";
import type { TripDetails, Response } from "./types";

// Defaults are Gondola's own public IDs (Stay22 aid from Omri, Jan 1; Travelpayouts marker from the account). An env setting overrides them.
export const TP_MARKER = (process.env.NEXT_PUBLIC_TP_MARKER || "828345").trim();
export const STAY22_AID = (process.env.NEXT_PUBLIC_STAY22_AID || "gondolacrew").trim();
// Travelpayouts' program id for Aviasales in its link wrapper; check it in Travelpayouts' own link tool.
const TP_AVIASALES_P = (process.env.NEXT_PUBLIC_TP_AVIASALES_P || "4114").trim();

const ddmm = (iso: string) => iso.slice(8, 10) + iso.slice(5, 7);
/** An Aviasales search for the trip's dates, wrapped so Travelpayouts credits the booking. */
export function aviasalesLink(from: string, to: string, out: string, back: string, people: number) {
  if (!TP_MARKER || !from || !to || !out || !back) return "";
  const u = `https://www.aviasales.com/search/${from}${ddmm(out)}${to}${ddmm(back)}${Math.max(1, Math.min(9, people))}`;
  return `https://tp.media/r?marker=${encodeURIComponent(TP_MARKER)}&p=${TP_AVIASALES_P}&u=${encodeURIComponent(u)}`;
}

const addDays = (iso: string, n: number) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
/** The Stay22 map of places free for the locked resort and week. */
export function stay22Map(d: TripDetails, responses: Response[], currency?: string) {
  const r: any = d.locked ? byId(d.locked) : null;
  if (!STAY22_AID || !r || !d.week || r.lat == null) return "";
  const back = addDays(d.week, tripNights(responses, d));
  const q = new URLSearchParams({ aid: STAY22_AID, lat: String(r.lat), lng: String(r.lon), checkin: d.week, checkout: back, title: r.label, hidebrandlogo: "true", ...(currency ? { currency } : {}) });
  return `https://www.stay22.com/embed/gm?${q}`;
}
