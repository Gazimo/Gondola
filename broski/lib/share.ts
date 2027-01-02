import { eur, groupParams, rankResorts, pickWeek, weekLabel, byId } from "./engine";
import { tripNights } from "./stage";
import type { Response, TripDetails } from "./types";

// The WhatsApp message that invites someone to the trip: where, when and about how much, in a few
// short lines, so the crew knows what the trip is before they tap the link.
export function shareText(t: { name: string; details: TripDetails }, responses: Response[], url: string): string {
  const d = t.details || ({} as TripDetails);
  const nights = tripNights(responses, d);
  const g = groupParams(responses, d);
  const rows: any[] = responses.length ? rankResorts(g, d) : [];
  const lockedRow = d.locked ? rows.find((x) => x.r.id === d.locked) : null;
  const lockedResort: any = d.locked ? lockedRow?.r || byId(d.locked) : null;
  const lead = lockedRow || (d.locked ? null : rows[0]);
  const wk = d.week || (responses.length ? pickWeek(g) : null);
  const lines = [`Ski trip: ${t.name}`];
  if (lockedResort) lines.push(`Where: ${lockedResort.label}, ${lockedResort.countryName}`);
  else if (lead) lines.push(`Where: the crew picks together. ${lead.r.label} leads so far`);
  else lines.push("Where: the crew picks the resort together");
  lines.push(`When: ${wk ? weekLabel(wk, nights) : "the dates most of us can make"}`);
  if (lead?.c?.total) lines.push(`Cost: about ${eur(lead.c.total)} per person, flights included`);
  lines.push("", lockedResort ? `Join and book your flight: ${url}` : `Join and answer the 2-minute survey: ${url}`);
  return lines.join("\n");
}
