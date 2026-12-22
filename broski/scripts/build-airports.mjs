// Builds data/airports.json: the world's large airports with scheduled flights and an IATA code,
// from OurAirports (public domain). Runs in GitHub Actions; the result is committed.
import { writeFileSync } from "node:fs";

const SRC = "https://davidmegginson.github.io/ourairports-data/airports.csv";
const MIN = 300;

function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const res = await fetch(SRC);
if (!res.ok) throw new Error(`download failed: ${res.status}`);
const [head, ...rows] = parseCsv(await res.text());
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const out = rows
  .filter((r) => r[col.type] === "large_airport" && r[col.scheduled_service] === "yes" && /^[A-Z]{3}$/.test(r[col.iata_code] || ""))
  .map((r) => ({ code: r[col.iata_code], name: r[col.name], city: r[col.municipality] || "", country: r[col.iso_country], lat: +(+r[col.latitude_deg]).toFixed(4), lon: +(+r[col.longitude_deg]).toFixed(4) }))
  .sort((a, b) => a.code.localeCompare(b.code));
if (out.length < MIN) throw new Error(`only ${out.length} airports, refusing to write`);
writeFileSync(new URL("../data/airports.json", import.meta.url), JSON.stringify({ source: "OurAirports (public domain)", builtAt: new Date().toISOString(), airports: out }) + "\n");
console.log(`wrote ${out.length} airports`);
