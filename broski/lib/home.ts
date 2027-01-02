// A first guess at where the crew flies from, from the browser's time zone. The captain can change it;
// it's only a starting point so fares and the estimate aren't from the wrong side of the world.
export const DEFAULT_HOME = "LHR";
const TZ_HOME: Record<string, string> = {
  "Europe/London": "LHR", "Europe/Dublin": "DUB", "Europe/Paris": "CDG", "Europe/Berlin": "BER", "Europe/Amsterdam": "AMS",
  "Europe/Brussels": "BRU", "Europe/Madrid": "MAD", "Europe/Lisbon": "LIS", "Europe/Rome": "FCO", "Europe/Zurich": "ZRH",
  "Europe/Vienna": "VIE", "Europe/Prague": "PRG", "Europe/Warsaw": "WAW", "Europe/Budapest": "BUD", "Europe/Copenhagen": "CPH",
  "Europe/Stockholm": "ARN", "Europe/Oslo": "OSL", "Europe/Helsinki": "HEL", "Europe/Athens": "ATH", "Europe/Istanbul": "IST",
  "Asia/Jerusalem": "TLV", "Asia/Tel_Aviv": "TLV", "Asia/Dubai": "DXB", "Asia/Singapore": "SIN", "Asia/Hong_Kong": "HKG", "Asia/Tokyo": "HND",
  "America/New_York": "JFK", "America/Toronto": "YYZ", "America/Chicago": "ORD", "America/Denver": "DEN", "America/Los_Angeles": "LAX",
  "America/Vancouver": "YVR", "Australia/Sydney": "SYD", "Australia/Melbourne": "MEL",
};
export function guessHome(): string {
  try { return TZ_HOME[Intl.DateTimeFormat().resolvedOptions().timeZone || ""] || DEFAULT_HOME; } catch { return DEFAULT_HOME; }
}
